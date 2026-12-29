// FilmLeader.jsx — the countdown circle that runs before a film. Decorative.
import React from 'react';

export function FilmLeader({ still = false, children }) {
  return <div className={`leader ${still ? 'still' : ''}`} aria-hidden="true">{children}</div>;
}
