// SiteHeader.jsx — navigation for the website; a full-screen menu on phones
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { List, X } from '../icons';
import { ThemeSelector } from '../ui/ThemeSelector';
import LogoBrand from '../ui/LogoBrand';
import { LaunchButton } from './Page';

const LINKS = [
  ['/how-it-works', 'How it works'],
  ['/features', 'Features'],
  ['/meet', 'Video calls'],
  ['/security', 'Security'],
  ['/help', 'Help'],
];

export function SiteHeader() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.body.style.overflow = 'hidden'; // the page behind the menu stays put
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const links = LINKS.map(([to, label], i) => (
    <Link key={to} to={to} style={{ '--i': i }} aria-current={pathname === to ? 'page' : undefined} onClick={() => setOpen(false)}>
      {label}
    </Link>
  ));

  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="wrap">
        <Link to="/" className="logo" aria-label="Screenloop home"><LogoBrand /></Link>
        <nav className="site-nav" aria-label="Main">{links}</nav>
        <div className="site-actions">
          <ThemeSelector />
          <LaunchButton className="btn btn-primary btn-sm">Start a room</LaunchButton>
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setOpen(!open)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            {open ? <X key="x" size={24} /> : <List key="list" size={24} />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="mobile-nav" aria-label="Menu">
          {links}
          <LaunchButton />
        </nav>
      )}
    </header>
  );
}
