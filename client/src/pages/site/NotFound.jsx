import React from 'react';
import { Link } from 'react-router-dom';
import { Page } from '../../components/site/Page';
import { FilmLeader } from '../../components/ui/FilmLeader';

export default function NotFound() {
  return (
    <Page>
      <div className="wrap not-found">
        <FilmLeader><span>404</span></FilmLeader>
        <h1>This reel is missing</h1>
        <p>The address may have a typo. If you were looking for a room, it closes when the host ends it, so ask them for a new link.</p>
        <div className="error-actions">
          <Link to="/" className="btn btn-primary">Go to the home page</Link>
          <Link to="/help" className="btn btn-secondary">Get help</Link>
        </div>
      </div>
    </Page>
  );
}
