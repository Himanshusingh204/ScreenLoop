// audioBooster.js — volume above 100% with a compressor for quiet dialogue.
// Chrome delivers silence from createMediaElementSource() when the element plays a live MediaStream, so the boost
// path reads the stream itself and mutes the element. At 100% the element plays directly, with no audio graph.
let ctx = null;
let graphStream = null;
let source = null;
let gain = null;

function teardown() {
  source?.disconnect();
  gain?.disconnect();
  source = gain = graphStream = null;
}

function buildGraph(stream) {
  if (graphStream === stream) return;
  teardown();
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  source = ctx.createMediaStreamSource(stream);
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -24;
  compressor.knee.value = 30;
  compressor.ratio.value = 12;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.25;
  gain = ctx.createGain();
  source.connect(compressor).connect(gain).connect(ctx.destination);
  graphStream = stream;
}

/**
 * Apply the viewer's volume settings to a <video> element.
 * @param {HTMLVideoElement} video
 * @param {{volume:number, boost:number, silent:boolean}} s  silent = muted or paused
 */
export function applyVolume(video, { volume, boost, silent }) {
  video.volume = volume;
  const stream = video.srcObject;
  if (boost > 1 && stream?.getAudioTracks?.().length) {
    try {
      buildGraph(stream);
      ctx.resume?.();
      gain.gain.value = silent ? 0 : volume * boost;
      video.muted = true;
      return;
    } catch (err) {
      console.warn('[audio-booster] boost unavailable, playing at 100%:', err);
    }
  }
  teardown();
  video.muted = silent;
}
