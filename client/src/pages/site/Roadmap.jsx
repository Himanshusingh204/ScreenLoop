import React from 'react';
import { Link } from 'react-router-dom';
import { Page, Section } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';
import { Check, PencilSimple } from '../../components/icons';
import { ROADMAP_PHASES } from '../../data/roadmap';

export default function Roadmap() {
  return (
    <Page title="Done, and still to do" lead={<>Missing something? <Link to="/contact">Suggest it</Link>.</>}>
      <Section>
        <div className="roadmap">
          {ROADMAP_PHASES.map((phase) => (
            <Reveal key={phase.id} as="section">
              <h2>{phase.title}</h2>
              <p>{phase.tagline}</p>
              <ul className="ticks">
                {phase.items.map(({ title, status }) => (
                  <li key={title} className={status}>
                    {status === 'done' ? <Check size={18} weight="bold" aria-label="Done" /> : <PencilSimple size={18} aria-label="Planned" />}
                    <span>{title}{status !== 'done' && <strong> (planned)</strong>}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </Section>
    </Page>
  );
}
