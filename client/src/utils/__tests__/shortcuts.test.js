import { it, expect } from 'vitest';
import { isShortcut } from '../shortcuts';
import { containBox } from '../../hooks/useVideoBox';
import { stereoOpus } from '../../hooks/useWebRTC';

it('ignores browser combos and typing', () => {
  const k = (over) => ({ code: 'KeyF', target: { tagName: 'BODY' }, ...over });
  expect(isShortcut(k(), 'KeyF')).toBe(true);
  expect(isShortcut(k({ ctrlKey: true }), 'KeyF')).toBe(false);
  expect(isShortcut(k({ metaKey: true }), 'KeyF')).toBe(false);
  expect(isShortcut(k({ target: { tagName: 'TEXTAREA' } }), 'KeyF')).toBe(false);
});

it('finds the picture inside a letterboxed player', () => {
  expect(containBox(400, 800, 1600, 900)).toEqual({ left: 0, top: 287.5, width: 400, height: 225 });
  expect(containBox(800, 100, 100, 100)).toEqual({ left: 350, top: 0, width: 100, height: 100 });
  expect(containBox(10, 20, 0, 0)).toEqual({ left: 0, top: 0, width: 10, height: 20 }); // no picture yet
});

it('asks for stereo Opus only on the Opus payload', () => {
  const sdp = 'a=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10;useinbandfec=1\r\na=fmtp:96 x=1\r\n';
  expect(stereoOpus(sdp)).toBe('a=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10;useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=256000\r\na=fmtp:96 x=1\r\n');
  expect(stereoOpus('v=0\r\n')).toBe('v=0\r\n');
});
