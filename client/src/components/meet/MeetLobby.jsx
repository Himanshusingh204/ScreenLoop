import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Microphone, MicrophoneSlash, VideoCamera } from '../icons';

export default function MeetLobby({
  meetId,
  name: initialName,
  devices,
  localStream,
  micOn,
  cameraOn,
  selectedCamera,
  selectedMic,
  onSelectCamera,
  onSelectMic,
  onToggleMic,
  onToggleCamera,
  onStartStream,
  onJoin,
  connected,
  joinError,
}) {
  const videoRef = useRef(null);
  const [name, setName] = useState(initialName || '');
  const [permissionError, setPermissionError] = useState('');
  const [busy, setBusy] = useState(false);
  const canShare = !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = localStream;
  }, [localStream]);

  const handleStartPreview = async (camera, mic) => {
    setPermissionError('');
    setBusy(true);
    const real = await onStartStream(camera || undefined, mic || undefined);
    setBusy(false);
    if (!real.camera || !real.mic) {
      const missing = [!real.camera && 'camera', !real.mic && 'microphone'].filter(Boolean).join(' or ');
      setPermissionError(`No access to your ${missing}. You can still join, watch and listen.`);
    }
  };

  // Changing a device updates a running preview at once
  const pick = (setter, camera, mic) => {
    setter(setter === onSelectCamera ? camera : mic);
    if (localStream) handleStartPreview(camera, mic);
  };

  const handleJoin = async () => {
    if (!name.trim()) return;
    setBusy(true);
    await onJoin(name.trim());
    setBusy(false);
  };

  return (
    <div className="meet-lobby">
      <Link to="/meet" className="join-brand" aria-label="Back to Screenloop Meet">
        Screenloop <span className="join-brand-sub">Meet</span>
      </Link>
      <div className="meet-lobby-card">
        {/* Video Preview Box */}
        <div className="meet-lobby-video">
          <video ref={videoRef} autoPlay playsInline muted style={{ visibility: localStream && cameraOn ? 'visible' : 'hidden' }} />
          {!(localStream && cameraOn) && (
            <div className="meet-tile-avatar-fallback">
              <span>{name ? name.charAt(0).toUpperCase() : '?'}</span>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {localStream ? 'Camera off' : 'Preview off'}
              </span>
            </div>
          )}
          <div className="meet-lobby-controls">
            <button
              className={`meet-ctrl-btn ${!micOn ? 'muted' : ''}`}
              onClick={onToggleMic}
              aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
              title={micOn ? 'Mute Mic' : 'Unmute Mic'}
            >
              {micOn ? <Microphone size={22} /> : <MicrophoneSlash size={22} />}
            </button>
            <button
              className={`meet-ctrl-btn ${!cameraOn ? 'muted' : ''}`}
              onClick={onToggleCamera}
              aria-label={cameraOn ? 'Turn off camera' : 'Turn on camera'}
              title={cameraOn ? 'Turn Off Camera' : 'Turn On Camera'}
            >
              <VideoCamera size={22} weight={cameraOn ? 'regular' : 'fill'} />
            </button>
          </div>
        </div>

        {/* Join Configuration Form */}
        <div className="meet-lobby-form">
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
            Join Meeting
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
            Room ID: <strong style={{ color: 'var(--meet-accent, #60a5fa)' }}>{meetId}</strong>
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <input
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              aria-label="Your display name"
              autoFocus
            />

            {/* Device Selectors */}
            {devices.cameras?.length > 1 && (
              <select
                value={selectedCamera}
                onChange={(e) => pick(onSelectCamera, e.target.value, selectedMic)}
                aria-label="Select Camera"
              >
                <option value="">Default Camera</option>
                {devices.cameras.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${d.deviceId.slice(0, 4)}`}
                  </option>
                ))}
              </select>
            )}

            {devices.mics?.length > 1 && (
              <select
                value={selectedMic}
                onChange={(e) => pick(onSelectMic, selectedCamera, e.target.value)}
                aria-label="Select Microphone"
              >
                <option value="">Default Microphone</option>
                {devices.mics.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Mic ${d.deviceId.slice(0, 4)}`}
                  </option>
                ))}
              </select>
            )}

            {joinError && <p className="meet-inline-error" role="alert">{joinError}</p>}
            {!connected && (
              <p role="status" style={{ fontSize: '0.8rem', margin: 0 }}>Connecting to the server… after a quiet spell this can take up to a minute.</p>
            )}
            {permissionError && (
              <p style={{ color: 'var(--warning, #f59e0b)', fontSize: '0.8rem', margin: 0 }}>
                {permissionError}
              </p>
            )}

            <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
              {!localStream && canShare && (
                <button
                  type="button"
                  className="btn btn-secondary btn-md"
                  onClick={() => handleStartPreview(selectedCamera, selectedMic)}
                  disabled={busy}
                  style={{ flex: 1 }}
                >
                  Test Camera &amp; Mic
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-md"
                onClick={handleJoin}
                disabled={!name.trim() || busy}
                style={{ flex: 1 }}
              >
                {busy ? 'Starting…' : 'Join Now'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
