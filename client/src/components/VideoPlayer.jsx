// VideoPlayer.jsx — Cinema stage video display area with ambient back-glow & autoplay recovery
import React, { useEffect, useRef, useState, memo, useCallback } from 'react';
import { SpeakerSimpleHigh, MonitorPlay, PictureInPicture } from './icons';
import { useVideoBox } from '../hooks/useVideoBox';
import { isShortcut } from '../utils/shortcuts';

/**
 * @param {object} props
 * @param {MediaStream|null} props.stream — the WebRTC stream to display
 * @param {boolean} props.isHost
 * @param {boolean} props.audioOnly
 * @param {React.ReactNode} props.children — overlays drawn over the picture
 * @param {React.RefObject} props.videoRef — forwarded ref so parent can control the video el
 */
export const VideoPlayer = memo(function VideoPlayer({ stream, isHost, audioOnly, videoRef, children }) {
  const internalRef = useRef(null);
  const ref = videoRef || internalRef;
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isPip, setIsPip] = useState(false);
  const box = useVideoBox(ref, stream);

  useEffect(() => {
    const videoEl = ref.current;
    if (!videoEl) return;

    const onEnterPip = () => setIsPip(true);
    const onLeavePip = () => setIsPip(false);

    videoEl.addEventListener('enterpictureinpicture', onEnterPip);
    videoEl.addEventListener('leavepictureinpicture', onLeavePip);

    return () => {
      videoEl.removeEventListener('enterpictureinpicture', onEnterPip);
      videoEl.removeEventListener('leavepictureinpicture', onLeavePip);
    };
  }, [ref]);

  const togglePip = useCallback(async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (ref.current && document.pictureInPictureEnabled) {
        await ref.current.requestPictureInPicture();
      }
    } catch (err) {
      console.warn('[video-player] PiP toggle failed:', err);
    }
  }, [ref]);

  // Keyboard shortcut: P = Picture in Picture
  useEffect(() => {
    const onKey = (e) => {
      if (isShortcut(e, 'KeyP')) togglePip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePip]);

  useEffect(() => {
    setAutoplayBlocked(false);
    if (ref.current && !stream) ref.current.srcObject = null;
    if (ref.current && stream) {
      ref.current.srcObject = stream;
      
      // Attempt play and handle autoplay restrictions gracefully
      ref.current.play().catch((err) => {
        // Anything else is a play() interrupted by a newer stream
        if (!isHost && err.name === 'NotAllowedError') {
          setAutoplayBlocked(true);
        }
      });
    }
  }, [stream, ref, isHost]);

  const handleUnblockAutoplay = () => {
    if (ref.current) {
      ref.current.play().then(() => {
        setAutoplayBlocked(false);
      }).catch(console.error);
    }
  };

  const showVideo = !!stream;

  return (
    <div className="video-wrapper">
      {/* Ambient background stage glow */}
      {showVideo && <div className="ambient-stage-glow" />}

      {/* The actual video element — always in DOM so ref stays stable */}
      <video
        ref={ref}
        id="main-video"
        className="video-el"
        autoPlay
        playsInline
        width="1280"
        height="720"
        style={{ display: showVideo ? 'block' : 'none' }}
      />

      {showVideo && audioOnly && <div className="audio-only-cover"><SpeakerSimpleHigh size={32} /> Audio only</div>}

      {/* Drawings and pointer, aligned with the picture itself rather than the player */}
      {showVideo && box && <div className="stage-overlay" style={box}>{children}</div>}

      {/* Autoplay Unlock Banner for Viewers */}
      {autoplayBlocked && (
        <div className="autoplay-banner animate-slide-down" onClick={handleUnblockAutoplay}>
          <SpeakerSimpleHigh size={16} /> <span>Your browser paused the film</span>
          <button type="button" className="btn btn-primary btn-sm">Tap to watch</button>
        </div>
      )}

      {/* Picture-in-Picture Quick Toggle */}
      {showVideo && document.pictureInPictureEnabled && (
        <button
          type="button"
          className="pip-toggle-btn"
          onClick={togglePip}
          title={isPip ? 'Exit Picture-in-Picture' : 'Picture-in-Picture Mode (P)'}
          aria-label="Picture-in-Picture"
          style={{
            position: 'absolute',
            top: '14px',
            right: '14px',
            zIndex: 15,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            color: isPip ? 'var(--color-primary, #6366f1)' : '#fff',
            borderRadius: '8px',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          <PictureInPicture size={18} weight={isPip ? 'fill' : 'regular'} />
        </button>
      )}

      {/* Placeholder when no stream */}
      {!showVideo && (
        <div className="video-placeholder">
          <div className="placeholder-animation-ring">
            <MonitorPlay size={32} style={{ opacity: 0.3 }} />
          </div>
          {isHost ? (
            <>
              <span className="video-placeholder-text">Ready when you are</span>
              <span className="video-placeholder-sub">
                Press <strong style={{ color: 'var(--text-primary)' }}>Share Screen</strong> and pick a tab, window or screen. Tick “Share audio” so friends hear it too.
              </span>
            </>
          ) : (
            <>
              <span className="video-placeholder-text">Waiting for the host</span>
              <span className="video-placeholder-sub">
                Grab some popcorn! The film appears here as soon as the host shares it.
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
});
