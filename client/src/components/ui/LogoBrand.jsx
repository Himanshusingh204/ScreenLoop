// LogoBrand.jsx — the Screenloop mark (a film-leader ring around a play button) and name
import React from 'react';

export default function LogoBrand({ size = 32 }) {
  return (
    <>
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <rect width="64" height="64" rx="15" fill="#ffc52e" />
        <circle cx="32" cy="32" r="19" fill="none" stroke="#1c1604" strokeWidth="5" strokeDasharray="95 24.4" transform="rotate(-62 32 32)" />
        <path d="M27.5 23.5v17L41 32z" fill="#1c1604" stroke="#1c1604" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <span>Screenloop</span>
    </>
  );
}
