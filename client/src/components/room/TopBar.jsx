// TopBar.jsx — Room metadata header, stream health telemetry & navigation
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ThemeSelector } from '../ui/ThemeSelector';
import { ConfirmModal } from '../ui/ConfirmModal';
import LogoBrand from '../ui/LogoBrand';
import { ShareNetwork, Users } from '../icons';

/**
 * @param {object} props
 * @param {string} props.roomId
 * @param {string} props.roomKey
 * @param {number} props.participantCount
 * @param {boolean} props.connected
 * @param {string} [props.streamQuality] - 'good' | 'fair' | 'poor'
 * @param {boolean} props.sidebarOpen
 * @param {Function} props.onToggleSidebar
 * @param {Function} props.onOpenShare
 * @param {boolean} props.isHost
 * @param {number} props.unread - chat messages that arrived while the sidebar was closed
 * @param {boolean} props.streaming
 * @param {Function} props.onLeave - awaited before navigating away
 */
export function TopBar({
  roomId,
  participantCount,
  connected,
  streamQuality = 'good',
  sidebarOpen,
  onToggleSidebar,
  onOpenShare,
  isHost,
  unread = 0,
  streaming = false,
  onLeave,
}) {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const getQualityBadge = () => {
    if (!connected) return { label: 'Offline', color: 'var(--danger)' };
    if (!streaming) return { label: 'Connected', color: 'var(--success)' };
    switch (streamQuality) {
      case 'good': return { label: 'Good connection', color: 'var(--success)' };
      case 'fair': return { label: 'Fair connection', color: 'var(--warning)' };
      case 'poor': return { label: 'Weak connection', color: 'var(--danger)' };
      default: return { label: 'Connected', color: 'var(--success)' };
    }
  };

  const badge = getQualityBadge();

  const handleLeave = async () => {
    setConfirmOpen(false);
    await onLeave?.();
    navigate('/');
  };

  return (
    <header className="topbar" role="banner">
      {/* Brand */}
      <Link
        to="/"
        className="logo"
        aria-label="Screenloop home"
      >
        <LogoBrand size={30} />
      </Link>

      {/* Room info */}
      <div className="topbar-room-info">
        <span className="topbar-room-id" title={`Room ID: ${roomId}`}>
          #{roomId}
        </span>

        {/* Quality status badge */}
        <div
          className="topbar-quality-badge"
          role="status"
        >
          <span className="status-dot-sm" style={{ background: badge.color }} aria-hidden="true" />
          <span>{badge.label}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="topbar-actions">
        <div className="theme-toggle-wrapper">
          <ThemeSelector />
        </div>

        {/* Open Share / QR Code Modal */}
        <button
          id="share-modal-btn"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onOpenShare}
          title="Invite friends"
          aria-label="Share room invite link or QR code"
        >
          <ShareNetwork size={16} /> Invite
        </button>

        {/* Participants + sidebar toggle */}
        <button
          id="sidebar-toggle-btn"
          type="button"
          className={`btn btn-ghost btn-sm ${sidebarOpen ? 'active' : ''}`}
          onClick={onToggleSidebar}
          title="Toggle chat & participants sidebar"
          aria-label={`Chat and people, ${participantCount} here${unread ? `, ${unread} unread` : ''}`}
          aria-expanded={sidebarOpen}
        >
          <Users size={18} />
          <span>{participantCount}</span>
          {unread > 0 && <span className="chat-unread-badge">{unread}</span>}
        </button>

        {/* Leave Room */}
        <button
          type="button"
          className="btn btn-sm leave-room-btn"
          onClick={() => setConfirmOpen(true)}
        >
          {isHost ? 'End' : 'Leave'}
          <span className="sr-only"> the room</span>
        </button>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title={isHost ? 'End this room?' : 'Leave this room?'}
        message={isHost
          ? 'Everyone will be disconnected and the chat is gone.'
          : 'You can come back with the same link while the room is open.'
        }
        confirmText={isHost ? 'End room' : 'Leave'}
        cancelText="Stay"
        variant="danger"
        onConfirm={handleLeave}
        onCancel={() => setConfirmOpen(false)}
      />
    </header>
  );
}
