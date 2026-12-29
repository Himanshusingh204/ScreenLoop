import React from 'react';
import { Link } from 'react-router-dom';
import { Page, Section } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';
import { Info, LockSimple, MagnifyingGlass, PencilSimple, WarningCircle } from '../../components/icons';
import { ISSUES_URL, REPO_URL } from '../../data/links';

const outside = (href, label) => <a href={href} target="_blank" rel="noreferrer">{label}</a>;

const WAYS = [
  [WarningCircle, 'Something is broken', <>Tell us your device, browser and what you did just before. {outside(ISSUES_URL, 'Report a problem')}</>],
  [PencilSimple, 'You have an idea', <>Say what you were trying to do; that helps more than a finished design. {outside(ISSUES_URL, 'Suggest something')}</>],
  [LockSimple, 'You found a security problem', <>Please do not post it in public. {outside(`${REPO_URL}/security`, 'Report it privately')}</>],
  [MagnifyingGlass, 'You need an answer now', <>Most questions are in the <Link to="/help">help centre</Link>.</>],
];

export default function Contact() {
  return (
    <Page title="Tell us what happened" lead="Screenloop is built in the open, so questions and reports go through GitHub.">
      <Section>
        <div className="rows">
          {WAYS.map(([Icon, title, text]) => (
            <Reveal key={title} className="row"><Icon size={30} /><div><h3>{title}</h3></div><div><p>{text}</p></div></Reveal>
          ))}
          <Reveal className="row">
            <Info size={30} />
            <div><h3>Before you post</h3></div>
            <div><p>Leave your invite link out of reports and screenshots. Anyone who has it can join your room.</p></div>
          </Reveal>
        </div>
      </Section>
    </Page>
  );
}
