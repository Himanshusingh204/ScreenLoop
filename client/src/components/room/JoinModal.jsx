// JoinModal.jsx — name and PIN before entering a watch room
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader } from '../ui/Loader';
import LogoBrand from '../ui/LogoBrand';
import { ArrowRight, Eye, EyeSlash } from '../icons';

/**
 * @param {object} props
 * @param {string} props.roomId
 * @param {boolean} props.isCreating
 * @param {function} props.onJoin — called with { name, pin }
 * @param {string|null} props.error
 * @param {boolean} props.loading
 */
export function JoinModal({ roomId, isCreating, onJoin, error, loading, showGoHome = false, connected = true }) {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('sl-name') || '';
    } catch {
      return '';
    }
  });
  const [pin, setPin] = useState(() => {
    // PIN chosen on the Home page for a room being created there
    try {
      return (isCreating && sessionStorage.getItem(`room-pin-${roomId}`)) || '';
    } catch {
      return '';
    }
  });
  const [showPin, setShowPin] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      localStorage.setItem('sl-name', name.trim());
    } catch {
      /* ignore quota errors */
    }
    try {
      sessionStorage.removeItem(`room-pin-${roomId}`);
    } catch { /* ignore */ }
    onJoin({ name: name.trim(), pin: pin.trim() });
  };

  return (
    <div className="modal-overlay join-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="join-modal-title">
      <Link to="/" className="logo join-brand" aria-label="Screenloop home"><LogoBrand /></Link>
      <div className="modal-card">
        <h1 id="join-modal-title" className="modal-title">
          {isCreating ? 'Open your room' : 'Join the watch party'}
        </h1>
        <p className="modal-sub">
          {isCreating
            ? 'You are the host. Next, invite friends and share your film.'
            : `Room ${roomId}`}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="field-label" htmlFor="display-name">Your name</label>
            <input
              id="display-name"
              className="input"
              type="text"
              placeholder="What friends call you"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              autoFocus
              autoComplete="nickname"
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="room-pin">
              PIN <span className="field-hint">{isCreating ? '(optional)' : '(if the host set one)'}</span>
            </label>
            <div className="field-with-button">
              <input
                id="room-pin"
                className="input"
                type={showPin ? 'text' : 'password'}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                maxLength={20}
                autoComplete="off"
              />
              {pin && (
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                >
                  {showPin ? <EyeSlash size={20} /> : <Eye size={20} />}
                </button>
              )}
            </div>
          </div>

          {error && (
            <div>
              <p className="form-error" role="alert">{error}</p>
              {showGoHome && (
                <Link to="/" className="text-link">Start your own room</Link>
              )}
            </div>
          )}

          <button
            id="join-btn"
            type="submit"
            className="btn btn-primary btn-lg w-full"
            disabled={loading || !name.trim()}
          >
            {loading ? (
              <><Loader /> Connecting…</>
            ) : (
              <>{isCreating ? 'Open the room' : 'Join'} <ArrowRight size={18} weight="bold" className="btn-arrow" /></>
            )}
          </button>
          {!connected && (
            <p className="join-hint" role="status">Waking the server. After a quiet spell this can take up to a minute.</p>
          )}
        </form>
      </div>
    </div>
  );
}
