// Room.jsx — Main watch room orchestrator with Web APIs & clean barrel imports
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

// Clean Barrel Imports
import {
  JoinModal,
  TopBar,
  VideoPlayer,
  CaptionsLayer,
  ControlBar,
  ChatSidebar,
  ToastContainer,
  LoaderPage,
  ReactionOverlay,
  CursorOverlay,
  StatsOverlay,
  ShareModal,
  AnnotationCanvas,
} from '../components';

import {
  useWebRTC,
  useRoom,
  useWebRTCStats,
  useWakeLock,
  useSoundEffects,
  useNetworkStatus,
  useScreenRecording,
  useSignalingSocket,
  useLiveKitRoom,
  useMediaKeyRotation,
} from '../hooks';

import { fireRoomLaunchConfetti, addRecentRoom, setTurnServers } from '../utils';
import { isShortcut } from '../utils/shortcuts';
import { SERVER_URL } from '../utils/serverUrl';
import { canShareScreen, captureCamera } from '../utils/capture';
import { QUALITY_PRESETS } from '../hooks/useWebRTC';
import { useAppHeight } from '../hooks/useAppHeight';
import { CornersIn } from '../components/icons';

const sessionKey = (roomId) => `room-session-${roomId}`;

export default function Room() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const intendedHost = searchParams.get('host') === 'true';
  const [roomKey] = useState(() => window.location.hash.replace('#', ''));

  // Clear ?host=true from the URL so users don't share it
  useEffect(() => {
    if (searchParams.has('host')) {
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, '', newUrl);
    }
  }, [searchParams]);

  // Phase / connection state
  const [phase, setPhase]           = useState('joining');
  const [myName, setMyName]         = useState('');
  const [modalError, setModalError] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.matchMedia('(min-height: 501px)').matches
  );
  // On a phone held sideways the chat covers the film, so turning the phone closes it
  useEffect(() => {
    const sideways = window.matchMedia('(max-height: 500px)');
    const onChange = () => { if (sideways.matches) setSidebarOpen(false); };
    sideways.addEventListener('change', onChange);
    return () => sideways.removeEventListener('change', onChange);
  }, []);
  useAppHeight();
  const [isSharing, setIsSharing]   = useState(false);
  const [cameraFacing, setCameraFacing] = useState(null); // 'environment' | 'user' while a camera is live
  const [dataSaver, setDataSaverOn] = useState(false);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isActualHost, setIsActualHost] = useState(intendedHost);

  // Modals and Overlays State
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [statsVisible, setStatsVisible]       = useState(false);
  const [sessionId, setSessionId] = useState(null); // socket id the server last accepted into the room
  const [drawModeActive, setDrawModeActive]   = useState(false);
  const [closedMessage, setClosedMessage] = useState('');
  const [unread, setUnread] = useState(0); // chat that arrived while the sidebar was closed

  // Shared signaling connection (Phase 2: useSignalingSocket)
  const {
    socket,
    connected,
    reconnecting,
    reconnectAttempt,
  } = useSignalingSocket(SERVER_URL, { room: roomId });

  // Audio-only mode & Quality state
  const [audioOnly, setAudioOnly] = useState(false);
  const [hearDescribed, setHearDescribed] = useState(false);
  const [currentQuality, setCurrentQuality] = useState('1080p');

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFullscreenHint, setShowFullscreenHint] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef(null);

  // Web APIs Hooks (Wake Lock, SFX Synthesizer, Network Status)
  const { isOnline } = useNetworkStatus();
  const { playJoinChime, playLeaveChime, playMessagePing, playReactionPop } = useSoundEffects();

  // Refs
  const addToastRef = useRef(null);
  const videoRef    = useRef(null);
  const roomRef     = useRef(null);

  // Latest join credentials (name/pin/gender) — used to re-join after a reconnect.
  const joinInfoRef = useRef({ name: '', pin: '', gender: 'neutral', isHost: false, hostToken: '' });
  const rejoinTriesRef = useRef(0);
  // Latest phase — lets error handlers behave differently before/after joining.
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  // Track initial socket connect to avoid double-joining on first handshake
  // (auto-rejoin/handleJoin handle the first join; connect handler is for reconnects).
  const initialConnectHandledRef = useRef(false);

  // Socket.io Connection
  // Owned by useSignalingSocket (shared hook). Room-specific rejoin logic lives
  // in the WebRTC signaling effect + auto-rejoin effect below.

  // Keep this tab's way back into the room (refresh, dropped connection)
  const rememberJoin = useCallback((patch) => {
    joinInfoRef.current = { ...joinInfoRef.current, ...patch };
    try {
      sessionStorage.setItem(sessionKey(roomId), JSON.stringify(joinInfoRef.current));
    } catch { /* storage unavailable — only refresh recovery is lost */ }
  }, [roomId]);
  const forgetJoin = useCallback(() => {
    joinInfoRef.current = { ...joinInfoRef.current, name: '' }; // or the next reconnect would put a removed person back in
    try {
      sessionStorage.removeItem(sessionKey(roomId));
    } catch { /* ignore */ }
  }, [roomId]);

  // First entry: a host creates, everyone else joins. A host with a token is returning, so tries to join first.
  const enterRoom = useCallback(() => {
    const { name, pin, gender, isHost, hostToken } = joinInfoRef.current;
    if (isHost && !hostToken) socket.emit('room:create', { roomId, name, pin, gender });
    else socket.emit('room:join', { roomId, name, pin, gender, hostToken });
  }, [socket, roomId]);

  // Auto-rejoin from sessionStorage on refresh
  useEffect(() => {
    if (!socket) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(sessionKey(roomId)));
      if (!saved?.name) return;
      joinInfoRef.current = saved;
      setMyName(saved.name);
      setModalLoading(true);
      enterRoom();
    } catch { /* ignore corrupt data */ }
  }, [socket, roomId, enterRoom]);

  // Every way a share can end (our button, the browser's own bar, P2P or SFU) goes through here
  const shareEndedRef = useRef(null);

  // WebRTC Engine
  const {
    startScreenShare, sendOfferToViewer, replaceVideoTrack,
    handleOffer, handleAnswer, handleIce,
    stopScreenShare, closePeer, localStream, peers,
  } = useWebRTC({
    socket,
    isHost: isActualHost,
    onStream: (stream) => setRemoteStream(stream),
    onTrackEnded: () => shareEndedRef.current?.(),
  });

  // LiveKit SFU Media Engine
  const {
    room: lkRoom,
    localScreenStream: lkLocalStream,
    isConnected: isLiveKitActive,
    remoteScreenStream: lkRemoteStream,
    startScreenShare: startLiveKitScreenShare,
    stopScreenShare: stopLiveKitScreenShare,
    replaceVideoTrack: replaceLiveKitVideoTrack,
    setDataSaver,
    error: lkError,
    rotateKey: rotateMediaKey,
    e2eeActive,
    keyStateRef: mediaKeyStateRef,
    describedAvailable,
    describing,
    setDescribedAudio,
    setDescribedListening,
  } = useLiveKitRoom({
    socket,
    roomId,
    name: myName,
    isHost: isActualHost,
    e2eeKey: roomKey || null,
    enabled: phase === 'room' && !!myName,
    sessionId: isActualHost ? null : sessionId, // not for the host: re-connecting would end their share
    onLocalShareEnded: () => shareEndedRef.current?.(),
  });

  const stream = isActualHost
    ? (isSharing ? lkLocalStream || localStream.current : null)
    : lkRemoteStream || remoteStream;

  useWakeLock(!!stream);

  // Screen Recording Hook
  const {
    isRecording,
    recordingTime,
    startRecording,
    stopRecording,
  } = useScreenRecording(isActualHost ? stream : null);

  // Telemetry Hook
  const getSfuReport = useCallback(() => {
    const pubs = isActualHost
      ? [...lkRoom.localParticipant.videoTrackPublications.values()]
      : [...lkRoom.remoteParticipants.values()].flatMap((p) => [...p.videoTrackPublications.values()]);
    return pubs.find((p) => p.track)?.track.getRTCStatsReport();
  }, [lkRoom, isActualHost]);
  const streamStats = useWebRTCStats({
    peersRef: peers,
    isHost: isActualHost,
    isSharing: !!stream,
    getSfuReport: isLiveKitActive && lkRoom ? getSfuReport : null,
  });

  // Room State & Crypto Messaging
  const {
    participants, setParticipants, setHostId,
    toasts, chatMessages, hostOnlyControls, setHostOnlyControls,
    emitSync, sendChatMessage, deleteChatMessage, editChatMessage, emitTyping, typingUsers, addToast,
  } = useRoom({
    socket,
    roomId, myName, isHost: isActualHost, roomKey,
    onInitiateOffer: useCallback(async (viewerId) => {
      if (isActualHost && localStream.current) {
        await sendOfferToViewer(viewerId);
      }
    }, [isActualHost, sendOfferToViewer, localStream]),
  });

  addToastRef.current = addToast;

  // Direct streams for viewers who cannot reach the media server (strict mobile or office networks).
  // In peer-to-peer mode the host already offers to everyone, so this matters only while sharing through the SFU.
  const directViewers = useRef(new Set());
  const hostSocketId = participants.find((p) => p.isHost)?.socketId;
  useEffect(() => {
    if (socket && lkError && phase === 'room' && !isActualHost && hostSocketId) socket.emit('webrtc:need-offer', { roomId });
  }, [socket, lkError, phase, isActualHost, hostSocketId, sessionId, roomId]);
  useEffect(() => {
    if (!socket) return undefined;
    const onNeedOffer = ({ fromId }) => {
      directViewers.current.add(fromId);
      if (lkLocalStream) sendOfferToViewer(fromId, lkLocalStream);
    };
    const onLeft = ({ socketId }) => directViewers.current.delete(socketId);
    socket.on('webrtc:need-offer', onNeedOffer);
    socket.on('room:user-left', onLeft);
    return () => {
      socket.off('webrtc:need-offer', onNeedOffer);
      socket.off('room:user-left', onLeft);
    };
  }, [socket, lkLocalStream, sendOfferToViewer]);

  // Media E2EE: the SFU only ever sees ciphertext; host rotates the key when it removes someone.
  useMediaKeyRotation({ socket, roomId, roomKey, enabled: e2eeActive, isHost: isActualHost, applyKey: rotateMediaKey, keyStateRef: mediaKeyStateRef, participants });
  useEffect(() => {
    if (e2eeActive) addToast('Media is end-to-end encrypted');
  }, [e2eeActive, addToast]);

  // Play audio on new incoming chat messages
  const lastMsgCount = useRef(0);
  useEffect(() => {
    if (chatMessages.length > lastMsgCount.current) {
      const incoming = chatMessages.slice(lastMsgCount.current).filter((m) => !m.system && m.socketId !== socket?.id).length;
      if (incoming) {
        playMessagePing();
        if (!sidebarOpen) setUnread((n) => n + incoming);
      }
    }
    lastMsgCount.current = chatMessages.length;
  }, [chatMessages, playMessagePing, sidebarOpen, socket]);
  useEffect(() => {
    if (sidebarOpen) setUnread(0);
  }, [sidebarOpen]);

  // Network offline alerts
  useEffect(() => {
    if (!isOnline) {
      addToast('Network offline — reconnecting…');
    }
  }, [isOnline, addToast]);

  // Signaling reconnect failure (previously inside the inline connection effect)
  useEffect(() => {
    if (!socket) return;
    const onFailed = () => addToast('Could not reconnect. Please refresh.');
    socket.io.on('reconnect_failed', onFailed);
    return () => {
      socket.io.off('reconnect_failed', onFailed);
    };
  }, [socket, addToast]);

  // WebRTC Signaling Listeners
  useEffect(() => {
    if (!socket) return;
    const handleStreamEnd = () => {
      // Host ended the screen share — clear the stream on viewers
      setRemoteStream(null);
    };
    socket.on('webrtc:offer',  handleOffer);
    socket.on('webrtc:answer', handleAnswer);
    socket.on('webrtc:ice',    handleIce);
    socket.on('webrtc:stream-end', handleStreamEnd);
    const onPromoted = ({ hostToken } = {}) => {
      setIsActualHost(true);
      setRemoteStream(null); // the previous host's picture is gone
      // A token means a deliberate hand-over: from now on this tab is the one that can reclaim the room
      if (hostToken) rememberJoin({ isHost: true, hostToken });
    };
    socket.on('room:promoted-to-host', onPromoted);
    const onDemoted = ({ message }) => {
      shareEndedRef.current?.({ demoted: true });
      setIsActualHost(false);
      addToast(`${message}`);
    };
    socket.on('room:demoted', onDemoted);
    const onLeft = ({ socketId, newHostId }) => {
      closePeer(socketId);
      if (newHostId) setRemoteStream(null);
    };
    socket.on('room:user-left', onLeft);
    const onKicked = () => {
      forgetJoin();
      setClosedMessage('You were removed from this room by the host.');
    };
    socket.on('room:kicked', onKicked);
    const onClosed = ({ message }) => {
      forgetJoin();
      setClosedMessage(message);
      setTimeout(() => { window.location.href = '/'; }, 3000);
    };
    socket.on('room:closed', onClosed);

    // Task 41/52: Re-join on every successful connect after the first handshake
    // so the host re-offers a WebRTC stream. The join payload is replayed from
    // joinInfoRef so PIN-protected rooms and avatar gender survive a network blip.
    const handleConnect = () => {
      if (!initialConnectHandledRef.current) {
        initialConnectHandledRef.current = true;
        return; // initial connect — handled by auto-rejoin or manual join
      }
      if (!joinInfoRef.current.name) return; // not joined yet
      addToast('Reconnected');
      enterRoom();
    };
    socket.on('connect', handleConnect);

    // If socket is already connected when this effect mounts, mark initial connect handled
    // so subsequent reconnects will trigger rejoin.
    if (socket.connected) {
      initialConnectHandledRef.current = true;
    }

    return () => {
      socket.off('webrtc:offer',  handleOffer);
      socket.off('webrtc:answer', handleAnswer);
      socket.off('webrtc:ice',    handleIce);
      socket.off('webrtc:stream-end', handleStreamEnd);
      socket.off('room:promoted-to-host', onPromoted);
      socket.off('room:demoted', onDemoted);
      socket.off('room:user-left', onLeft);
      socket.off('room:kicked', onKicked);
      socket.off('room:closed', onClosed);
      socket.off('connect', handleConnect);
    };
  }, [socket, handleOffer, handleAnswer, handleIce, closePeer, addToast, enterRoom, rememberJoin, forgetJoin]);

  // Room Join Events
  useEffect(() => {
    if (!socket) return;
    const onJoined = ({ participants: p, isHost: h, hostId, hostOnlyControls: hoc, hostToken, iceServers }) => {
      setTurnServers(iceServers);
      setSessionId(socket.id);
      const firstEntry = phaseRef.current === 'joining';
      rejoinTriesRef.current = 0;
      if (h) rememberJoin({ isHost: true, hostToken });
      else if (isSharingRef.current) shareEndedRef.current?.({ demoted: true }); // came back as a guest
      setParticipants(p);
      setHostId(hostId);
      setIsActualHost(h);
      // Task 42: Apply correct hostOnlyControls state from server for late joiners
      if (hoc !== undefined) setHostOnlyControls(hoc);
      // Task 72: Remember this room for the Home "Recent Rooms" section
      addRecentRoom(roomId);
      setModalLoading(false);
      setPhase('room');
      playJoinChime();
      // Task 55: Only fire confetti for host
      if (h && firstEntry) fireRoomLaunchConfetti();
    };
    const onError = ({ message }) => {
      const info = joinInfoRef.current;
      const notFound = /not found/i.test(message);
      // Creating a room that is already open (a refresh raced the old tab): walk in instead
      if (/already exists/i.test(message) && info.name) {
        socket.emit('room:join', { roomId, name: info.name, pin: info.pin, gender: info.gender, hostToken: info.hostToken });
        return;
      }
      // The server forgot the room (restart, or the host was alone when the line dropped)
      if (notFound && info.hostToken) {
        socket.emit('room:create', { roomId, name: info.name, pin: info.pin, gender: info.gender });
        return;
      }
      if (notFound && phaseRef.current !== 'joining' && rejoinTriesRef.current < 5) {
        rejoinTriesRef.current += 1;
        if (rejoinTriesRef.current === 1) addToast('Waiting for the host to come back…');
        setTimeout(enterRoom, 2000);
        return;
      }
      if (/PIN/.test(message) || notFound) forgetJoin();
      setModalError(message);
      setModalLoading(false);
      if (phaseRef.current !== 'joining') {
        addToast(`${message}`);
        if (notFound) setClosedMessage('This room has ended.');
      }
    };
    socket.on('room:joined', onJoined);
    socket.on('room:error',  onError);
    return () => {
      socket.off('room:joined', onJoined);
      socket.off('room:error',  onError);
    };
  }, [socket, roomId, setParticipants, setHostId, setHostOnlyControls, playJoinChime, addToast, enterRoom, rememberJoin, forgetJoin]);

  // Media Session API
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'Watch party',
        artist: isActualHost ? 'Hosting on Screenloop' : 'Watching on Screenloop',
      });
    }
  }, [roomId, isActualHost]);

  // Track Fullscreen State
  useEffect(() => {
    const onChange = () => {
      const fs = !!document.fullscreenElement;
      setIsFullscreen(fs);
      if (!fs) {
        setControlsVisible(true);
        clearTimeout(hideTimer.current);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Auto-hide Controls in Fullscreen
  const showControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    if (isFullscreen) {
      hideTimer.current = setTimeout(() => setControlsVisible(false), 3000);
    }
  }, [isFullscreen]);

  useEffect(() => {
    if (isFullscreen) {
      showControls();
      setShowFullscreenHint(true);
      const t = setTimeout(() => setShowFullscreenHint(false), 3000);
      return () => clearTimeout(t);
    } else {
      clearTimeout(hideTimer.current);
      setControlsVisible(true);
      setShowFullscreenHint(false);
    }
    return () => clearTimeout(hideTimer.current);
  }, [isFullscreen, showControls]);

  // Fullscreen Toggle
  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        // iPhone Safari can only make the video itself fullscreen
        if (roomRef.current?.requestFullscreen) {
          await roomRef.current.requestFullscreen();
          screen.orientation?.lock?.('landscape').catch(() => {}); // Android turns the film sideways; others ignore it
        } else videoRef.current?.webkitEnterFullscreen?.();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('[fullscreen]', err);
    }
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (isShortcut(e, 'KeyF')) toggleFullscreen();
      if (isShortcut(e, 'Escape')) {
        if (shareModalOpen) setShareModalOpen(false);
        else if (isFullscreen) toggleFullscreen();
        else if (sidebarOpen) setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFullscreen, shareModalOpen, isFullscreen, sidebarOpen]);

  // Apply incoming playback sync events to the local video element
  // Server broadcasts sync events to other participants; apply them here so
  // pause/play/seek actually affects playback (toasts are handled in useRoom).
  useEffect(() => {
    if (!socket) return;
    const onSyncPlay = () => {
      const video = videoRef.current;
      if (video) video.play().catch(() => {});
    };
    const onSyncPause = () => {
      const video = videoRef.current;
      if (video) video.pause();
    };
    const onSyncSeek = ({ time }) => {
      const video = videoRef.current;
      if (video && typeof time === 'number' && Number.isFinite(time)) {
        video.currentTime = time;
      }
    };
    socket.on('sync:play', onSyncPlay);
    socket.on('sync:pause', onSyncPause);
    socket.on('sync:seek', onSyncSeek);
    return () => {
      socket.off('sync:play', onSyncPlay);
      socket.off('sync:pause', onSyncPause);
      socket.off('sync:seek', onSyncSeek);
    };
  }, [socket]);

  // Room Actions
  const handleJoin = useCallback(({ name, pin, gender }) => {
    if (!socket) {
      setModalError('Not connected to server. Please wait or refresh.');
      return;
    }
    rememberJoin({ name, pin: pin || '', gender: gender || 'neutral', isHost: intendedHost, hostToken: '' });
    setMyName(name);
    setModalLoading(true);
    setModalError(null);
    enterRoom();
  }, [intendedHost, socket, rememberJoin, enterRoom]);

  // Latest SFU state for async handlers (the Share click can land while the SFU is still connecting)
  const sfuStateRef = useRef({ active: false, pending: false });
  sfuStateRef.current = { active: isLiveKitActive, pending: phase === 'room' && !!myName && !isLiveKitActive && !lkError };

  const isSharingRef = useRef(false);
  isSharingRef.current = isSharing;
  shareEndedRef.current = ({ demoted = false } = {}) => {
    if (!isSharingRef.current) return;
    isSharingRef.current = false;
    stopScreenShare(); // P2P capture, if any
    if (demoted) stopLiveKitScreenShare();
    else socket?.emit('webrtc:stop', { roomId }); // viewers clear the last frame
    setIsSharing(false);
    setCameraFacing(null);
    setDrawModeActive(false);
    setAudioOnly(false);
    addToast('Screen sharing stopped');
  };

  const handleShare = useCallback(async (quality = '1080p', camera = null) => {
    const started = camera ? 'Your camera is live' : 'Screen sharing started';
    try {
      // If the SFU is still connecting, wait for it to settle: silently falling back to P2P here would skip the SFU
      // and its media E2EE for the whole session.
      if (sfuStateRef.current.pending) {
        addToast('Connecting to the secure media server…');
        for (let i = 0; i < 100 && sfuStateRef.current.pending; i++) await new Promise((r) => setTimeout(r, 150));
      }
      if (sfuStateRef.current.active) {
        const shared = await startLiveKitScreenShare(quality, { camera });
        setIsSharing(true);
        for (const id of directViewers.current) await sendOfferToViewer(id, shared);
        addToast(started);
      } else {
        await startScreenShare(quality, { camera });
        setIsSharing(true);
        const viewers = participants.filter((p) => !p.isHost);
        for (const viewer of viewers) await sendOfferToViewer(viewer.socketId);
        addToast(started);
      }
      setCameraFacing(camera);
    } catch (err) {
      setIsSharing(false);
      // Task 56: Show helpful message for permission denied
      if (err.name === 'NotAllowedError') {
        addToast(camera
          ? 'Camera access was refused. Allow it in your browser’s site settings, then try again.'
          : 'Sharing cancelled. Press Share screen to pick a tab, window or screen.');
      } else {
        addToast(`Could not start: ${err.message}`);
      }
    }
  }, [startLiveKitScreenShare, startScreenShare, participants, sendOfferToViewer, addToast]);

  const handleFlipCamera = useCallback(async () => {
    if (isRecording) { // a recorder cannot change track
      addToast('Stop the recording before you switch cameras.');
      return;
    }
    const next = cameraFacing === 'user' ? 'environment' : 'user';
    try {
      stream?.getVideoTracks().forEach((t) => t.stop()); // phones open one camera at a time
      const [track] = (await captureCamera(QUALITY_PRESETS[currentQuality], next, false)).getVideoTracks();
      track.contentHint = 'motion';
      track.enabled = !audioOnly;
      replaceVideoTrack(track);
      if (lkLocalStream) await replaceLiveKitVideoTrack(track);
      setCameraFacing(next);
    } catch (err) {
      console.warn('[camera] flip failed:', err);
      addToast('The other camera could not be opened. Stop and start the camera again.');
    }
  }, [cameraFacing, stream, currentQuality, audioOnly, isRecording, replaceVideoTrack, replaceLiveKitVideoTrack, lkLocalStream, addToast]);

  const handleToggleDataSaver = () => {
    setDataSaver(!dataSaver);
    setDataSaverOn(!dataSaver);
  };

  const handleStopShare = useCallback(() => {
    if (lkLocalStream) stopLiveKitScreenShare(); // unpublishing reports back through onLocalShareEnded
    else shareEndedRef.current?.();
  }, [lkLocalStream, stopLiveKitScreenShare]);

  const handleToggleRecording = useCallback(() => {
    if (isRecording) stopRecording();
    else startRecording();
  }, [isRecording, startRecording, stopRecording]);

  const handleReaction = useCallback((emoji) => {
    playReactionPop();
    socket?.emit('room:reaction', { roomId, emoji });
  }, [roomId, socket, playReactionPop]);

  // Host: everyone stops receiving picture. Viewer: only their own player goes dark.
  const handleToggleAudioOnly = useCallback(() => {
    const next = !audioOnly;
    stream?.getVideoTracks().forEach((t) => { t.enabled = !next; });
    setAudioOnly(next);
    addToast(next ? 'Audio only' : 'Video back on');
  }, [audioOnly, stream, addToast]);

  const handleQualityChange = useCallback((newQuality) => {
    setCurrentQuality(newQuality);
  }, []);

  const handleKick = useCallback((targetId, ban = false) => {
    socket?.emit('room:kick', { roomId, targetId, ban: ban === true });
    playLeaveChime();
  }, [roomId, socket, playLeaveChime]);

  const handleTransferHost = useCallback((newHostId) => {
    if (isSharingRef.current) socket?.emit('webrtc:stop', { roomId });
    shareEndedRef.current?.({ demoted: true });
    socket?.emit('room:transfer-host', { roomId, newHostId });
    rememberJoin({ isHost: false, hostToken: '' });
    setIsActualHost(false);
  }, [roomId, socket, rememberJoin]);

  // Leaving on purpose: the host ends the room for everyone, a guest just goes
  const handleLeave = useCallback(async () => {
    forgetJoin();
    if (isActualHost && socket) {
      // Wait for the server: leaving straight away can drop the message and leave the room open
      await socket.timeout(2000).emitWithAck('room:close', { roomId }).catch(() => {});
    }
  }, [isActualHost, socket, roomId, forgetJoin]);

  // Render
  if (!socket && phase === 'joining') {
    return <LoaderPage text="Connecting to server…" />;
  }

  if (phase === 'joining') {
    const isNotFound = modalError && modalError.toLowerCase().includes('not found');
    return (
      <JoinModal
        roomId={roomId}
        isCreating={intendedHost}
        onJoin={handleJoin}
        error={modalError}
        loading={modalLoading}
        showGoHome={isNotFound}
        connected={connected}
      />
    );
  }

  const mySocketId = socket?.id;

  return (
    <div
      ref={roomRef}
      className={[
        'room-layout',
        isFullscreen ? 'is-fullscreen' : '',
        isFullscreen && !controlsVisible ? 'cursor-hidden' : '',
      ].filter(Boolean).join(' ')}
      onMouseMove={isFullscreen ? showControls : undefined}
      onClick={isFullscreen ? showControls : undefined}
    >
      {/* ── TopBar: hidden in fullscreen ──────────────────────────────────── */}
      {!isFullscreen && (
        <TopBar
          roomId={roomId}
          roomKey={roomKey}
          participantCount={participants.length}
          connected={connected}
          streamQuality={isLiveKitActive ? 'good' : streamStats.quality}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
          onOpenShare={() => setShareModalOpen(true)}
          isHost={isActualHost}
          unread={unread}
          streaming={!!stream}
          onLeave={handleLeave}
        />
      )}

      {/* ── Main content area ─────────────────────────────────────────────── */}
      <div className="room-main">

        {/* Video area */}
        <div className="room-video-area">
          <VideoPlayer
            stream={stream}
            isHost={isActualHost}
            audioOnly={audioOnly}
            mirrored={isActualHost && cameraFacing === 'user'}
            videoRef={videoRef}
          >
            <AnnotationCanvas
              socket={socket}
              isHost={isActualHost}
              roomId={roomId}
              active={drawModeActive}
              onToggleActive={() => setDrawModeActive((d) => !d)}
            />
            <CursorOverlay socket={socket} isHost={isActualHost} roomId={roomId} />
          </VideoPlayer>

          {stream && <CaptionsLayer stream={stream} />}

          <ReactionOverlay socket={socket} />

          {/* Telemetry Diagnostics HUD */}
          <StatsOverlay
            stats={streamStats}
            visible={statsVisible}
            onClose={() => setStatsVisible(false)}
            isHost={isActualHost}
          />

          {/* ControlBar: static normally, floating overlay in fullscreen */}
          <ControlBar
            isActualHost={isActualHost}
            isSharing={isSharing}
            stream={stream}
            hostOnlyControls={hostOnlyControls}
            videoRef={videoRef}
            isFullscreen={isFullscreen}
            controlsVisible={controlsVisible}
            statsVisible={statsVisible}
            onToggleStats={() => setStatsVisible((s) => !s)}
            drawModeActive={drawModeActive}
            onToggleDrawMode={() => setDrawModeActive((d) => !d)}
            onShareScreen={canShareScreen() ? handleShare : null}
            onShareCamera={(quality) => handleShare(quality, 'environment')}
            onFlipCamera={cameraFacing ? handleFlipCamera : null}
            dataSaver={dataSaver}
            onToggleDataSaver={isLiveKitActive && !isActualHost ? handleToggleDataSaver : null}
            onStopShare={handleStopShare}
            onSync={emitSync}
            onToggleFullscreen={toggleFullscreen}
            onReaction={handleReaction}
            describedMode={isLiveKitActive ? (isActualHost ? 'host' : describedAvailable ? 'viewer' : null) : null}
            describedOn={isActualHost ? describing : hearDescribed}
            onToggleDescribed={() => {
              if (isActualHost) {
                setDescribedAudio(!describing).catch(() => addToastRef.current?.('Microphone unavailable'));
              } else {
                setDescribedListening(!hearDescribed);
                setHearDescribed(!hearDescribed);
              }
            }}
            audioOnly={audioOnly}
            onToggleAudioOnly={handleToggleAudioOnly}
            currentQuality={currentQuality}
            onQualityChange={handleQualityChange}
            isRecording={isActualHost ? isRecording : false}
            recordingTime={recordingTime}
            onToggleRecording={isActualHost ? handleToggleRecording : null}
          />

          {/* Persistent Exit button — always visible in fullscreen, the rest only on hover */}
          {isFullscreen && (
            <button
              type="button"
              className="fullscreen-exit-btn"
              onClick={toggleFullscreen}
              title="Exit fullscreen (F)"
              aria-label="Exit Fullscreen (F)"
            >
              <CornersIn size={18} />
              <span className="fullscreen-exit-label">Exit</span>
            </button>
          )}
        </div>

        {/* Sidebar: hidden in fullscreen */}
        {!isFullscreen && (
          <ChatSidebar
            open={sidebarOpen}
            participants={participants}
            mySocketId={mySocketId}
            messages={chatMessages}
            onSendMessage={sendChatMessage}
            onDeleteMessage={deleteChatMessage}
            onEditMessage={editChatMessage}
            onTyping={emitTyping}
            typingUsers={typingUsers}
            isActualHost={isActualHost}
            encrypted={!!roomKey}
            onClose={() => setSidebarOpen(false)}
            onKick={handleKick}
            onTransferHost={handleTransferHost}
          />
        )}
      </div>

      {/* Share / QR Code Modal */}
      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        roomId={roomId}
        roomKey={roomKey}
      />

      {/* Fullscreen shortcut hint */}
      {showFullscreenHint && isFullscreen && (
        <div className="fullscreen-hint" role="status" aria-live="polite">
          Press <kbd>Esc</kbd> to exit fullscreen
        </div>
      )}

      {/* Reconnection Overlay */}
      {reconnecting && (
        <div className="reconnection-overlay" role="alert" aria-live="assertive">
          <div className="reconnection-card">
            <span className="loader" />
            <p>Connection lost. Reconnecting{reconnectAttempt > 1 ? ` (try ${reconnectAttempt})` : ''}…</p>
          </div>
        </div>
      )}

      {/* The room ended, or we were removed */}
      {closedMessage && (
        <div className="host-disconnected-overlay" role="alert" aria-live="assertive">
          <div className="host-disconnected-card">
            <h3>{closedMessage}</h3>
            <a className="btn btn-primary" href="/">Back to home</a>
          </div>
        </div>
      )}

      {/* Toast notifications */}
      <ToastContainer toasts={toasts} />
    </div>
  );
}


