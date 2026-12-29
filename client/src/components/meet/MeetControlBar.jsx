import React from 'react';
import {
  Microphone, MicrophoneSlash, VideoCamera, MonitorPlay, Phone,
  Smiley, Users, ChatTeardropText, Info, Hand, GearSix, ShareNetwork, Check, CameraRotate, VideoCameraSlash
} from '../icons';

export default function MeetControlBar({
  micOn,
  cameraOn,
  handRaised,
  isSharing,
  onToggleMic,
  onToggleCamera,
  onFlipCamera, // null with a single camera
  onToggleHand,
  onShareScreen, // null on phones: they have no screen capture
  onToggleReactions,
  onToggleChat,
  onTogglePeople,
  onToggleInfo,
  onCopyLink,
  copied,
  onToggleSettings,
  onLeave,
  unread,
  participantCount,
}) {
  return (
    <div className="meet-controlbar">
      <div className="meet-controlbar-left">
        <button
          className="btn btn-ghost btn-sm"
          onClick={onCopyLink}
          title="Copy meeting link to invite others"
          aria-label="Copy meeting link"
        >
          {copied ? <Check size={16} /> : <ShareNetwork size={16} />}
          <span>{copied ? 'Copied' : 'Invite'}</span>
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={onToggleInfo}
          aria-label="Meeting info"
          title="Meeting Info"
        >
          <Info size={16} />
        </button>
      </div>

      <div className="meet-controlbar-center">
        {/* Mic Toggle */}
        <button
          className={`meet-ctrl-btn ${!micOn ? 'muted' : ''}`}
          onClick={onToggleMic}
          aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
          title={micOn ? 'Mute Mic' : 'Unmute Mic'}
        >
          {micOn ? <Microphone size={22} /> : <MicrophoneSlash size={22} />}
        </button>

        {/* Camera Toggle */}
        <button
          className={`meet-ctrl-btn ${!cameraOn ? 'muted' : ''}`}
          onClick={onToggleCamera}
          aria-label={cameraOn ? 'Turn off camera' : 'Turn on camera'}
          title={cameraOn ? 'Turn Off Camera' : 'Turn On Camera'}
        >
          {cameraOn ? <VideoCamera size={22} /> : <VideoCameraSlash size={22} />}
        </button>

        {onFlipCamera && !onShareScreen && (
          <button className="meet-ctrl-btn" onClick={onFlipCamera} aria-label="Switch between front and back camera" title="Switch camera">
            <CameraRotate size={22} />
          </button>
        )}

        {/* Screen share */}
        {onShareScreen && <button
          className={`meet-ctrl-btn ${isSharing ? 'active' : ''}`}
          onClick={onShareScreen}
          aria-label={isSharing ? 'Stop sharing screen' : 'Share screen'}
          aria-pressed={isSharing}
          title={isSharing ? 'Stop Sharing' : 'Share Screen'}
        >
          <MonitorPlay size={22} />
        </button>}

        {/* Reactions */}
        <button
          className="meet-ctrl-btn"
          onClick={onToggleReactions}
          aria-label="Reactions"
          title="Reactions"
        >
          <Smiley size={22} />
        </button>

        {/* Raise hand */}
        <button
          className={`meet-ctrl-btn ${handRaised ? 'active' : ''}`}
          onClick={onToggleHand}
          aria-label={handRaised ? 'Lower hand' : 'Raise hand'}
          title={handRaised ? 'Lower Hand' : 'Raise Hand'}
        >
          <Hand size={22} />
        </button>

        {/* Settings */}
        <button
          className="meet-ctrl-btn"
          onClick={onToggleSettings}
          aria-label="Audio and Video Settings"
          title="Settings"
        >
          <GearSix size={22} />
        </button>

        {/* End call */}
        <button
          className="meet-ctrl-btn end-call"
          onClick={onLeave}
          aria-label="Leave meeting"
          title="Leave Meeting"
        >
          <Phone size={22} style={{ transform: 'rotate(135deg)' }} />
        </button>
      </div>

      <div className="meet-controlbar-right">
        {/* Chat */}
        <button
          className="meet-ctrl-btn"
          onClick={onToggleChat}
          aria-label="Chat"
          title="Chat"
        >
          <ChatTeardropText size={22} />
          {unread > 0 && <span className="badge">{unread > 99 ? '99+' : unread}</span>}
        </button>

        {/* People */}
        <button
          className="meet-ctrl-btn"
          onClick={onTogglePeople}
          aria-label="People"
          title="People"
        >
          <Users size={22} />
          {participantCount > 1 && <span className="badge">{participantCount}</span>}
        </button>
      </div>
    </div>
  );
}
