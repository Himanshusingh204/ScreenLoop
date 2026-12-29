// ShareModal.jsx — Modal for inviting friends via Web Share API, link, or QR Code
import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { buildRoomLink } from '../../utils/roomId';
import { ShareNetwork, X, CopySimple, CheckCircle } from '../icons';

/**
 * Renders QR Code onto canvas locally — no third-party API, no data leakage.
 * The invite URL (containing the E2EE key in the hash fragment) never leaves the browser.
 */
function renderQRCodeToCanvas(canvas, text) {
  if (!canvas) return;
  QRCode.toCanvas(canvas, text, {
    width: 200,
    margin: 2,
    color: { dark: '#10201f', light: '#ffffff' },
  }).catch((err) => {
    console.warn('[QR] Failed to render QR code:', err);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 200, 200);
    ctx.fillStyle = '#0f172a';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Copy the link instead', 100, 100);
  });
}

/**
 * @param {object} props
 * @param {boolean} props.isOpen
 * @param {Function} props.onClose
 * @param {string} props.roomId
 * @param {string} props.roomKey
 */
export function ShareModal({ isOpen, onClose, roomId, roomKey }) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const canvasRef = useRef(null);

  const fullLink = buildRoomLink(roomId, roomKey);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !!navigator.share) {
      setCanNativeShare(true);
    }
  }, []);

  useEffect(() => {
    if (isOpen && canvasRef.current) {
      renderQRCodeToCanvas(canvasRef.current, fullLink);
    }
  }, [isOpen, fullLink]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Watch party on Screenloop',
          text: 'Join my watch party:',
          url: fullLink,
        });
      } catch (err) {
        if (err.name !== 'AbortError') {
          handleCopyLink();
        }
      }
    } else {
      handleCopyLink();
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard API unavailable (insecure context / permission) — use execCommand fallback
      const ta = document.createElement('textarea');
      ta.value = fullLink;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = roomId;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div
        className="modal-card share-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="share-modal-title" className="modal-title">Invite friends</h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close invite modal"
          >
            <X size={18} />
          </button>
        </div>

        <p className="share-modal-desc">
          Anyone with the full link can join in their browser. It carries the key that unlocks the chat, so send it only to people you trust.
        </p>

        {/* Native Web Share Button (Mobile & Supported Desktops) */}
        {canNativeShare && (
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={handleNativeShare}
          >
            <ShareNetwork size={20} /> Send the link
          </button>
        )}

        {/* QR Code Section */}
        <div className="share-qr-container">
          <div className="share-qr-wrapper">
            <canvas
              ref={canvasRef}
              className="share-qr-canvas"
              width={200}
              height={200}
              aria-label="Room Invite QR Code"
            />
          </div>
          <span className="share-qr-caption">On a phone? Point the camera here</span>
        </div>

        {/* Invite Link Copy */}
        <div className="share-field-group">
          <label className="field-label" htmlFor="share-full-link">
            Invite link
          </label>
          <div className="share-input-row">
            <input
              id="share-full-link"
              type="text"
              readOnly
              value={fullLink}
              className="input share-input"
              onClick={(e) => e.target.select()}
            />
            <button
              type="button"
              className="btn btn-primary share-copy-btn"
              onClick={handleCopyLink}
              aria-label="Copy full room invite link"
            >
              {copiedLink ? <><CheckCircle size={14} /> Copied</> : <><CopySimple size={14} /> Copy</>}
            </button>
          </div>
        </div>

        {/* Room ID Only */}
        <div className="share-field-group">
          <label className="field-label" htmlFor="share-room-id">
            Room code <span className="field-hint">(joins without the chat key)</span>
          </label>
          <div className="share-input-row">
            <input
              id="share-room-id"
              type="text"
              readOnly
              value={roomId}
              className="input share-input"
            />
            <button
              type="button"
              className="btn btn-secondary share-copy-btn"
              onClick={handleCopyId}
              aria-label="Copy room code"
            >
              {copiedId ? <><CheckCircle size={14} /> Copied</> : <><CopySimple size={14} /> Copy</>}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
