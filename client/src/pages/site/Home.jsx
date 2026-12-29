import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getRecentRooms, clearRecentRooms, formatRelativeTime } from '../../utils';
import { parseInvite } from '../../utils/roomId';
import { useLaunchRoom } from '../../hooks/useLaunchRoom';
import { Page, Section, Shot, Questions, Closing } from '../../components/site/Page';
import { Reveal, RisingText } from '../../components/site/motion';
import { FilmLeader } from '../../components/ui/FilmLeader';
import { ArrowRight, Check, Eye, EyeSlash } from '../../components/icons';

const STEPS = [
  [3, 'Open a room', 'One press. No account, no install, no email. You get a private link.'],
  [2, 'Send the link', 'By message or QR code. Friends open it in the browser they already have.'],
  [1, 'Share the film', 'Pick the tab or window it plays in. Everyone sees and hears it together.'],
];

const FAQ = [
  { q: 'Do my friends need an account or an app?', a: 'No. They open your link, type a name and they are in. It works in current versions of Chrome, Edge, Firefox and Safari.' },
  { q: 'Can I use my phone?', a: <>Yes, to watch, chat and join video calls. Phones cannot share their screen from a browser, so host a film from a computer. See <Link to="/devices">what works on each device</Link>.</> },
  { q: 'Will everyone hear the film?', a: 'Yes, if you turn on “Share audio” when the browser asks what to share. Sound is sent in stereo without the voice filters that spoil music. Sharing one browser tab is the most reliable way.' },
  { q: 'Why is the picture black when I share some streaming services?', a: 'Many paid services block screen sharing to protect their films. Screenloop cannot change that. Your own files and most free video sites work.' },
  { q: 'How many people fit in a room?', a: 'Up to 10, with no time limit.' },
];

const TABS = [['create', 'Start a room'], ['join', 'Join a room']];

function Launcher() {
  const navigate = useNavigate();
  const { launch, launching, error: launchError } = useLaunchRoom();
  const [tab, setTab] = useState('create');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [invite, setInvite] = useState('');
  const [error, setError] = useState('');
  const [recent, setRecent] = useState(getRecentRooms);

  const pick = (id) => {
    setTab(id);
    setError('');
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const path = parseInvite(invite);
    if (path) navigate(path);
    else setError('That does not look like a Screenloop link or room code.');
  };

  return (
    <Reveal className="launcher" delay={0.15}>
      <div
        className="tabs"
        role="tablist"
        aria-label="Start or join"
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          const next = tab === 'create' ? 'join' : 'create';
          pick(next);
          document.getElementById(`tab-${next}`)?.focus();
        }}
      >
        {TABS.map(([id, label]) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => pick(id)}
          >
            {tab === id && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ duration: 0.25 }} />}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'create' ? (
        <form id="panel-create" role="tabpanel" aria-labelledby="tab-create" onSubmit={(e) => { e.preventDefault(); launch(pin.trim()); }}>
          <div>
            <label className="field-label" htmlFor="create-pin-input">PIN <span className="field-hint">(optional)</span></label>
            <div className="field-with-button">
              <input
                id="create-pin-input"
                type={showPin ? 'text' : 'password'}
                className="input"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                maxLength={20}
                autoComplete="off"
                aria-describedby="pin-note"
              />
              {pin && (
                <button type="button" onClick={() => setShowPin(!showPin)} aria-label={showPin ? 'Hide PIN' : 'Show PIN'}>
                  {showPin ? <EyeSlash size={20} /> : <Eye size={20} />}
                </button>
              )}
            </div>
          </div>
          {launchError && <p className="form-error" role="alert">{launchError}</p>}
          <button id="create-room-submit-btn" type="submit" className="btn btn-primary btn-lg w-full" disabled={launching}>
            {launching ? 'Opening…' : 'Start a watch room'} <ArrowRight size={18} weight="bold" className="btn-arrow" />
          </button>
          <p id="pin-note" className="form-note">With a PIN, friends need both the link and the PIN to get in.</p>
        </form>
      ) : (
        <form id="panel-join" role="tabpanel" aria-labelledby="tab-join" onSubmit={handleJoin}>
          <div>
            <label className="field-label" htmlFor="join-url-input">Invite link or room code</label>
            <input
              id="join-url-input"
              type="text"
              className="input"
              value={invite}
              onChange={(e) => setInvite(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button id="join-room-submit-btn" type="submit" className="btn btn-primary btn-lg w-full">
            Join <ArrowRight size={18} weight="bold" className="btn-arrow" />
          </button>
          <p className="form-note">Paste the full link if you have it. It includes the key for the encrypted chat.</p>
        </form>
      )}

      {recent.length > 0 && (
        <div className="recent">
          <div className="recent-head">
            <span>Recent rooms</span>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => { clearRecentRooms(); setRecent([]); }}>Clear</button>
          </div>
          <div className="recent-list">
            {recent.map((room) => (
              <button key={room.roomId} type="button" onClick={() => navigate(`/room/${room.roomId}`)}>
                {room.roomId}<small>{formatRelativeTime(room.timestamp)}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </Reveal>
  );
}

export default function Home() {
  return (
    <Page>
      <div className="wrap hero">
        <div>
          <h1><RisingText text="Film night, wherever everyone is." /></h1>
          <p className="lead">Share your screen with the film’s real sound. Friends join from a link on a laptop, tablet or phone and chat while they watch.</p>
          <Link to="/how-it-works" className="text-link">See how it works <ArrowRight size={16} weight="bold" /></Link>
        </div>
        <Launcher />
      </div>

      <div className="wrap">
        <div className="premiere">
          <Shot eager src="room" alt="A watch room on a computer: the film on the left, the chat with friends on the right" />
          <Shot eager phone src="room-phone" alt="The same room on a phone: the film on top and the chat below it" />
          <div className="countdown" aria-hidden="true">
            <FilmLeader>{[3, 2, 1].map((n, i) => <b key={n} style={{ '--n': i }}>{n}</b>)}</FilmLeader>
          </div>
        </div>
      </div>

      <Section title="Three, two, one, film">
        <div className="steps">
          {STEPS.map(([n, title, text], i) => (
            <Reveal key={n} className="step" delay={i * 0.12}>
              <FilmLeader still><span>{n}</span></FilmLeader>
              <h3>{title}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </div>
      </Section>

      <Section>
        <Reveal className="split">
          <Shot src="room-host" alt="The host’s view of a room while a film is being shared, with the control bar under the picture" />
          <div>
            <h2>Sound the way it was mixed</h2>
            <p>Meeting apps treat a film score as background noise and filter it out. Screenloop sends it in stereo and leaves it alone.</p>
            <ul className="ticks">
              <li><Check size={18} weight="bold" /><span>Pictures up to 1440p at 30 frames a second</span></li>
              <li><Check size={18} weight="bold" /><span>A volume boost for quiet dialogue</span></li>
              <li><Check size={18} weight="bold" /><span>Live captions made on your own device</span></li>
            </ul>
          </div>
        </Reveal>
        <Reveal className="split flip">
          <Shot src="meet" alt="A video call with four people" />
          <div>
            <h2>Rather see each other?</h2>
            <p>Video calls work the same way: open one, send the link, talk. Up to 20 people, with screen sharing, chat and raised hands.</p>
            <Link to="/meet" className="text-link">Start a video call <ArrowRight size={16} weight="bold" /></Link>
          </div>
        </Reveal>
      </Section>

      <Section title="Good to know">
        <Questions items={FAQ} />
      </Section>

      <Closing />
    </Page>
  );
}
