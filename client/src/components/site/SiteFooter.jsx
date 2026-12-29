// SiteFooter.jsx — links to every page of the website
import React from 'react';
import { Link } from 'react-router-dom';
import LogoBrand from '../ui/LogoBrand';
import { REPO_URL } from '../../data/links';

const GROUPS = [
  ['Watch and meet', [['/', 'Start a watch room'], ['/meet', 'Video calls'], ['/how-it-works', 'How it works'], ['/devices', 'Phones, tablets and TVs'], ['/features', 'Features']]],
  ['Help', [['/help', 'Help centre'], ['/help#sound', 'Sound and picture problems'], ['/contact', 'Contact'], ['/accessibility', 'Accessibility']]],
  ['Project', [['/about', 'About'], ['/changelog', 'What’s new'], ['/roadmap', 'Roadmap'], ['/security', 'Security'], ['/privacy', 'Privacy'], ['/terms', 'Terms']]],
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-about">
          <Link to="/" className="logo" aria-label="Screenloop home"><LogoBrand /></Link>
          <p>Watch films together and talk face to face, in the browser. Free and open source.</p>
        </div>
        {GROUPS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>{links.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="wrap footer-end">
        <span>© {new Date().getFullYear()} Screenloop, made by <a href="https://github.com/Himanshusingh204" target="_blank" rel="noreferrer">Himanshu</a></span>
        <a href={REPO_URL} target="_blank" rel="noreferrer">Source code on GitHub (MIT)</a>
      </div>
    </footer>
  );
}
