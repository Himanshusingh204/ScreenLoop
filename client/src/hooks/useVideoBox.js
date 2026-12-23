// useVideoBox.js — where the picture really is inside a letterboxed (object-fit: contain) <video>.
// Drawings and the pointer are stored as fractions of the picture, so they line up on every screen shape.
import { useEffect, useState } from 'react';

/** Picture rectangle for a video of vw×vh shown inside w×h. */
export function containBox(w, h, vw, vh) {
  if (!vw || !vh || !w || !h) return { left: 0, top: 0, width: w, height: h };
  const scale = Math.min(w / vw, h / vh);
  const width = vw * scale;
  const height = vh * scale;
  return { left: (w - width) / 2, top: (h - height) / 2, width, height };
}

export function useVideoBox(videoRef, stream) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !stream) return undefined;
    const update = () => setBox(containBox(v.clientWidth, v.clientHeight, v.videoWidth, v.videoHeight));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(v);
    v.addEventListener('resize', update); // the shared window changed shape
    return () => {
      ro.disconnect();
      v.removeEventListener('resize', update);
    };
  }, [videoRef, stream]);
  return box;
}
