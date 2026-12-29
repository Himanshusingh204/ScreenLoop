// useWebRTC.js — Production WebRTC peer connection management
// Includes ICE candidate queuing, dynamic bitrate adaptation, and robust recovery

import { useRef, useCallback } from 'react';
import { getIceServers } from '../utils/webrtcConfig';
import { CINEMA_AUDIO_PRESET } from '../utils/audioPresets';
import { captureCamera } from '../utils/capture';

/** Browsers negotiate Opus as low-bitrate mono unless the SDP asks for stereo: ask, so film sound survives. */
export function stereoOpus(sdp) {
  const pt = sdp.match(/a=rtpmap:(\d+) opus\/48000/i)?.[1];
  if (!pt) return sdp;
  return sdp.replace(new RegExp(`(a=fmtp:${pt} [^\\r\\n]*)`), '$1;stereo=1;sprop-stereo=1;maxaveragebitrate=256000');
}
const withStereo = (d) => ({ type: d.type, sdp: stereoOpus(d.sdp) });

// Video quality presets
export const QUALITY_PRESETS = {
  '720p': {
    label: '720p HD',
    maxBitrate: 3_000_000,
    width: { ideal: 1280, max: 1280 },
    height: { ideal: 720, max: 720 },
    frameRate: { ideal: 30, max: 30 },
  },
  '1080p': {
    label: '1080p FHD',
    maxBitrate: 6_000_000,
    width: { ideal: 1920, max: 1920 },
    height: { ideal: 1080, max: 1080 },
    frameRate: { ideal: 30, max: 30 },
  },
  '1440p': {
    label: '1440p 2K',
    maxBitrate: 10_000_000,
    width: { ideal: 2560, max: 2560 },
    height: { ideal: 1440, max: 1440 },
    frameRate: { ideal: 30, max: 30 },
  },
};

// High-quality cinema audio constraints
const AUDIO_CONSTRAINTS = CINEMA_AUDIO_PRESET;

/**
 * @param {object} params
 * @param {import('socket.io-client').Socket} params.socket
 * @param {boolean} params.isHost
 * @param {function} params.onStream      — called with (MediaStream) when viewer gets stream
 * @param {function} params.onTrackEnded  — called when host's share track ends
 */
