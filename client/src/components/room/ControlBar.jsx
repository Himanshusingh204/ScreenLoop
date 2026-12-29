// ControlBar.jsx — one row of primary controls; everything occasional lives in the More menu
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  CameraRotate,
  DotsThree,
  Leaf,
  VideoCameraSlash,
  SpeakerSimpleHigh,
  SpeakerSimpleLow,
  SpeakerSimpleX,
  Lightning,
  MonitorPlay,
  Square,
  PencilSimple,
  LockSimple,
  BarChart,
  CornersOut,
  CornersIn,
  PictureInPicture,
  Microphone,
  Smiley,
  VideoCamera,
  Record,
  Play,
  Pause,
} from '../icons';
import { QUALITY_PRESETS } from '../../hooks/useWebRTC';
import { applyVolume, fireReactionPop } from '../../utils';
import { isShortcut } from '../../utils/shortcuts';

const REACTIONS = ['😂', '😲', '💖', '🍿', '🔥'];

/** Button with a panel above it. Closes on Escape or a click elsewhere. */
function Popup({ icon, label, className = '', children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const btnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // Escape closes this panel only, not the sidebar or fullscreen handling behind it
      setOpen(false);
      btnRef.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="ctrl-popup" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        className={`ctrl-btn ${open ? 'active' : ''}`}
        onClick={() => setOpen((o) => !o)}
        title={label}
        aria-label={label}
        aria-expanded={open}
      >
        {icon}
      </button>
      {open && <div className={`ctrl-popup-panel ${className}`} role="group" aria-label={label}>{children}</div>}
    </div>
  );
}

function MenuItem({ icon, active, children, ...props }) {
  return (
    <button type="button" className={`ctrl-menu-item ${active ? 'active' : ''}`} aria-pressed={active} {...props}>
      {icon}
      <span>{children}</span>
      <span className="ctrl-menu-state" aria-hidden="true">{active ? 'On' : ''}</span>
    </button>
  );
}

