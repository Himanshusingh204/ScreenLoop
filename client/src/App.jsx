// App.jsx — routes, page titles and scroll handling
import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LoaderPage } from './components/ui/Loader';
import Home from './pages/site/Home';
import NotFound from './pages/site/NotFound';

const Room = lazy(() => import('./pages/Room'));
const MeetRoom = lazy(() => import('./pages/MeetRoom'));

const SITE_PAGES = [
  ['/how-it-works', 'How it works', lazy(() => import('./pages/site/HowItWorks'))],
  ['/devices', 'Phones, tablets and TVs', lazy(() => import('./pages/site/Devices'))],
  ['/features', 'Features', lazy(() => import('./pages/site/Features'))],
  ['/meet', 'Video calls', lazy(() => import('./pages/site/MeetLanding'))],
  ['/security', 'Security', lazy(() => import('./pages/site/Security'))],
  ['/about', 'About', lazy(() => import('./pages/site/About'))],
  ['/help', 'Help', lazy(() => import('./pages/site/Help'))],
  ['/contact', 'Contact', lazy(() => import('./pages/site/Contact'))],
  ['/accessibility', 'Accessibility', lazy(() => import('./pages/site/Accessibility'))],
  ['/changelog', 'What’s new', lazy(() => import('./pages/site/Changelog'))],
  ['/roadmap', 'Roadmap', lazy(() => import('./pages/site/Roadmap'))],
  ['/privacy', 'Privacy', lazy(() => import('./pages/site/Privacy'))],
  ['/terms', 'Terms', lazy(() => import('./pages/site/Terms'))],
];

function titleFor(path) {
  if (path.startsWith('/room/')) return 'Watch room';
  if (path.startsWith('/meet/')) return 'Video call';
  return SITE_PAGES.find(([p]) => p === path)?.[1];
}

// Each page gets its own title and canonical link; index.html only describes the home page
function PageMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/';
    const title = titleFor(path);
    document.title = title ? `${title} | Screenloop` : 'Screenloop | Watch films together in your browser';
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `https://screen-loop.vercel.app${path}`);
  }, [pathname]);
  return null;
}

// Rendered inside Suspense, so it runs once the page is there and its #section can be found
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (pathname.startsWith('/room/')) return; // there the hash is the encryption key
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
  return null;
}

// The key gives every page its own boundary: one broken page must not take the next one with it
const routed = (path, Component) => <Route key={path} path={path} element={<ErrorBoundary key={path}><Component /><ScrollManager /></ErrorBoundary>} />;

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <PageMeta />
          <Suspense fallback={<LoaderPage text="Loading…" />}>
            <Routes>
              {routed('/', Home)}
              {routed('/room/:roomId', Room)}
              {routed('/meet/:meetId', MeetRoom)}
              {SITE_PAGES.map(([path, , Component]) => routed(path, Component))}
              {routed('*', NotFound)}
            </Routes>
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}
