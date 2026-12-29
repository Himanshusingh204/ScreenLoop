// useAppHeight.js — keeps --app-height equal to the visible height, so the on-screen keyboard never covers the chat box.
import { useEffect } from 'react';

export function useAppHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined; // CSS falls back to 100dvh
    const root = document.documentElement;
    const update = () => {
      if (vv.scale > 1.01) return; // pinch-zoom, not a keyboard
      root.style.setProperty('--app-height', `${Math.round(vv.height)}px`);
      window.scrollTo(0, 0); // iOS scrolls the page up to reveal a focused field
    };
    update();
    vv.addEventListener('resize', update);
    return () => {
      vv.removeEventListener('resize', update);
      root.style.removeProperty('--app-height');
    };
  }, []);
}
