import React from 'react';
import { Link } from 'react-router-dom';
import { Page, Section } from '../../components/site/Page';
import { REPO_URL } from '../../data/links';

const PARTS = [
  ['short', 'The short version', <><p>No accounts, no ads, no analytics. Films, calls and chat are never recorded or stored by Screenloop. What we do not have, we cannot lose or sell.</p></>],
  ['server', 'What the server sees', (
    <>
      <p>To connect people, the server needs a few things while a room is open:</p>
      <ul>
        <li>the room code, the names people type in, and who is the host</li>
        <li>IP addresses, to connect browsers and to stop abuse</li>
        <li>scrambled watch-room chat, which it cannot read, and video-call chat, which it passes on without storing</li>
      </ul>
      <p>Rooms exist only in memory and are gone when they end. Technical logs can contain names, room codes and IP addresses; the host of the server decides how long they are kept.</p>
    </>
  )],
  ['media', 'Films and calls', (
    <>
      <p>Picture and sound are encrypted on their way. They go through a media server that passes them on live, or straight from browser to browser. In a direct connection the participants’ browsers learn each other’s IP address.</p>
      <p>The <Link to="/security">security page</Link> lists what is end-to-end encrypted and what is not.</p>
    </>
  )],
  ['device', 'What stays on your device', (
    <><ul>
      <li>your name, theme and last ten room codes, so you do not have to type them again</li>
      <li>what you need to return to a room after a reload, until you close the tab</li>
      <li>recordings and caption recaps, only if you make them</li>
    </ul></>
  )],
  ['others', 'Other companies', (
    <><ul>
      <li><strong>Captions:</strong> the first time you turn them on, your browser downloads a speech model from Hugging Face. Your sound is not sent anywhere.</li>
      <li><strong>Connecting browsers:</strong> public servers from Google and Twilio may be asked for your public IP address, which WebRTC needs.</li>
      <li><strong>Hosting:</strong> the companies that host this site and its servers handle your requests.</li>
    </ul></>
  )],
  ['check', 'Check for yourself', <><p>All of the code is <a href={REPO_URL} target="_blank" rel="noreferrer">public</a>. Questions are welcome on the <Link to="/contact">contact page</Link>.</p></>],
];

export default function Privacy() {
  return (
    <Page title="Privacy, in plain words" lead="Last updated December 2026.">
      <Section>
        <div className="with-index">
          <nav className="index" aria-label="On this page">{PARTS.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}</nav>
          <div className="prose">{PARTS.map(([id, title, body]) => <section key={id} id={id}><h2>{title}</h2>{body}</section>)}</div>
        </div>
      </Section>
    </Page>
  );
}
