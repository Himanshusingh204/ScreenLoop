// Loader.jsx — spinner and full-page loading screen
import React from 'react';
import { FilmLeader } from './FilmLeader';

export function Loader() {
  return <span className="loader" />;
}

export function LoaderPage({ text = 'Connecting…' }) {
  return (
    <div className="loader-page" role="status">
      <FilmLeader />
      <span>{text}</span>
    </div>
  );
}
