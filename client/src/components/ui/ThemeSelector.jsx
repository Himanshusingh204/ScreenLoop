// ThemeSelector.jsx — one button that switches between the dark and light theme
import React, { useState } from 'react';
import { Moon, Sun } from '../icons';

const KEY = 'screenloop-theme';

/** Called once before the first paint, so pages without this button follow the choice too. */
export function applySavedTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch { /* storage blocked: stay dark */ }
  document.documentElement.dataset.theme = saved === 'light' ? 'light' : 'midnight';
}

export function ThemeSelector() {
  const [light, setLight] = useState(() => document.documentElement.dataset.theme === 'light');

  const toggle = () => {
    const theme = light ? 'midnight' : 'light';
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch { /* the choice lasts until the tab closes */ }
    setLight(!light);
  };

  const label = `Switch to ${light ? 'dark' : 'light'} theme`;
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={label} title={label}>
      {light ? <Moon key="moon" size={20} /> : <Sun key="sun" size={20} />}
    </button>
  );
}
