import React from 'react';
import { Link } from 'react-router-dom';
import { Page, Section, DataTable, Questions } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';
import { FilmLeader } from '../../components/ui/FilmLeader';
import { REPO_URL } from '../../data/links';

const STEPS = [
  [3, 'Your browser makes a key', 'A random 256-bit AES key is created on your device when you start a room.'],
  [2, 'The key travels in the link', 'It sits after the #. Browsers never send that part to a server.'],
  [1, 'Friends unlock it locally', 'Whoever has the full link can read the chat and see the film. The server passes on scrambled data.'],
];

const TABLE = [
  ['Watch room chat', 'End to end', 'Room code, names, time and size of messages'],
  ['Film, through the media server', 'End to end, when you use the full link in a browser that supports it', 'That a stream exists, not what is in it'],
  ['Film, directly between browsers', 'In transit, straight to each viewer', 'Nothing of the picture or sound'],
  ['Video call picture and sound', 'In transit', 'A media server, if one is used, could technically see it'],
  ['Video call chat', 'In transit', 'The messages, while passing them on. They are not stored'],
];

const FAQ = [
  { q: 'What does a PIN add?', a: 'A second lock. Someone who finds your link still cannot get in without the PIN. After five wrong tries that address is locked out for a while.' },
  { q: 'What if the wrong person has my link?', a: 'Remove them and choose to block them. The key for the film changes when you remove someone. The chat key is part of the link, so for a full reset start a new room.' },
  { q: 'Can other people in the room see my IP address?', a: 'When browsers connect directly they learn each other’s network address, as in any direct call. When the media server is used, only the server does.' },
  { q: 'What is stored?', a: 'No recordings, chat or accounts. Rooms live in the server’s memory and are gone when they end. The server keeps short technical logs to stop abuse.' },
  { q: 'How do I report a security problem?', a: <>Please report it privately. The <a href={`${REPO_URL}/security`} target="_blank" rel="noreferrer">security page of the repository</a> explains how.</> },
];

export default function Security() {
  return (
    <Page title="The key stays with you" lead="Who can see what in Screenloop, including the parts that are not end-to-end encrypted.">
      <Section title="How a room is locked">
        <div className="steps">
          {STEPS.map(([n, title, text], i) => (
            <Reveal key={n} className="step" delay={i * 0.12}>
              <FilmLeader still><span>{n}</span></FilmLeader><h3>{title}</h3><p>{text}</p>
            </Reveal>
          ))}
        </div>
      </Section>
      <Section title="What is encrypted, exactly">
        <DataTable label="Encryption by type of data" head={['What', 'Encrypted', 'What the server can see']} rows={TABLE} />
      </Section>
      <Section title="Questions"><Questions items={FAQ} /></Section>
      <Section>
        <p>Read the <a href={`${REPO_URL}/blob/main/docs/THREAT_MODEL.md`} target="_blank" rel="noreferrer">threat model</a> for the full list of attacks we considered, or the <Link to="/privacy">privacy policy</Link> in plain words.</p>
      </Section>
    </Page>
  );
}
