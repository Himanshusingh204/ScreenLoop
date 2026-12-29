import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMediaDevices } from '../hooks/useMediaDevices';
import { useMeetRTC } from '../hooks/useMeetRTC';
import { useMeetLiveKit } from '../hooks/useMeetLiveKit';
import { pendingOffers, pendingRequests } from '../utils/meshFallback';
import { setTurnServers } from '../utils';
import { SERVER_URL } from '../utils/serverUrl';
import { canShareScreen } from '../utils/capture';
import { useAppHeight } from '../hooks/useAppHeight';
import { useActiveSpeaker } from '../hooks/useActiveSpeaker';
import { useSignalingSocket } from '../hooks/useSignalingSocket';
import { useWakeLock } from '../hooks/useWakeLock';
import MeetLobby from '../components/meet/MeetLobby';
import MeetGrid from '../components/meet/MeetGrid';
import MeetControlBar from '../components/meet/MeetControlBar';
import MeetChatDrawer from '../components/meet/MeetChatDrawer';
import MeetPeopleDrawer from '../components/meet/MeetPeopleDrawer';
import MeetReactions from '../components/meet/MeetReactions';
import { ReactionOverlay } from '../components/room/ReactionOverlay';
import MeetDeviceModal from '../components/meet/MeetDeviceModal';

const SFU_ENABLED = import.meta.env.VITE_MEET_SFU === 'true';

