import React, { useRef, useEffect } from 'react';
import { Hand, MicrophoneSlash } from '../icons';

function VideoTile({ stream, name, isSelf, micOn, cameraOn, isSharing, isSpeaking, handRaised }) {
  const videoRef = useRef(null);
  const showVideo = !!stream && (cameraOn || isSharing);

  useEffect(() => {
    if (videoRef.current && videoRef.current.srcObject !== stream) videoRef.current.srcObject = stream || null;
  }, [stream]);

  const className = [
    'meet-tile',
    isSpeaking && 'active-speaker',
    isSharing && 'sharing',
    isSelf && !isSharing && 'mirror',
  ].filter(Boolean).join(' ');

  return (
    <div className={className}>
      {/* Always mounted: it also carries the person's voice when their camera is off */}
      <video ref={videoRef} autoPlay playsInline muted={isSelf} style={{ visibility: showVideo ? 'visible' : 'hidden' }} />
      {!showVideo && (
        <div className="meet-tile-avatar-fallback">
          <span>{name ? name.charAt(0).toUpperCase() : '?'}</span>
        </div>
      )}
      {handRaised && <div className="meet-hand-badge"><Hand size={16} weight="fill" /> Hand up</div>}
      <div className="meet-tile-footer">
        <span className="meet-tile-name">
          {name || 'Unknown'}{isSelf && ' (You)'}{isSharing && ' · sharing screen'}
        </span>
        {!micOn && (
          <span className="meet-tile-mic-badge muted" role="img" aria-label="Microphone off">
            <MicrophoneSlash size={14} />
          </span>
        )}
      </div>
    </div>
  );
}

export default function MeetGrid({ self, remoteStreams, participants, activeSpeaker }) {
  const count = 1 + participants.length;
  // Near-square grid; portrait phones get fewer, wider columns
  const cols = Math.ceil(Math.sqrt(count));
  const narrowCols = count <= 3 ? 1 : count <= 12 ? 2 : 3;

  return (
    <div className={`meet-grid ${count === 2 ? 'pair' : ''}`} style={{ '--cols': cols, '--cols-narrow': narrowCols }}>
      <VideoTile {...self} isSelf />
      {participants.map((p) => (
        <VideoTile
          key={p.socketId}
          stream={remoteStreams[p.socketId]}
          name={p.name}
          micOn={p.micOn}
          cameraOn={p.cameraOn}
          isSharing={p.isSharing}
          isSpeaking={activeSpeaker === p.socketId}
          handRaised={p.handRaised}
        />
      ))}
    </div>
  );
}
