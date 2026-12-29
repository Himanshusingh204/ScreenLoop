// VideoPlayer.jsx — the film. Handles blocked sound, locked phones and the waiting screen.
import React, { useEffect, useState, memo } from 'react';
import { SpeakerSimpleHigh } from '../icons';
import { FilmLeader } from '../ui/FilmLeader';
import { useVideoBox } from '../../hooks/useVideoBox';
import { isShortcut } from '../../utils/shortcuts';
import { canShareScreen } from '../../utils/capture';

async function togglePip(video) {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else if (video && document.pictureInPictureEnabled) await video.requestPictureInPicture();
  } catch (err) {
    console.warn('[video-player] picture in picture:', err);
  }
}

/**
 * @param {object} props
 * @param {MediaStream|null} props.stream
 * @param {boolean} props.isHost
 * @param {boolean} props.audioOnly
 * @param {boolean} props.mirrored — the host's own front camera
 * @param {React.RefObject} props.videoRef
 * @param {React.ReactNode} props.children — overlays drawn over the picture
 */
export const VideoPlayer = memo(function VideoPlayer({ stream, isHost, audioOnly, mirrored = false, videoRef: ref, children }) {
  const [soundBlocked, setSoundBlocked] = useState(false);
  const box = useVideoBox(ref, stream);

  // Keyboard shortcut: P = picture in picture
  useEffect(() => {
    const onKey = (e) => {
      if (isShortcut(e, 'KeyP')) togglePip(ref.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ref]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    setSoundBlocked(false);
    video.srcObject = stream || null;
    if (!stream) return undefined;

    const play = () => video.play().catch((err) => {
      // Phones refuse to start sound without a tap: show the picture now and offer the sound.
      // Any other error is a play() interrupted by a newer stream.
      if (isHost || err.name !== 'NotAllowedError' || video.srcObject !== stream) return;
      video.muted = true;
      setSoundBlocked(true);
      video.play().catch(() => {});
    });
    play();

    // Locking a phone or switching apps pauses the film; carry on when the person is back, unless they paused it
    let pausedAt = 0;
    let resume = false;
    const onPause = () => { pausedAt = Date.now(); };
    const onVisibility = () => {
      if (document.hidden) resume = !video.paused || Date.now() - pausedAt < 500;
      else if (resume && video.paused) play();
    };
    video.addEventListener('pause', onPause);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      video.removeEventListener('pause', onPause);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [stream, ref, isHost]);

  const unblockSound = () => {
    ref.current.muted = false;
    ref.current.play().then(() => setSoundBlocked(false)).catch(console.warn);
  };

  return (
    <div className="video-wrapper">
      {/* Always in the DOM so the ref stays stable */}
      <video
        ref={ref}
        id="main-video"
        className={`video-el ${mirrored ? 'mirrored' : ''}`}
        autoPlay
        playsInline
        width="1280"
        height="720"
        style={{ display: stream ? 'block' : 'none' }}
      />

      {stream && audioOnly && <div className="audio-only-cover"><SpeakerSimpleHigh size={32} /> Audio only</div>}

      {/* Drawings and pointer, aligned with the picture itself rather than the player */}
      {stream && box && <div className="stage-overlay" style={box}>{children}</div>}

      {soundBlocked && (
        <button type="button" className="btn btn-primary btn-lg sound-btn" onClick={unblockSound}>
          <SpeakerSimpleHigh size={22} weight="fill" /> Tap for sound
        </button>
      )}

      {!stream && (
        <div className="video-placeholder">
          <FilmLeader />
          {isHost ? (
            <>
              <span className="video-placeholder-text">Ready when you are</span>
              <span className="video-placeholder-sub">
                {canShareScreen()
                  ? 'Press Share screen and pick a tab, window or screen. Turn on “Share audio” so friends hear it too.'
                  : 'Phones cannot share their screen, but you can stream your camera. To show a film, host from a computer.'}
              </span>
            </>
          ) : (
            <>
              <span className="video-placeholder-text">Waiting for the host</span>
              <span className="video-placeholder-sub">The film starts here as soon as the host shares it.</span>
            </>
          )}
        </div>
      )}
    </div>
  );
});
