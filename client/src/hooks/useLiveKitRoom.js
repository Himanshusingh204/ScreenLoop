// useLiveKitRoom.js — LiveKit media orchestration hook for Screenloop
// Handles token acquisition, SFU room connection, screen sharing with
// cinema audio, and track lifecycle management.

import { useState, useEffect, useRef, useCallback } from 'react';
import { Room, RoomEvent, Track, AudioPresets, VideoQuality, ExternalE2EEKeyProvider, isE2EESupported } from 'livekit-client';
import { CINEMA_AUDIO_PRESET } from '../utils/audioPresets';
import { requestSfuToken } from '../utils/sfuToken';
import { QUALITY_PRESETS } from './useWebRTC';
import { captureCamera } from '../utils/capture';

// Rotated media key, kept for this tab so a refresh after a kick doesn't fall back to the link key
const keyStore = (roomId) => `media-key-${roomId}`;
function loadKeyState(roomId) {
  try {
    return JSON.parse(sessionStorage.getItem(keyStore(roomId))) || { key: null, epoch: 0 };
  } catch {
    return { key: null, epoch: 0 };
  }
}

/**
 * Hook to manage LiveKit SFU room connection and media streams
 */
export function useLiveKitRoom({
  socket, // authenticated signaling socket: the server issues our LiveKit token over it
  roomId,
  name,
  isHost,
  e2eeKey = null, // URL-hash room key: when set (and supported), media frames are end-to-end encrypted
  enabled = true,
  sessionId, // viewer's current socket id: after a reconnect the SFU identity must match it, or a kick would miss them
  onScreenTrackSubscribed,
  onScreenTrackUnsubscribed,
  onLocalShareEnded, // our own share stopped (button or the browser's "Stop sharing" bar)
}) {
  const [room, setRoom] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [remoteScreenStream, setRemoteScreenStream] = useState(null);
  const [localScreenStream, setLocalScreenStream] = useState(null); // host: own share, for the preview and recording
  const [isSharing, setIsSharing] = useState(false);
  const [describedAvailable, setDescribedAvailable] = useState(false); // viewer: host is publishing a described-audio track
  const [describing, setDescribing] = useState(false); // host: publishing it
  const [e2eeActive, setE2eeActive] = useState(false);
  const roomRef = useRef(null);
  const keyProviderRef = useRef(null);
  // Latest rotated media key + epoch. Survives LiveKit reconnects (e.g. when promoted to host) so a rebuild never
  // falls back to the URL-fragment key that a removed user still holds.
  const keyStateRef = useRef(null);
  keyStateRef.current ||= loadKeyState(roomId);
  const dataSaverRef = useRef(false); // applies to later shares too
  const listeningRef = useRef(false); // viewer opted in to described audio (survives the host re-publishing it)

  // Keep latest callbacks in refs so the connection effect doesn't re-run
  // (and tear down the SFU room) on every parent render.
  const onScreenTrackSubscribedRef = useRef(onScreenTrackSubscribed);
  const onScreenTrackUnsubscribedRef = useRef(onScreenTrackUnsubscribed);
  const onLocalShareEndedRef = useRef(onLocalShareEnded);
  onLocalShareEndedRef.current = onLocalShareEnded;
  useEffect(() => {
    onScreenTrackSubscribedRef.current = onScreenTrackSubscribed;
    onScreenTrackUnsubscribedRef.current = onScreenTrackUnsubscribed;
  }, [onScreenTrackSubscribed, onScreenTrackUnsubscribed]);

  // Connect to LiveKit Room when enabled and name/roomId are present
  useEffect(() => {
    if (!enabled || !roomId || !name || !socket) return;

    let isMounted = true;
    const keyProvider = e2eeKey && isE2EESupported() ? new ExternalE2EEKeyProvider() : null;
    keyProviderRef.current = keyProvider;
    const lkRoom = new Room({
      // No adaptiveStream: it pauses video that isn't shown through track.attach(), and we play the raw tracks
      dynacast: true,
      ...(keyProvider
        ? { e2ee: { keyProvider, worker: new Worker(new URL('livekit-client/e2ee-worker', import.meta.url), { type: 'module' }) } }
        : {}),
    });
    roomRef.current = lkRoom;

    async function connectToLiveKit() {
      setIsConnecting(true);
      setError(null);

      try {
        // 1. Token over the authenticated socket (membership + PIN already enforced; host-only publish decided server-side)
        const { token, url } = await requestSfuToken(socket, 'watch', roomId);

        if (!isMounted) return;

        // 2. Wire up Room events
        lkRoom.on(RoomEvent.Connected, () => {
          if (!isMounted) return;
          console.log('[LiveKit] Connected to SFU room:', roomId);
          setIsConnected(true);
          setIsConnecting(false);
          setRoom(lkRoom);
        });

        lkRoom.on(RoomEvent.Disconnected, () => {
          if (!isMounted) return;
          console.log('[LiveKit] Disconnected from room');
          setIsConnected(false);
          setE2eeActive(false);
          setIsSharing(false);
          setRemoteScreenStream(null);
          setLocalScreenStream(null);
          setDescribedAvailable(false);
          setDescribing(false);
          setError('Media server disconnected'); // LiveKit has given up reconnecting: switch to the direct path
        });

        lkRoom.on(RoomEvent.LocalTrackUnpublished, (publication) => {
          if (!isMounted || publication.source !== Track.Source.ScreenShare) return;
          setIsSharing(false);
          setLocalScreenStream(null);
          onLocalShareEndedRef.current?.();
        });

        // Picture and film sound travel as two tracks; play them as one stream so the volume, mute, pause, boost and
        // caption controls all act on both.
        const screen = { video: null, audio: null };
        const showScreen = () => {
          setRemoteScreenStream(screen.video ? new MediaStream([screen.video, screen.audio].filter(Boolean)) : null);
        };

        // When a remote participant shares their screen
        lkRoom.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
          if (track.source === Track.Source.ScreenShare) {
            console.log('[LiveKit] Subscribed to remote screen share track');
            screen.video = track.mediaStreamTrack;
            if (dataSaverRef.current) publication.setVideoQuality(VideoQuality.LOW);
            showScreen();
            onScreenTrackSubscribedRef.current?.(participant);
          } else if (track.source === Track.Source.Microphone) {
            // Described audio: attached muted; the viewer opts in with setDescribedListening
            const el = track.attach();
            el.id = 'livekit-described-audio';
            el.muted = !listeningRef.current;
            document.body.appendChild(el);
            setDescribedAvailable(true);
          } else if (track.source === Track.Source.ScreenShareAudio) {
            console.log('[LiveKit] Subscribed to cinema audio track');
            screen.audio = track.mediaStreamTrack;
            showScreen();
          }
        });

        lkRoom.on(RoomEvent.TrackUnsubscribed, (track) => {
          if (track.source === Track.Source.ScreenShare) {
            console.log('[LiveKit] Remote screen share stopped');
            screen.video = null;
            showScreen();
            if (onScreenTrackUnsubscribedRef.current) onScreenTrackUnsubscribedRef.current();
          } else if (track.source === Track.Source.Microphone) {
            track.detach();
            document.getElementById('livekit-described-audio')?.remove();
            setDescribedAvailable(false);
          } else if (track.source === Track.Source.ScreenShareAudio) {
            console.log('[LiveKit] Remote cinema audio stopped');
            screen.audio = null;
            showScreen();
          }
        });

        // 3. Key first, then enable E2EE, then connect: no frame is ever sent unencrypted
        if (keyProvider) {
          await keyProvider.setKey(keyStateRef.current.key ?? e2eeKey);
          await lkRoom.setE2EEEnabled(true);
        }
        await lkRoom.connect(url, token);
        // Only claim E2EE once actually connected (a failed connect falls back to P2P, which is not frame-encrypted)
        if (keyProvider && isMounted) setE2eeActive(true);
      } catch (err) {
        if (!isMounted) return;
        console.warn('[LiveKit] SFU Connection could not be established (using P2P fallback):', err.message);
        setError(err.message);
        setE2eeActive(false);
        setIsConnecting(false);
      }
    }

    connectToLiveKit();

    return () => {
      isMounted = false;
      setE2eeActive(false);
      keyProviderRef.current = null;
      if (lkRoom) {
        lkRoom.disconnect();
        roomRef.current = null;
      }
    };
  }, [socket, roomId, name, isHost, enabled, e2eeKey, sessionId]);

  // Start Screen Sharing with Cinema Audio
  const startScreenShare = useCallback(async (quality = '1080p', { camera = null } = {}) => {
    const local = roomRef.current?.localParticipant;
    if (!local) throw new Error('LiveKit room is not connected');
    const { width, height, frameRate, maxBitrate } = QUALITY_PRESETS[quality] ?? QUALITY_PRESETS['1080p'];
    const publish = {
      // LiveKit's defaults are tuned for slides (15 fps, speech audio); this is film
      screenShareEncoding: { maxBitrate, maxFramerate: frameRate.ideal },
      audioPreset: AudioPresets.musicHighQualityStereo,
      forceStereo: true,
      dtx: false,
    };

    if (camera) {
      // Published under the screen-share sources, so viewers need no second code path
      const stream = await captureCamera({ width, height, frameRate }, camera);
      try {
        for (const track of stream.getTracks()) {
          if (track.kind === 'video') track.contentHint = 'motion';
          await local.publishTrack(track, { ...publish, source: track.kind === 'video' ? Track.Source.ScreenShare : Track.Source.ScreenShareAudio });
        }
      } catch (err) {
        stream.getTracks().forEach((t) => t.stop());
        throw err;
      }
      setLocalScreenStream(stream);
      setIsSharing(true);
      return stream;
    }

    await local.setScreenShareEnabled(
      true,
      {
        audio: CINEMA_AUDIO_PRESET,
        resolution: { width: width.ideal, height: height.ideal, frameRate: frameRate.ideal },
        selfBrowserSurface: 'include',
        systemAudio: 'include',
        contentHint: 'motion', // on a weak link lower the resolution, never the frame rate
      },
      publish
    );
    const tracks = [Track.Source.ScreenShare, Track.Source.ScreenShareAudio]
      .map((src) => local.getTrackPublication(src)?.track?.mediaStreamTrack)
      .filter(Boolean);
    const stream = new MediaStream(tracks);
    setLocalScreenStream(stream);
    setIsSharing(true);
    return stream;
  }, []);

  // Host: swap the picture (front/back camera) without re-publishing
  const replaceVideoTrack = useCallback(async (track) => {
    const pub = roomRef.current?.localParticipant?.getTrackPublication(Track.Source.ScreenShare);
    await pub?.track?.replaceTrack(track, true);
    setLocalScreenStream((s) => new MediaStream([track, ...(s?.getAudioTracks() ?? [])]));
  }, []);

  // Viewer: take the half-size layer to save mobile data
  const setDataSaver = useCallback((on) => {
    dataSaverRef.current = on;
    roomRef.current?.remoteParticipants.forEach((p) =>
      p.getTrackPublication(Track.Source.ScreenShare)?.setVideoQuality(on ? VideoQuality.LOW : VideoQuality.HIGH));
  }, []);

  // Stop Screen Sharing
  const stopScreenShare = useCallback(async () => {
    const currentRoom = roomRef.current;
    if (currentRoom && currentRoom.localParticipant) {
      await currentRoom.localParticipant.setScreenShareEnabled(false);
    }
    setIsSharing(false);
  }, []);

  // Host: publish / unpublish the described-audio (narration) track
  const setDescribedAudio = useCallback(async (on) => {
    await roomRef.current?.localParticipant?.setMicrophoneEnabled(on);
    setDescribing(on);
  }, []);

  // Viewer: hear or silence the host's narration
  const setDescribedListening = useCallback((on) => {
    listeningRef.current = on;
    const el = document.getElementById('livekit-described-audio');
    if (el) {
      el.muted = !on;
      if (on) el.play?.().catch(() => {});
    }
  }, []);

  // Swap in a rotated media key (delivered per-recipient by MediaKeyCoordinator)
  const rotateKey = useCallback(async (key, epoch = 0) => {
    keyStateRef.current = { key, epoch };
    try {
      sessionStorage.setItem(keyStore(roomId), JSON.stringify(keyStateRef.current));
    } catch { /* storage unavailable: only refresh recovery is lost */ }
    await keyProviderRef.current?.setKey(key);
  }, [roomId]);

  return {
    e2eeActive,
    describedAvailable,
    describing,
    setDescribedAudio,
    setDescribedListening,
    rotateKey,
    keyStateRef,
    localScreenStream,
    room,
    isConnected,
    isConnecting,
    error,
    remoteScreenStream,
    isSharing,
    startScreenShare,
    replaceVideoTrack,
    setDataSaver,
    stopScreenShare,
  };
}
