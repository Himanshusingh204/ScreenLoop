import { it, expect, vi, beforeAll } from 'vitest';
import { applyVolume } from '../audioBooster';

const node = () => { const n = { connect: vi.fn((x) => x), disconnect: vi.fn() }; return n; };
const param = () => ({ value: 0 });
let gainNode;
beforeAll(() => {
  window.AudioContext = class {
    createMediaStreamSource() { return node(); }
    createDynamicsCompressor() { return { ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }; }
    createGain() { gainNode = { ...node(), gain: param() }; return gainNode; }
    resume() {}
  };
});
const video = (audio = 1) => ({ volume: 1, muted: false, srcObject: { getAudioTracks: () => Array(audio).fill({}) } });

it('plays through the element at 100%', () => {
  const v = video();
  applyVolume(v, { volume: 0.4, boost: 1, silent: false });
  expect([v.volume, v.muted]).toEqual([0.4, false]);
  applyVolume(v, { volume: 0.4, boost: 1, silent: true });
  expect(v.muted).toBe(true);
});

it('boost mutes the element (no double audio), scales by volume, and goes quiet when muted or paused', () => {
  const v = video();
  applyVolume(v, { volume: 0.5, boost: 2, silent: false });
  expect(v.muted).toBe(true);
  expect(gainNode.gain.value).toBe(1);
  applyVolume(v, { volume: 0.5, boost: 2, silent: true });
  expect(gainNode.gain.value).toBe(0);
  applyVolume(v, { volume: 0.5, boost: 1, silent: false });
  expect(v.muted).toBe(false);
});

it('a stream without audio never gets stuck muted', () => {
  const v = video(0);
  applyVolume(v, { volume: 1, boost: 2, silent: false });
  expect(v.muted).toBe(false);
});
