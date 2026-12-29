import React from 'react';
import { Link } from 'react-router-dom';
import { Page, Section } from '../../components/site/Page';
import { ISSUES_URL } from '../../data/links';

export default function Accessibility() {
  return (
    <Page title="Film night is for everyone" lead="We aim for WCAG 2.1 level AA. It has not been audited by an outside party, so please tell us where we fall short.">
      <Section>
        <div className="prose">
          <section>
            <h2>What helps today</h2>
            <ul>
              <li><strong>Captions</strong> made live on your own device, with an English translation if you want it.</li>
              <li><strong>Described audio</strong>: the host can narrate, and each viewer chooses to hear it.</li>
              <li><strong>Keyboard</strong>: every control can be reached with Tab. The <Link to="/help#shortcuts">shortcuts</Link> are F, M, P and Esc.</li>
              <li><strong>Screen readers</strong>: buttons have names, and chat and notices are announced.</li>
              <li><strong>Less motion</strong>: if your device asks for reduced motion, animations are switched off.</li>
              <li><strong>Light and dark</strong> themes, and pages that work when you zoom in.</li>
            </ul>
          </section>
          <section>
            <h2>What does not work yet</h2>
            <ul>
              <li>Drawing on the film needs a mouse, pen or finger.</li>
              <li>Drawings and the host’s pointer are not described to screen readers.</li>
              <li>Captions can be wrong, and need a fairly recent device.</li>
            </ul>
          </section>
          <section>
            <h2>Something in your way?</h2>
            <p><a href={ISSUES_URL} target="_blank" rel="noreferrer">Report it on GitHub</a> with the name of any assistive technology you use.</p>
          </section>
        </div>
      </Section>
    </Page>
  );
}