const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function ControlBar({
  isActualHost,
  isSharing,
  stream,
  hostOnlyControls,
  videoRef,
  isFullscreen,
  controlsVisible,
  statsVisible,
  onToggleStats,
  drawModeActive,
  onToggleDrawMode,
  onShareScreen, // null on phones: they have no screen capture
  onShareCamera,
  onFlipCamera, // null unless a camera is live
  dataSaver,
  onToggleDataSaver, // null when there is no smaller stream to pick
  onStopShare,
  onSync,
  onToggleFullscreen,
  onReaction,
  isRecording,
  recordingTime,
  onToggleRecording, // null for viewers
  audioOnly,
  onToggleAudioOnly,
  describedMode = null, // 'host' | 'viewer' | null
  describedOn = false,
  onToggleDescribed,
  currentQuality = '1080p',
  onQualityChange,
}) {
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [boost, setBoost] = useState(1); // 1 = 100%, 1.5 = 150%, 2 = 200%
  const [isPiP, setIsPiP] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // The host's own preview always stays silent: the film is already playing on their machine
  useEffect(() => {
    const video = videoRef?.current;
    if (video) applyVolume(video, { volume, boost, silent: isActualHost || muted || isPaused });
  }, [volume, muted, boost, isPaused, isActualHost, stream, videoRef]);

  useEffect(() => {
    const video = videoRef?.current;
    if (!video) return undefined;
    const onPlayState = () => setIsPaused(video.paused && !!video.srcObject);
    const onPiPChange = () => setIsPiP(document.pictureInPictureElement === video);
    const events = [['play', onPlayState], ['pause', onPlayState], ['enterpictureinpicture', onPiPChange], ['leavepictureinpicture', onPiPChange]];
    events.forEach(([e, f]) => video.addEventListener(e, f));
    return () => events.forEach(([e, f]) => video.removeEventListener(e, f));
  }, [videoRef]);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);
  const cycleBoost = () => setBoost((b) => (b === 1 ? 1.5 : b === 1.5 ? 2 : 1));

  const togglePiP = async () => {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await videoRef.current.requestPictureInPicture();
    } catch (err) {
      console.warn('[pip]', err);
    }
  };

  // Pause or resume here, and tell everyone else to do the same
  const togglePlayback = () => {
    const video = videoRef?.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
      onSync('sync:play', {});
    } else {
      video.pause();
      onSync('sync:pause', {});
    }
  };

  // Keyboard shortcut: M = mute
  useEffect(() => {
    const onKey = (e) => {
      if (isShortcut(e, 'KeyM')) toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleMute]);

  const playbackLocked = hostOnlyControls && !isActualHost;
  const playLabel = isPaused ? 'Resume for everyone' : 'Pause for everyone';
  const barClass = [
    'controlbar',
    isFullscreen ? 'controlbar-overlay' : '',
    isFullscreen && !controlsVisible ? 'controlbar-hidden' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={barClass} role="toolbar" aria-label="Playback and Stream Controls">
      <div className="controlbar-left">
        {!isActualHost && (
          <>
            <button
              id="mute-btn"
              type="button"
              className={`ctrl-btn ${muted ? 'active' : ''}`}
              onClick={toggleMute}
              title={`${muted ? 'Unmute' : 'Mute'} (M)`}
              aria-label={muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
              aria-pressed={muted}
            >
              {muted ? <SpeakerSimpleX size={18} /> : volume > 0.5 ? <SpeakerSimpleHigh size={18} /> : <SpeakerSimpleLow size={18} />}
            </button>
            <input
              id="volume-slider"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setVolume(v);
                setMuted(v === 0);
              }}
              className="volume-slider"
              title="Volume (only for you)"
              aria-label="Volume (only for you)"
              aria-valuetext={muted ? 'Muted' : `${Math.round(volume * 100)}% volume`}
            />
          </>
        )}
      </div>

      <div className="controlbar-center">
        {isActualHost && !isSharing && (onShareScreen ? (
          <button id="share-screen-btn" type="button" className="btn btn-primary" onClick={() => onShareScreen(currentQuality)}>
            <MonitorPlay size={20} /> <span>Share screen</span>
          </button>
        ) : (
          <button id="share-camera-btn" type="button" className="btn btn-primary" onClick={() => onShareCamera(currentQuality)}>
            <VideoCamera size={20} /> <span>Stream camera</span>
          </button>
        ))}
        {isActualHost && isSharing && (
          <>
            <button id="stop-share-btn" type="button" className="btn btn-danger" onClick={onStopShare} aria-label="Stop sharing" title="Stop sharing">
              <Square size={16} weight="fill" /> <span className="ctrl-label">Stop sharing</span>
            </button>
            {onFlipCamera && (
              <button type="button" className="ctrl-btn" onClick={onFlipCamera} title="Switch camera" aria-label="Switch between front and back camera">
                <CameraRotate size={20} />
              </button>
            )}
            <button
              type="button"
              className={`ctrl-btn ${drawModeActive ? 'active' : ''}`}
              onClick={onToggleDrawMode}
              title={drawModeActive ? 'Stop drawing' : 'Draw on the screen'}
              aria-label={drawModeActive ? 'Stop drawing' : 'Draw on the screen'}
              aria-pressed={drawModeActive}
            >
              <PencilSimple size={18} />
            </button>
          </>
        )}
        {stream && (
          <button
            id="playback-btn"
            type="button"
            className="ctrl-btn"
            onClick={togglePlayback}
            disabled={playbackLocked}
            title={playbackLocked ? 'Only the host can control playback' : playLabel}
            aria-label={playLabel}
          >
            {isPaused ? <Play size={18} /> : <Pause size={18} />}
          </button>
        )}
        {isRecording && (
          <button type="button" className="recording-indicator" onClick={onToggleRecording} title="Stop recording" aria-label="Stop recording">
            <span className="recording-dot" />
            <span>{clock(recordingTime)}</span>
            <Square size={12} />
          </button>
        )}
      </div>

      <div className="controlbar-right">
        <Popup icon={<Smiley size={20} />} label="Send a reaction" className="reactions">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="ctrl-btn reaction-btn"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                fireReactionPop((rect.left + rect.width / 2) / window.innerWidth, rect.top / window.innerHeight);
                onReaction(emoji);
              }}
              aria-label={`Send ${emoji} reaction`}
            >
              {emoji}
            </button>
          ))}
        </Popup>

        <Popup icon={<DotsThree size={22} weight="bold" />} label="More controls" className="menu">
          {isActualHost && (
            <label className="ctrl-menu-item" htmlFor="quality-select">
              <MonitorPlay size={18} />
              <span>Quality</span>
              <select
                id="quality-select"
                className="quality-select"
                value={currentQuality}
                onChange={(e) => onQualityChange(e.target.value)}
                disabled={isSharing}
                title={isSharing ? 'Stop sharing to change quality' : 'Capture quality'}
              >
                {Object.entries(QUALITY_PRESETS).map(([key, preset]) => (
                  <option key={key} value={key}>{preset.label}</option>
                ))}
              </select>
            </label>
          )}
          {isActualHost && (
            <MenuItem icon={<LockSimple size={18} />} active={!!hostOnlyControls} onClick={() => onSync('room:host-only-toggle', { enabled: !hostOnlyControls })}>
              Only host can pause
            </MenuItem>
          )}
          {isActualHost && !isSharing && onShareScreen && (
            <button type="button" className="ctrl-menu-item" onClick={() => onShareCamera(currentQuality)}>
              <VideoCamera size={18} /> <span>Stream my camera instead</span>
            </button>
          )}
          {onToggleDataSaver && (
            <MenuItem icon={<Leaf size={18} />} active={dataSaver} onClick={onToggleDataSaver}>
              Data saver
            </MenuItem>
          )}
          {!isActualHost && (
            <button type="button" className="ctrl-menu-item" onClick={cycleBoost} aria-label={`Volume boost: ${boost * 100}%`}>
              <Lightning size={18} weight={boost > 1 ? 'fill' : 'regular'} />
              <span>Volume boost</span>
              <span className="ctrl-menu-state">{boost * 100}%</span>
            </button>
          )}
          {stream && (
            <MenuItem icon={audioOnly ? <VideoCameraSlash size={18} /> : <VideoCamera size={18} />} active={audioOnly} onClick={onToggleAudioOnly}>
              Audio only
            </MenuItem>
          )}
          {describedMode && (
            <MenuItem icon={<Microphone size={18} />} active={describedOn} onClick={onToggleDescribed}>
              {describedMode === 'host' ? 'Narrate (described audio)' : 'Hear described audio'}
            </MenuItem>
          )}
          {onToggleRecording && stream && (
            <MenuItem icon={<Record size={18} />} active={isRecording} onClick={onToggleRecording}>
              Record to this device
            </MenuItem>
          )}
          <MenuItem icon={<BarChart size={18} />} active={statsVisible} onClick={onToggleStats}>
            Stream details
          </MenuItem>
          {stream && document.pictureInPictureEnabled && (
            <MenuItem id="pip-btn" icon={<PictureInPicture size={18} />} active={isPiP} onClick={togglePiP}>
              Picture in picture
            </MenuItem>
          )}
        </Popup>

        <button
          id="fullscreen-btn"
          type="button"
          className={`ctrl-btn ${isFullscreen ? 'active' : ''}`}
          onClick={onToggleFullscreen}
          title={`${isFullscreen ? 'Exit fullscreen' : 'Fullscreen'} (F)`}
          aria-label={isFullscreen ? 'Exit Fullscreen (F)' : 'Enter Fullscreen (F)'}
          aria-pressed={isFullscreen}
        >
          {isFullscreen ? <CornersIn size={18} /> : <CornersOut size={18} />}
        </button>
      </div>
    </div>
  );
}
