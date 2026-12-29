// ErrorBoundary.jsx — catches rendering errors and offers a way out
import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="error-page">
        <h1>This page stopped working</h1>
        <p>Reload to try again. If you were in a room, you will be taken back into it.</p>
        <div className="error-actions">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
          <a className="btn btn-secondary" href="/">Go to the home page</a>
        </div>
        <details>
          <summary>Technical details</summary>
          <pre>{error?.message}</pre>
        </details>
      </main>
    );
  }
}
