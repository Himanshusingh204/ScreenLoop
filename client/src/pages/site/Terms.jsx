import React from 'react';
import { Page, Section } from '../../components/site/Page';

const PARTS = [
  ['section-1', 'Agreement to Terms', (
    <>
      <p>
        By accessing or using the Screenloop web application, you agree to be bound by these Terms of Service. If you do not agree to all terms, you may not access or use the application.
      </p>
    </>
  )],
  ['section-2', 'Nature of the Service', (
    <>
      <p>
        Screenloop is an open-source real-time communication tool. Screenloop does not host, store, broadcast, or index any video files, movie files, audio recordings, or copyrighted media. Video and audio are transmitted live over WebRTC, either directly between users' browsers or relayed through a media server, and are never recorded or stored by Screenloop.
      </p>
    </>
  )],
  ['section-3', 'Acceptable Use Policy', (
    <>
      <p>You agree to use Screenloop only for lawful and private communication purposes. You strictly agree not to:</p>
      <ul>
        <li>Stream or distribute content that violates any local, national, or international copyright, trademark, or intellectual property laws.</li>
        <li>Share unauthorized pornographic, hateful, violent, or abusive material.</li>
        <li>Engage in socket flooding, denial of service attacks, or malicious rate-limit bypasses against the signaling server.</li>
        <li>Use automated bots or scripts to create or harvest watch room links.</li>
      </ul>
    </>
  )],
  ['section-4', 'Intellectual Property & Copyright', (
    <>
      <p>
        As the host of a watch party, you are solely and entirely responsible for any material you choose to share from your screen or audio output. Screenloop does not monitor, record, or filter media streams.
      </p>
    </>
  )],
  ['section-5', 'Disclaimer of Warranties', (
    <>
      <p>
        Screenloop is provided on an <strong>"AS IS"</strong> and <strong>"AS AVAILABLE"</strong> basis without warranties of any kind, whether express or implied, including but not limited to implied warranties of merchantability, fitness for a particular purpose, or non-infringement.
      </p>
    </>
  )],
  ['section-6', 'Limitation of Liability', (
    <>
      <p>
        In no event shall the creators, contributors, or maintainers of Screenloop be liable for any direct, indirect, incidental, special, consequential, or punitive damages arising out of your access to or use of the application.
      </p>
    </>
  )],
  ['section-7', 'Open Source Licensing', (
    <>
      <p>
        Screenloop is open-source software licensed under the <strong>MIT License</strong>. You are free to inspect, fork, and self-host the source code in accordance with the license conditions on our GitHub repository.
      </p>
    </>
  )],
];

export default function Terms() {
  return (
    <Page title="Terms of service" lead="Last updated August 2026. Please read them before using Screenloop.">
      <Section>
        <div className="with-index">
          <nav className="index" aria-label="On this page">{PARTS.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}</nav>
          <div className="prose">{PARTS.map(([id, title, body]) => <section key={id} id={id}><h2>{title}</h2>{body}</section>)}</div>
        </div>
      </Section>
    </Page>
  );
}
