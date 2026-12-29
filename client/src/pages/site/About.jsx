import React from 'react';
import { Page, Section, Shot, Closing } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';
import { REPO_URL } from '../../data/links';

const PARTS = [
  ['Your browser', 'Captures the film, encrypts the chat and draws the page. Built with React.'],
  ['Signaling server', 'Introduces browsers to each other and passes on scrambled chat. Node.js and Socket.IO, with rooms kept in memory only.'],
  ['Media server', 'Receives the film once and sends it to every viewer, picking a size each connection can carry. Built on LiveKit.'],
  ['Direct connection', 'When the media server cannot be reached, browsers send the film to each other over WebRTC, through a relay if the network demands it.'],
];

export default function About() {
  return (
    <Page title="Built for film nights, not boardrooms" lead="Screenloop is a free, open-source way to watch things together when you are not in the same place.">
      <Section>
        <Reveal className="split">
          <Shot src="room" alt="Friends chatting next to a film in a watch room" />
          <div>
            <h2>Why it exists</h2>
            <p>Screen sharing in meeting apps is made for slides. Music gets filtered out as noise, the picture stutters, and everyone needs an account first.</p>
            <p>A film night needs the opposite: good sound, a steady picture and a link that simply opens.</p>
          </div>
        </Reveal>
      </Section>
      <Section title="What happens when you press share">
        <div className="rows">
          {PARTS.map(([name, text]) => (
            <Reveal key={name} className="row"><span /><div><h3>{name}</h3></div><div><p>{text}</p></div></Reveal>
          ))}
        </div>
      </Section>
      <Closing title="Read it, run it, change it" text="All of the code is public under the MIT licence. You can host your own Screenloop.">
        <a className="btn btn-lg" href={REPO_URL} target="_blank" rel="noreferrer">Open on GitHub</a>
      </Closing>
    </Page>
  );
}
