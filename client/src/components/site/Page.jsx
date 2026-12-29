// Page.jsx — frame and building blocks shared by every page of the website
import React from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { Reveal, RisingText } from './motion';
import { ArrowRight, Plus } from '../icons';
import { useLaunchRoom } from '../../hooks/useLaunchRoom';

export function Page({ title, lead, actions, children }) {
  return (
    <div className="page">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="page-main">
        {title && (
          <header className="page-hero wrap">
            <h1><RisingText text={title} /></h1>
            {lead && <p className="lead">{lead}</p>}
            {actions && <div className="actions">{actions}</div>}
          </header>
        )}
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function Section({ title, lead, children, ...props }) {
  return (
    <section className="section wrap" {...props}>
      {title && (
        <Reveal className="section-head">
          <h2>{title}</h2>
          {lead && <p>{lead}</p>}
        </Reveal>
      )}
      {children}
    </section>
  );
}

export function Shot({ src, alt, caption, phone = false, eager = false }) {
  const [width, height] = phone ? [780, 1688] : [1360, 800];
  return (
    <figure className={`shot ${phone ? 'phone' : ''}`}>
      <img src={`/images/${src}.jpg`} alt={alt} width={width} height={height} loading={eager ? 'eager' : 'lazy'} decoding="async" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** On phones each row becomes a small block, with the column name in front of every value. */
export function DataTable({ label, head, rows }) {
  return (
    <Reveal className="data-table">
      <table>
        <caption className="sr-only">{label}</caption>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {cells.map((cell, i) => <td key={head[i + 1]} data-label={head[i + 1]}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Reveal>
  );
}

/** Native <details>: works with the keyboard, find-in-page and screen readers without extra code. */
export function Questions({ items }) {
  return (
    <div className="faq">
      {items.map(({ q, a }) => (
        <details key={q}>
          <summary>{q}<Plus size={20} weight="bold" aria-hidden="true" /></summary>
          <div className="answer">{a}</div>
        </details>
      ))}
    </div>
  );
}

export function LaunchButton({ children = 'Start a watch room', className = 'btn btn-primary btn-lg' }) {
  const { launch, launching, error } = useLaunchRoom();
  return (
    <>
      <button type="button" className={className} onClick={() => launch()} disabled={launching}>
        {launching ? 'Opening…' : children} <ArrowRight size={18} weight="bold" className="btn-arrow" />
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  );
}

export function Closing({ title = 'Pick a film. Send the link.', text = 'Rooms are free, need no account and close when you do.', children }) {
  return (
    <Section>
      <Reveal className="closing">
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <div>{children || <LaunchButton className="btn btn-lg" />}</div>
      </Reveal>
    </Section>
  );
}
