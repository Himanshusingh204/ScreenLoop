import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Page, Section, Questions } from '../../components/site/Page';
import { MagnifyingGlass } from '../../components/icons';
import { ISSUES_URL } from '../../data/links';

// Answers are plain text so the search can look through them
const GROUPS = [
  ['start', 'Getting started', [
    ['How do I start a watch party?', 'Press “Start a watch room”, type your name, press Invite to send the link, then press Share screen and pick the film.'],
    ['Does anyone need an account?', 'No. Nobody signs up and nothing is installed.'],
    ['How many people can join?', 'Up to 10 in a watch room and up to 20 in a video call, unless whoever runs the server changed the limit.'],
    ['Which browsers work?', 'Current versions of Chrome, Edge, Brave, Firefox and Safari. For hosting with sound, use Chrome or Edge on a computer.'],
  ]],
  ['sound', 'Sound and picture', [
    ['Nobody can hear the film', 'Stop sharing and share again. In the browser’s window choose the tab with the film and turn on “Also share tab audio”. Firefox and Safari usually cannot share sound.'],
    ['The film is silent when I join', 'Browsers wait for a tap before they play sound. Press “Tap for sound” on the film. Also check the ringer switch and volume on a phone.'],
    ['The shared film is a black rectangle', 'The streaming service blocks screen sharing to protect its films. Screenloop cannot get around that. Try another source, such as your own file.'],
    ['The picture stutters or is blurry', 'Ask the host to stop, choose 720p in the three-dot menu and share again. Move closer to the Wi-Fi, or use a cable. Stream details in the same menu show whether data is being lost.'],
    ['My Mac refuses to share the screen', 'Open System Settings, Privacy & Security, Screen Recording, allow your browser and restart it.'],
  ]],
  ['phones', 'Phones, tablets and TVs', [
    ['Why can I not share my phone’s screen?', 'Phone browsers do not let websites capture the screen. You can stream your camera, or host the film from a computer.'],
    ['I see “Waiting for the host” but others can see the film', 'Your network may be blocking the connection. Switch between Wi-Fi and mobile data, turn off any VPN and reload the page.'],
    ['How do I get a bigger picture?', 'Turn the phone sideways and press the full-screen button.'],
    ['The film stopped when I locked my phone', 'Phones pause video when the screen locks. Unlock it and the film carries on.'],
    ['Can I watch on a TV?', 'Connect a computer to the TV with an HDMI cable and press F for full screen. Browsers built into TVs are often too old for live video.'],
  ]],
  ['privacy', 'Privacy and safety', [
    ['Who can read the chat in a watch room?', 'Only people with the full invite link. Messages are encrypted in your browser and the server cannot read them.'],
    ['Chat says it is not encrypted', 'You joined with a room code or a shortened link. Ask the host for the full link, including everything after the #.'],
    ['How do I remove someone?', 'As the host, open People and press the bin next to their name. You can also block them from coming back.'],
    ['I forgot the PIN', 'The host has to tell you. After five wrong tries you are locked out for a while, so ask before you guess.'],
  ]],
  ['shortcuts', 'Keyboard shortcuts', [
    ['Which keys can I use in a watch room?', 'F for full screen, M to mute, P for picture in picture and Esc to close whatever is open. In the chat, Enter sends and Shift + Enter starts a new line.'],
  ]],
];

export default function Help() {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const groups = GROUPS
    .map(([id, title, items]) => [id, title, items.filter(([q, a]) => `${q} ${a}`.toLowerCase().includes(needle))])
    .filter(([, , items]) => items.length);

  return (
    <Page
      title="How can we help?"
      lead={<>New here? <Link to="/how-it-works">How it works</Link> shows each step with pictures.</>}
      actions={(
        <div className="search w-full" role="search">
          <MagnifyingGlass size={20} aria-hidden="true" />
          <input className="input" type="search" placeholder="Search, for example “sound”" aria-label="Search the help centre" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}
    >
      <Section>
        <div className="with-index">
          <nav className="index" aria-label="Topics">{groups.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}</nav>
          <div aria-live="polite">
            {groups.length === 0 && <p>Nothing matches “{query}”. Try one word, or <a href={ISSUES_URL} target="_blank" rel="noreferrer">ask on GitHub</a>.</p>}
            {groups.map(([id, title, items]) => (
              <section key={id} id={id} style={{ marginBottom: 48 }}>
                <h2 style={{ marginBottom: 16 }}>{title}</h2>
                <Questions items={items.map(([q, a]) => ({ q, a }))} />
              </section>
            ))}
            <p>Still stuck? <Link to="/contact">Tell us what happened</Link>, or check <Link to="/devices">what your device can do</Link>.</p>
          </div>
        </div>
      </Section>
    </Page>
  );
}