export default function MeetRoom() {
  const { meetId } = useParams();
  const navigate = useNavigate();
  const [inLobby, setInLobby] = useState(true);
  const [sessionId, setSessionId] = useState(null); // socket id the server has accepted into the meeting
  const [name, setName] = useState(() => localStorage.getItem('sl-name') || '');
  const [participants, setParticipants] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [showReactions, setShowReactions] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [notice, setNotice] = useState('');
  const [unread, setUnread] = useState(0);
  const [shareTrack, setShareTrack] = useState(null);
  useWakeLock(!inLobby);
  useAppHeight();

  // Shared signaling connection (Phase 2: useSignalingSocket — socket persists
  // across lobby → call transition so the local stream isn't torn down).
  const { socket, socketRef, connected } = useSignalingSocket(SERVER_URL, { room: meetId });

  const {
    localStream, devices, micOn, cameraOn,
    selectedCamera, setSelectedCamera,
    selectedMic, setSelectedMic,
    startStream, switchDevice, toggleMic, toggleCamera, stopStream,
  } = useMediaDevices();

  // What we send: the shared screen takes the camera's place, so people who join mid-share get it too
  const outStream = useMemo(
    () => (localStream && shareTrack ? new MediaStream([shareTrack, ...localStream.getAudioTracks()]) : localStream),
    [localStream, shareTrack]
  );

  // SFU mode (VITE_MEET_SFU=true): one upload per user via LiveKit; falls back to the P2P mesh if it can't connect.
  const sfu = useMeetLiveKit({ meetId, socket, sessionId, localStream: outStream, enabled: SFU_ENABLED && !inLobby });
  const mesh = useMeetRTC(socketRef, outStream);
  const sfuActive = SFU_ENABLED && !sfu.failed;
  const noop = () => {};
  // Union: SFU tiles while connected, mesh tiles for peers reached through the fallback. Their key sets never overlap.
  const remoteStreams = useMemo(
    () => ({ ...mesh.remoteStreams, ...(sfuActive ? sfu.remoteStreams : {}) }),
    [mesh.remoteStreams, sfu.remoteStreams, sfuActive]
  );
  // In SFU mode the fallback effect below owns offers. Signals are ALWAYS accepted: a peer that already fell back may
  // offer to us before we noticed our own SFU failure, and dropping that offer would leave the pair disconnected.
  const sendOffer = SFU_ENABLED ? noop : mesh.sendOffer;
  const offeredRef = useRef(new Set()); // peers we offered to, or asked for an offer
  const handleSignal = (payload) => {
    if (!payload.signalData?.needOffer) return mesh.handleSignal(payload);
    if (offeredRef.current.has(payload.from)) return undefined;
    offeredRef.current.add(payload.from);
    return mesh.sendOffer(payload.from);
  };
  // Both: while we are on the SFU, someone who cannot reach it is connected to us over the mesh
  const replaceTrack = (track, kind) => {
    if (sfuActive) sfu.replaceTrack(track, kind);
    mesh.replaceTrack(track, kind);
  };
  const removePeer = (id) => {
    offeredRef.current.delete(id);
    mesh.removePeer(id);
  };
  const cleanupRTC = mesh.cleanup;

  const { activeSpeaker } = useActiveSpeaker(remoteStreams);

  // Stable callback refs so the socket effect doesn't reconnect on every render.
  const sendOfferRef = useRef(sendOffer);
  const handleSignalRef = useRef(handleSignal);
  const removePeerRef = useRef(removePeer);
  const cleanupRef = useRef(cleanupRTC);
  const stopStreamRef = useRef(stopStream);
  sendOfferRef.current = sendOffer;
  handleSignalRef.current = handleSignal;
  removePeerRef.current = removePeer;
  cleanupRef.current = cleanupRTC;
  stopStreamRef.current = stopStream;
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  // Our live state, replayed when we re-join after a dropped connection
  const myStateRef = useRef({});
  myStateRef.current = { micOn, cameraOn, handRaised, isSharing: !!shareTrack };

  // Socket subscriptions (join/rejoin, signaling relay, presence).
  // Listeners re-subscribe when join params change; the underlying socket
  // is owned by useSignalingSocket and survives lobby → call transitions.
  useEffect(() => {
    const s = socket;
    if (!s) return undefined;

    const handleConnect = () => {
      if (!inLobby && name) {
        s.emit('meet:join', { meetId, name, ...myStateRef.current });
      }
    };

    s.on('connect', handleConnect);

    const handleJoined = ({ participants: p, iceServers }) => {
      setTurnServers(iceServers);
      setSessionId(s.id);
      // Exclude self from remote participants so local tile isn't duplicated
      const remoteOnly = (p || []).filter((participant) => participant.socketId !== s.id);
      setParticipants(remoteOnly);
      cleanupRef.current(); // after a reconnect everyone knows us by a new id: old connections are dead
      offeredRef.current.clear();
      s.emit('meet:state-change', myStateRef.current);
      // Initiate offers to all existing remote participants
      remoteOnly.forEach((participant) => {
        sendOfferRef.current(participant.socketId);
      });
    };
    s.on('meet:joined', handleJoined);

    const handleUserJoined = ({ socketId, name: userName, gender: userGender, micOn: m, cameraOn: c }) => {
      if (socketId === s.id) return;
      setParticipants((prev) => {
        if (prev.some((p) => p.socketId === socketId)) return prev;
        return [...prev, { socketId, name: userName, gender: userGender, micOn: m, cameraOn: c }];
      });
    };
    s.on('meet:user-joined', handleUserJoined);

    const handleSignal = (payload) => handleSignalRef.current(payload);
    s.on('meet:signal', handleSignal);

    const handleStateChange = ({ socketId, micOn: m, cameraOn: c, isSharing, handRaised: h }) => {
      setParticipants((prev) => prev.map((p) =>
        p.socketId === socketId ? { ...p, micOn: m, cameraOn: c, isSharing, handRaised: h } : p
      ));
    };
    s.on('meet:state-change', handleStateChange);

    const handleError = ({ message }) => {
      setJoinError(message);
      setInLobby(true);
    };
    s.on('room:error', handleError);

    const handleChat = (msg) => {
      setChatMessages((prev) => [...prev, msg]);
      if (!chatOpenRef.current) setUnread((n) => n + 1);
    };
    s.on('meet:chat', handleChat);

    const handleUserLeft = ({ socketId }) => {
      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
      removePeerRef.current(socketId);
    };
    s.on('meet:user-left', handleUserLeft);

    const handleClosed = () => {
      navigate('/meet');
    };
    s.on('meet:closed', handleClosed);

    return () => {
      s.off('connect', handleConnect);
      s.off('meet:joined', handleJoined);
      s.off('meet:user-joined', handleUserJoined);
      s.off('meet:signal', handleSignal);
      s.off('meet:state-change', handleStateChange);
      s.off('room:error', handleError);
      s.off('meet:chat', handleChat);
      s.off('meet:user-left', handleUserLeft);
      s.off('meet:closed', handleClosed);
    };
  }, [socket, meetId, inLobby, name, navigate]);

  // SFU unreachable: reach every peer over the mesh. The lower socket id offers (no glare), including peers who arrive
  // later. The others are asked to offer, since they may be on the SFU and not know that we are not.
  useEffect(() => {
    if (!SFU_ENABLED || !sfu.failed || !socket?.id) return;
    const ids = participants.map((p) => p.socketId);
    pendingOffers(socket.id, ids, offeredRef.current).forEach((id) => {
      offeredRef.current.add(id);
      mesh.sendOffer(id);
    });
    pendingRequests(socket.id, ids, offeredRef.current).forEach((id) => {
      offeredRef.current.add(id);
      socket.emit('meet:signal', { to: id, signalData: { needOffer: true } });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sfu.failed, participants, socket?.id]);

  // Teardown media on unmount only (socket is owned by useSignalingSocket).
  useEffect(() => {
    return () => {
      cleanupRef.current();
      stopStreamRef.current();
    };
  }, []);

  useEffect(() => {
    if (chatOpen) setUnread(0);
  }, [chatOpen]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const handleJoin = async (joinName) => {
    setJoinError('');
    setName(joinName);
    try {
      localStorage.setItem('sl-name', joinName);
    } catch {
      /* ignore */
    }
    if (!localStream) await startStream(selectedCamera || undefined, selectedMic || undefined);
    setInLobby(false);
  };

  // Join once the call screen is up and the media state is settled
  useEffect(() => {
    if (!inLobby && socket?.connected) socket.emit('meet:join', { meetId, name, ...myStateRef.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inLobby]);

  const sendState = (patch) => socketRef.current?.emit('meet:state-change', patch);

  const handleToggleHand = () => {
    setHandRaised(!handRaised);
    sendState({ handRaised: !handRaised });
  };

  const handleToggleMic = async () => {
    const { on, track } = await toggleMic();
    if (track) replaceTrack(track, 'audio');
    if (!on && !micOn) setNotice('No access to a microphone. Allow it in your browser’s site settings.');
    sendState({ micOn: on });
  };

  const handleToggleCamera = async () => {
    const { on, track } = await toggleCamera();
    if (track && !shareTrack) replaceTrack(track, 'video');
    if (!on && !cameraOn) setNotice('No access to a camera. Allow it in your browser’s site settings.');
    sendState({ cameraOn: on });
  };

  // Phones: jump between the front and back camera
  const handleFlipCamera = async () => {
    const i = devices.cameras.findIndex((d) => d.deviceId === cameraId);
    await handleSwitchDevice('video', devices.cameras[(i + 1) % devices.cameras.length].deviceId);
  };

  const handleSwitchDevice = async (kind, deviceId) => {
    const track = await switchDevice(kind, deviceId);
    if (!track) {
      setNotice('That device could not be opened. It may be in use by another app.');
      if (kind === 'video' && matchMedia('(pointer: coarse)').matches) sendState({ cameraOn: false }); // the old camera was closed first
      return;
    }
    (kind === 'video' ? setSelectedCamera : setSelectedMic)(deviceId);
    if (kind === 'audio' || !shareTrack) replaceTrack(track, kind);
  };

  // Kept in a ref: the browser's own "Stop sharing" bar fires long after this render
  const stopShareRef = useRef(null);
  stopShareRef.current = () => {
    if (!shareTrack) return;
    shareTrack.onended = null;
    shareTrack.stop();
    setShareTrack(null);
    replaceTrack(localStream?.getVideoTracks()[0] ?? null, 'video');
    sendState({ isSharing: false });
  };

  const handleShareScreen = async () => {
    if (shareTrack) {
      stopShareRef.current();
      return;
    }
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = screen.getVideoTracks()[0];
      track.onended = () => stopShareRef.current();
      setShareTrack(track);
      replaceTrack(track, 'video');
      sendState({ isSharing: true });
    } catch (err) {
      if (err.name !== 'NotAllowedError') setNotice(`Could not share the screen: ${err.message}`);
    }
  };

  const handleSendChat = (text) => {
    if (!connected || sessionId !== socket?.id) return false; // still re-joining: the server would drop it
    socket.emit('meet:chat', { text });
    return true;
  };

  const handleReaction = (emoji) => {
    socketRef.current?.emit('meet:reaction', { emoji });
    setShowReactions(false);
  };

  const handleLeave = () => {
    socketRef.current?.emit('meet:leave');
    shareTrack?.stop();
    stopStream();
    cleanupRTC();
    navigate('/meet');
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice(`Copy this link: ${window.location.href}`);
    }
  };

  const cameraId = localStream?.getVideoTracks()[0]?.getSettings().deviceId;
  const micId = localStream?.getAudioTracks()[0]?.getSettings().deviceId;

  if (inLobby) {
    return (
      <MeetLobby
        meetId={meetId}
        name={name}
        devices={devices}
        localStream={localStream}
        micOn={micOn}
        cameraOn={cameraOn}
        selectedCamera={selectedCamera}
        selectedMic={selectedMic}
        onSelectCamera={setSelectedCamera}
        onSelectMic={setSelectedMic}
        onToggleMic={toggleMic}
        onToggleCamera={toggleCamera}
        onStartStream={startStream}
        onJoin={handleJoin}
        connected={connected}
        joinError={joinError}
      />
    );
  }

  return (
    <div className="meet-room">
      <div className="meet-grid-container">
        <MeetGrid
          self={{ stream: outStream, name, micOn, cameraOn, isSharing: !!shareTrack, handRaised }}
          remoteStreams={remoteStreams}
          participants={participants}
          activeSpeaker={activeSpeaker}
        />
        {participants.length === 0 && (
          <div className="meet-alone" role="status">
            <span>You’re the only one here.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={copyLink}>{copied ? 'Link copied' : 'Copy invite link'}</button>
          </div>
        )}
      </div>
      <ReactionOverlay socket={socket} event="meet:reaction" />
      {(notice || !connected) && <div className="meet-notice" role="alert">{connected ? notice : 'Connection lost. Reconnecting…'}</div>}

      <MeetControlBar
        micOn={micOn}
        cameraOn={cameraOn}
        handRaised={handRaised}
        isSharing={!!shareTrack}
        onToggleMic={handleToggleMic}
        onToggleCamera={handleToggleCamera}
        onFlipCamera={devices.cameras.length > 1 && cameraOn && !shareTrack ? handleFlipCamera : null}
        onToggleHand={handleToggleHand}
        onShareScreen={canShareScreen() ? handleShareScreen : null}
        onToggleReactions={() => setShowReactions(!showReactions)}
        onToggleChat={() => setChatOpen(!chatOpen)}
        onTogglePeople={() => setPeopleOpen(!peopleOpen)}
        onToggleInfo={() => setShowInfo(!showInfo)}
        onCopyLink={copyLink}
        copied={copied}
        onToggleSettings={() => setDeviceModalOpen(!deviceModalOpen)}
        onLeave={handleLeave}
        meetId={meetId}
        unread={unread}
        participantCount={participants.length + 1}
      />

      {showReactions && (
        <MeetReactions onReact={handleReaction} onClose={() => setShowReactions(false)} />
      )}

      {peopleOpen && (
        <MeetPeopleDrawer
          participants={[{ socketId: socketRef.current?.id, name, micOn, cameraOn, handRaised, isSharing: !!shareTrack, isSelf: true }, ...participants]}
          onClose={() => setPeopleOpen(false)}
        />
      )}

      {chatOpen && (
        <MeetChatDrawer
          messages={chatMessages}
          onSend={handleSendChat}
          onClose={() => setChatOpen(false)}
        />
      )}

      {showInfo && (
        <div className="meet-info-overlay" onClick={() => setShowInfo(false)}>
          <div className="meet-info-card" onClick={e => e.stopPropagation()}>
            <h2>Invite people</h2>
            <p>Tap the link to copy it:</p>
            <button type="button" className="meet-link" onClick={copyLink}>
              {copied ? 'Link copied' : `${window.location.host}/meet/${meetId}`}
            </button>
            <p>
              Audio and video are encrypted in transit. Meet chat passes through the server and is not end-to-end encrypted.
            </p>
            <button className="btn btn-secondary" onClick={() => setShowInfo(false)}>
              Close
            </button>
          </div>
        </div>
      )}

      {deviceModalOpen && (
        <MeetDeviceModal
          devices={devices}
          currentCamera={cameraId}
          currentMic={micId}
          onSwitch={handleSwitchDevice}
          error={notice}
          onClose={() => setDeviceModalOpen(false)}
        />
      )}
    </div>
  );
}
