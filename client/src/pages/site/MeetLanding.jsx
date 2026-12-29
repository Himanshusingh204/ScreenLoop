import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Page, Section, Shot } from '../../components/site/Page';
import { Reveal, RisingText } from '../../components/site/motion';
import { ArrowRight, Hand, MonitorPlay, ShieldCheck, Smiley } from '../../components/icons';
import { generateRoomId } from '../../utils';
import { parseInvite } from '../../utils/roomId';

const POINTS = [
  [Smiley, 'See who is talking', 'The speaker’s picture gets a yellow frame. With two people on a phone, your friend fills the screen.'],
  [Hand, 'Take turns', 'Raise a hand, send a reaction or write in the chat without interrupting.'],
  [MonitorPlay, 'Show your screen', 'Share a tab, a window or everything from a computer. For films with sound, use a watch room.'],
  [ShieldCheck, 'Encrypted on the way', 'Picture and sound are encrypted between devices and any media server. Call chat passes through our server and is not end-to-end encrypted.'],
];

export default function MeetLanding() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const handleJoin = (e) => {
    e.preventDefault();
    const path = parseInvite(code, 'meet');
    if (path) navigate(path);
    else setError('That does not look like a call link or code.');
  };

  return (
    <Page>
      <div className="wrap hero">
        <div>
          <h1><RisingText text="Talk face to face. Skip the sign-up." /></h1>
          <p className="lead">Video calls for up to 20 people, in the browser, on a computer or a phone. Send the link and start talking.</p>
        </div>
        <Reveal className="launcher" delay={0.15}>
          <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => navigate(`/meet/${generateRoomId()}`)}>
            Start a call <ArrowRight size={18} weight="bold" className="btn-arrow" />
          </button>
          <div className="or">or join one</div>
          <form onSubmit={handleJoin}>
            <div>
              <label className="field-label" htmlFor="meet-code">Call link or code</label>
              <div className="join-meet">
                <input
                  id="meet-code"
                  type="text"
                  className="input"
                  value={code}
                  onChange={(e) => { setCode(e.target.value); setError(''); }}
                  maxLength={300}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
                <button type="submit" className="btn btn-secondary">Join</button>
              </div>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
          </form>
        </Reveal>
      </div>
      <Section>
        <Reveal><Shot src="meet" eager alt="A call with four people, one of them sharing a screen" /></Reveal>
      </Section>
      <Section title="Everything a call needs">
        <div className="rows">
          {POINTS.map(([Icon, title, text]) => (
            <Reveal key={title} className="row"><Icon size={30} /><div><h3>{title}</h3></div><div><p>{text}</p></div></Reveal>
          ))}
        </div>
      </Section>
    </Page>
  );
}
