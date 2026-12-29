// capture.js — what this device can broadcast. Mobile browsers have no screen capture, but every phone has a camera.
import { CINEMA_AUDIO_PRESET } from './audioPresets';

export const canShareScreen = () => !!navigator.mediaDevices?.getDisplayMedia;
export const canUseCamera = () => !!navigator.mediaDevices?.getUserMedia;

/** Camera and microphone; a refused or missing microphone does not stop the picture. */
export async function captureCamera({ width, height, frameRate }, facingMode = 'environment', withAudio = true) {
  const video = { facingMode, width: { ideal: width.ideal }, height: { ideal: height.ideal }, frameRate: { ideal: frameRate.ideal } };
  const md = navigator.mediaDevices;
  if (!withAudio) return md.getUserMedia({ video });
  try {
    return await md.getUserMedia({ video, audio: CINEMA_AUDIO_PRESET });
  } catch (err) {
    if (err.name === 'NotAllowedError' || err.name === 'NotFoundError') return md.getUserMedia({ video });
    throw err;
  }
}
