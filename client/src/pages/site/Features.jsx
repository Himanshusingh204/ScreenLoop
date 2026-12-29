import React, { useState } from 'react';
import { Page, Section, Closing } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';
import {
  BarChart, ClosedCaptioning, CornersOut, DeviceMobile, LockSimple, Microphone, MonitorPlay, PencilSimple,
  Record, SpeakerSimpleHigh, Users, VideoCamera,
} from '../../components/icons';

const KINDS = [['all', 'Everything'], ['picture', 'Picture and sound'], ['together', 'Together'], ['private', 'Private']];

const FEATURES = [
  ['picture', SpeakerSimpleHigh, 'Sound for films', 'Stereo sound without echo cancelling or voice filters, so music and effects come through whole.', 'Viewers can boost the volume to 200% for quiet dialogue.'],
  ['picture', MonitorPlay, 'Smooth sharing', 'The host sends one stream and a media server passes it on. If that server cannot be reached, browsers connect to each other directly.', '720p, 1080p or 1440p at 30 frames a second.'],
  ['picture', VideoCamera, 'Stream from a camera', 'No screen to share? Show the room, the garden or a projector with your phone’s front or back camera.'],
  ['picture', ClosedCaptioning, 'Live captions', 'Speech turns into captions on your own device, with an English translation if you want one.', 'The first use downloads a speech model.'],
  ['picture', Microphone, 'Described audio', 'The host can narrate for people who cannot see the picture. Each viewer chooses whether to hear it.', 'Available in rooms that use the media server.'],
  ['picture', CornersOut, 'Full screen and pop-out', 'Fill the screen, or keep the film in a small window while you do something else.', 'The screen stays awake while a film is on, where the browser allows it.'],
  ['together', Users, 'Chat, reactions and shared pause', 'Talk next to the film, send a reaction over it, and pause for everyone at once.', 'Hosts can keep the pause button to themselves.'],
  ['together', PencilSimple, 'Draw on the picture', 'The host can circle, highlight and point at things on top of the film, live for everyone.'],
  ['together', DeviceMobile, 'Join by QR code', 'Friends in the same room point a phone at your screen. The code is drawn in your browser.'],
  ['together', Record, 'Record to your computer', 'The host can save the shared stream as a file on their own device.', 'Ask everyone first, and record only what you have the right to.'],
  ['private', LockSimple, 'Encrypted chat', 'Messages are locked in your browser with a key that is only in your invite link. The server cannot read them.'],
  ['private', Users, 'You decide who stays', 'Set a PIN, remove someone, block them from coming back, or hand the room to a friend.', 'Five wrong PINs lock the guesser out for a while.'],
  ['private', BarChart, 'Know what is wrong', 'Stream details show the frame rate, speed, delay and lost data, so you can tell whether it is the Wi-Fi.'],
];

export default function Features() {
  const [kind, setKind] = useState('all');
  const shown = FEATURES.filter(([k]) => kind === 'all' || k === kind);
  return (
    <Page title="Made for watching, not for meetings" lead="What you can do in a room, and the limits worth knowing.">
      <Section>
        <div className="filters" role="group" aria-label="Show">
          {KINDS.map(([id, label]) => (
            <button key={id} type="button" className="filter" aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>
          ))}
        </div>
        <div className="rows">
          {shown.map(([, Icon, title, text, note]) => (
            <Reveal key={title} className="row">
              <Icon size={30} />
              <div><h3>{title}</h3></div>
              <div><p>{text}</p>{note && <small>{note}</small>}</div>
            </Reveal>
          ))}
        </div>
      </Section>
      <Closing />
    </Page>
  );
}
