import React from 'react';
import { Page, Section } from '../../components/site/Page';
import { Reveal } from '../../components/site/motion';
import { Check } from '../../components/icons';
import { RELEASES } from '../../data/changelog';

export default function Changelog() {
  return (
    <Page title="What’s new" lead="Nothing to install. You always get the latest version when you open the page.">
      <Section>
        {RELEASES.map((release) => (
          <Reveal key={release.version} as="article" className="release">
            <div>
              <h2>{release.version}</h2>
              <time>{release.date}</time>
              <span className="tag">{release.tag}</span>
            </div>
            <div>
              <p className="summary">{release.summary}</p>
              <ul className="ticks">
                {release.items.map((item) => <li key={item}><Check size={18} weight="bold" /><span>{item}</span></li>)}
              </ul>
            </div>
          </Reveal>
        ))}
      </Section>
    </Page>
  );
}
