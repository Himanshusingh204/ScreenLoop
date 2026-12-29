import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import LogoBrand from '../ui/LogoBrand';
import { Microphone, MicrophoneSlash, VideoCamera, VideoCameraSlash } from '../icons';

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
      <Link to="/meet" className="logo join-brand" aria-label="Back to Screenloop video calls"><LogoBrand /></Link>
      <div className="meet-lobby-card">
        {/* Video Preview Box */}
        <div className="meet-lobby-video">
          <video ref={videoRef} autoPlay playsInline muted style={{ visibility: localStream && cameraOn ? 'visible' : 'hidden' }} />
          {!(localStream && cameraOn) && (
            <div className="meet-tile-avatar-fallback">
              <span>{name ? name.charAt(0).toUpperCase() : '?'}</span>
              <span>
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
              {cameraOn ? <VideoCamera size={22} /> : <VideoCameraSlash size={22} />}
            </button>
          </div>
        </div>

        {/* Join Configuration Form */}
        <div className="meet-lobby-form">
          <h1>Ready to join?</h1>
          <p className="form-note">Call {meetId}</p>

            <input
              className="input"
              type="text"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              aria-label="Your display name"
              autoFocus
            />

            {/* Device Selectors */}
            {devices.cameras?.length > 1 && (
              <select
                className="input"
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
                className="input"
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
              <p role="status" className="form-note">Waking the server. After a quiet spell this can take up to a minute.</p>
            )}
            {permissionError && (
              <p className="form-note" role="status">{permissionError}</p>
            )}

            <div className="meet-lobby-actions">
              {!localStream && canShare && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleStartPreview(selectedCamera, selectedMic)}
                  disabled={busy}
                >
                  Test camera and mic
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleJoin}
                disabled={!name.trim() || busy}
              >
                {busy ? 'Starting…' : 'Join now'}
              </button>
            </div>
        </div>
      </div>
    </div>
  );
}
