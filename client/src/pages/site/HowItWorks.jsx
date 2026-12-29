// HowItWorks.jsx — step-by-step instructions with pictures, for hosts, guests and phones
import React from 'react';
import { Link } from 'react-router-dom';
import { Page, Section, Shot, DataTable, Closing, LaunchButton } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';

const AUDIO = [
  ['Chrome or Edge, one tab', 'Choose the tab, then turn on “Also share tab audio”.'],
  ['Chrome or Edge on Windows, whole screen', 'Choose the screen, then turn on “Also share system audio”.'],
  ['Any browser on a Mac', 'Share a Chrome or Edge tab. Sound from other apps is often not available.'],
  ['Firefox and Safari', 'They share the picture but usually no sound. Host from Chrome or Edge instead.'],
];

export default function HowItWorks() {
  return (
    <Page
      title="From link to film in a minute"
      lead="Pick your part: you are hosting the film, joining a friend, or watching on a phone."
      actions={<LaunchButton />}
    >
      <Section id="host">
        <Reveal className="split">
          <Shot src="room-host" alt="The host’s room with the Stop sharing button in the middle of the control bar" caption="The host’s view while sharing" />
          <div>
            <h2>You are hosting</h2>
            <ol className="numbered">
              <li><span><strong>Start a room</strong> on a computer and type your name.</span></li>
              <li><span><strong>Press Invite</strong> and send the link, or let friends scan the QR code.</span></li>
              <li><span><strong>Open the film</strong> in another browser tab.</span></li>
              <li><span><strong>Press Share screen</strong>, choose that tab and turn on “Share audio”.</span></li>
              <li><span><strong>Press End</strong> when you are done. The room and its chat disappear.</span></li>
            </ol>
          </div>
        </Reveal>
        <Reveal className="split flip">
          <Shot src="invite" alt="The invite window with a QR code, the invite link and the room code" caption="The invite window" />
          <div>
            <h2>You were invited</h2>
            <ol className="numbered">
              <li><span><strong>Open the whole link.</strong> The part after # is the key for the encrypted chat.</span></li>
              <li><span><strong>Type a name.</strong> Add the PIN if the host gave you one.</span></li>
              <li><span><strong>Wait for the countdown.</strong> The film appears as soon as the host shares it.</span></li>
            </ol>
          </div>
        </Reveal>
        <Reveal className="split" id="phone">
          <Shot phone src="room-phone" alt="A watch room on a phone, held upright, with the film above the chat" />
          <div>
            <h2>You are on a phone</h2>
            <ol className="numbered">
              <li><span><strong>Scan the QR code</strong> with the camera, or tap the link.</span></li>
              <li><span><strong>Tap for sound</strong> if the film starts silent. Phones ask for one tap before they play sound.</span></li>
              <li><span><strong>Hold it upright</strong> to chat while you watch, or turn it sideways for a bigger picture.</span></li>
              <li><span><strong>On mobile data?</strong> Open the three-dot menu and turn on Data saver, when the room offers it.</span></li>
            </ol>
            <p>For next time, use “Add to Home Screen” in the browser menu and Screenloop opens like an app.</p>
          </div>
        </Reveal>
      </Section>

      <Section title="Getting the sound right" lead="This is the step people miss. What you can share depends on your browser.">
        <DataTable label="Sharing sound in each browser" head={['You share from', 'Do this']} rows={AUDIO} />
        <p style={{ marginTop: 20 }}>Still silent? Try <Link to="/help#sound">sound and picture problems</Link>.</p>
      </Section>

      <Closing />
    </Page>
  );
}