export function useWebRTC({ socket, isHost, onStream, onTrackEnded }) {
  const peers = useRef({});
  const localStream = useRef(null);
  const outgoing = useRef(null); // what viewers receive: our own capture, or the SFU share sent directly
  const qualityRef = useRef('1080p');
  const sendOfferRef = useRef(null);
  const pendingIceCandidates = useRef({}); // targetId -> Array<RTCIceCandidateInit>

  // Helper to flush buffered ICE candidates once remoteDescription is set
  const processPendingIce = useCallback(async (targetId) => {
    const peer = peers.current[targetId];
    const queue = pendingIceCandidates.current[targetId];
    if (peer && peer.remoteDescription && queue && queue.length > 0) {
      while (queue.length > 0) {
        const candidate = queue.shift();
        try {
          await peer.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.warn('[webrtc] Buffered ICE candidate error:', err);
        }
      }
    }
  }, []);

  // Create a peer connection
  const createPeer = useCallback(
    (targetId) => {
      if (peers.current[targetId]) {
        peers.current[targetId].close();
      }

      const peer = new RTCPeerConnection(getIceServers());
      // keep candidates that arrived before the offer
      pendingIceCandidates.current[targetId] ||= [];

      peer.onicecandidate = ({ candidate }) => {
        if (candidate && socket) {
          socket.emit('webrtc:ice', { targetId, candidate });
        }
      };

      peer.onconnectionstatechange = () => {
        console.debug(`[webrtc] Peer ${targetId} state: ${peer.connectionState}`);
        if (peer.connectionState === 'failed') {
          // The host starts over with a fresh connection; the viewer answers whatever offer comes next
          console.warn('[webrtc] Connection failed. Reconnecting…');
          if (isHost && peers.current[targetId] === peer) sendOfferRef.current?.(targetId, outgoing.current);
        }
      };

      // Viewer: receive the inbound stream
      if (!isHost) {
        peer.ontrack = (event) => {
          console.debug('[webrtc] Received remote stream track:', event.track.kind);
          if (event.streams && event.streams[0] && onStream) {
            onStream(event.streams[0]);
          }
        };
      }

      peers.current[targetId] = peer;
      return peer;
    },
    [socket, isHost, onStream]
  );

  // Someone left: drop their connection
  const closePeer = useCallback((targetId) => {
    peers.current[targetId]?.close();
    delete peers.current[targetId];
    delete pendingIceCandidates.current[targetId];
  }, []);

  // Cleanup
  const stopScreenShare = useCallback(() => {
    if (localStream.current) {
      localStream.current.getTracks().forEach((t) => t.stop());
      localStream.current = null;
    }
    outgoing.current = null;
    Object.values(peers.current).forEach((p) => p.close());
    peers.current = {};
    pendingIceCandidates.current = {};
  }, []);

  // Host: swap the picture (front/back camera) without renegotiating
  const replaceVideoTrack = useCallback((track) => {
    new Set([localStream.current, outgoing.current]).forEach((stream) => {
      stream?.getVideoTracks().forEach((t) => stream.removeTrack(t));
      stream?.addTrack(track);
    });
    Object.values(peers.current).forEach((p) =>
      p.getSenders().find((s) => s.track?.kind === 'video')?.replaceTrack(track).catch((err) => console.warn('[webrtc] replaceTrack:', err)));
    if (localStream.current) {
      track.addEventListener('ended', () => {
        stopScreenShare();
        onTrackEnded?.();
      });
    }
  }, [stopScreenShare, onTrackEnded]);

  // Host: capture the screen, or the camera on devices that cannot share a screen
  const startScreenShare = useCallback(
    async (quality = '1080p', { camera = null } = {}) => {
      const videoConstraints = QUALITY_PRESETS[quality] ?? QUALITY_PRESETS['1080p'];

      try {
        const stream = camera ? await captureCamera(videoConstraints, camera) : await navigator.mediaDevices.getDisplayMedia({
          video: {
            ...videoConstraints,
            displaySurface: 'monitor',
          },
          audio: AUDIO_CONSTRAINTS,
        });

        localStream.current = stream;
        qualityRef.current = quality;

        stream.getVideoTracks()[0].addEventListener('ended', () => {
          stopScreenShare();
          if (onTrackEnded) onTrackEnded();
        });

        const vt = stream.getVideoTracks()[0];
        vt.contentHint = 'motion'; // on a weak link lower the resolution, never the frame rate
        const { width, height, frameRate: fps } = vt.getSettings();
        console.debug(`[webrtc] Capturing at ${width}×${height} @ ${fps}fps (${quality})`);

        return stream;
      } catch (err) {
        console.warn('[webrtc] getDisplayMedia:', err.name);
        throw err;
      }
    },
    [onTrackEnded, stopScreenShare]
  );

  // Host: send offer to a viewer
  const sendOfferToViewer = useCallback(
    async (viewerId, stream = localStream.current) => {
      if (!stream) return;
      outgoing.current = stream;

      const peer = createPeer(viewerId);

      stream.getTracks().forEach((track) => {
        const sender = peer.addTrack(track, stream);
        if (track.kind !== 'video') return;
        const params = sender.getParameters();
        params.encodings = [{ ...params.encodings?.[0], maxBitrate: QUALITY_PRESETS[qualityRef.current]?.maxBitrate }];
        sender.setParameters(params).catch(() => {});
      });

      try {
        const offer = withStereo(await peer.createOffer());
        await peer.setLocalDescription(offer);
        socket.emit('webrtc:offer', { targetId: viewerId, offer });
      } catch (err) {
        console.error('[webrtc] sendOfferToViewer error:', err);
      }
    },
    [createPeer, socket]
  );

  sendOfferRef.current = sendOfferToViewer;

  // Viewer: handle incoming offer
  const handleOffer = useCallback(
    async ({ fromId, offer }) => {
      const peer = createPeer(fromId);
      try {
        await peer.setRemoteDescription(new RTCSessionDescription(offer));
        await processPendingIce(fromId);

        const answer = withStereo(await peer.createAnswer());
        await peer.setLocalDescription(answer);
        socket.emit('webrtc:answer', { targetId: fromId, answer });
      } catch (err) {
        console.error('[webrtc] handleOffer error:', err);
      }
    },
    [createPeer, socket, processPendingIce]
  );

  // Host: handle viewer's answer
  const handleAnswer = useCallback(async ({ fromId, answer }) => {
    const peer = peers.current[fromId];
    if (peer) {
      try {
        await peer.setRemoteDescription(new RTCSessionDescription(answer));
        await processPendingIce(fromId);
      } catch (err) {
        console.warn('[webrtc] handleAnswer error:', err);
      }
    }
  }, [processPendingIce]);

  // Handle incoming ICE candidate (with queuing)
  const handleIce = useCallback(async ({ fromId, candidate }) => {
    if (!candidate) return;
    const peer = peers.current[fromId];

    if (!peer || !peer.remoteDescription) {
      if (!pendingIceCandidates.current[fromId]) {
        pendingIceCandidates.current[fromId] = [];
      }
      pendingIceCandidates.current[fromId].push(candidate);
      return;
    }

    try {
      await peer.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      console.warn('[webrtc] addIceCandidate error:', err);
    }
  }, []);

  return {
    peers,
    localStream,
    startScreenShare,
    replaceVideoTrack,
    sendOfferToViewer,
    handleOffer,
    handleAnswer,
    handleIce,
    stopScreenShare,
    closePeer,
  };
}
