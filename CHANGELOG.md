# Changelog

All notable changes to the **ScreenLoop** platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased] - Upcoming

### Redesign and phones (December 2026)

- New design for the website, watch rooms and calls; new pages "How it works" and "Phones, tablets and TVs"; one self-hosted font, no Google Fonts.
- Phones: camera hosting with front/back switch, film above chat (beside it in landscape), data saver, muted start with "Tap for sound", immediate reconnect after unlocking.
- One participant who cannot reach the media server no longer loses the picture: the host streams to them directly, and call participants connect to them directly.
- A call carries on directly between browsers if the media server drops out half-way.
- Fixed: a removed person was put back in the room by their next reconnect; the film was cropped in short, wide windows; Safari recordings had the wrong file type.
- Self-hosting with HTTPS (Caddy), LiveKit and a TURN relay: `deploy/docker-compose.prod.yml`. `npm run dev:phone` serves https on the local network.
- Client folders: `components/{room,meet,site,ui}`, `pages/site`, five stylesheets. `@livekit/components-*` removed.

### Removed

- Consolidated docs: dropped the unimplemented auth and database proposals, the file-structure guide, the SFU design note and the master-plan files. Their live content moved into `ARCHITECTURE.md` and `docs/SYSTEM_DESIGN.md`.
- The unused home-page background image (2 MB).

### Added

- `e2e/controls.js` clicks every room and Meet control on both media paths; server tests for host-only actions, host recovery and abuse limits.
- Short-lived TURN credentials (`TURN_URLS`, `TURN_SECRET`) issued by the signaling server.
- Host recovery: refresh or a dropped connection no longer costs the host the room. "Stop Room" ends it for everyone.
- Meet: camera preview and device switching that work, stopping a screen share, joining without devices, floating reactions, unread badge.
- Described-audio track: the host can publish a narration mic track through the SFU; viewers opt in with the "DA" control-bar button. SFU only (no P2P fallback), not yet tested in a real browser.
- **On-device live captions** (`CC` in watch rooms): Whisper in a Web Worker (WebGPU, WASM fallback), optional English translation, downloadable extractive recap. No audio or transcript leaves the device.
- **Media-frame end-to-end encryption** for watch rooms (LiveKit `ExternalE2EEKeyProvider`, key from the URL `#fragment`), with per-recipient key rotation when the host removes someone (ECDH P-256 + HKDF salted with the room key + AES-GCM, epoch-ordered).
- **Video Meet on the LiveKit SFU** (opt-in `VITE_MEET_SFU=true`) with automatic P2P mesh fallback.
- **Scale-out**: optional Redis Socket.IO adapter (`REDIS_URL`), room-affinity load balancing, `/healthz`, Prometheus `/metrics` (optional `METRICS_TOKEN`), nginx / docker-compose / Kubernetes manifests, Socket.IO load test with published baseline.
- **Live verification suite** (`e2e/`) driving real Chrome against a real LiveKit server; `docs/THREAT_MODEL.md`, `SYSTEM_DESIGN.md`, `VERIFICATION.md`, `AI_EVAL.md`, `CASE_STUDY.md`.
- CI: dependency audit and a 3-node compose smoke test.
- Server-side validation of playback, pointer, reaction and annotation payloads (also fixes live annotations being silently dropped: the client sends one stroke segment, the old check required an array).
- Opt-in "kick and block rejoin"; `deploy/k8s/check.py` static manifest check; multi-node load test (1,500 clients, 100% delivered).

### Changed
- One-row control bar with Reactions and More menus; layouts for phones, landscape phones and tablets.
- `MAX_IP_CONNECTIONS` defaults to 50 (was 5, which locked out shared networks).
- Avatars are local; names are no longer sent to a third-party avatar service. Stricter Content-Security-Policy.
- **LiveKit tokens are issued over the authenticated socket (`sfu:token`)**; the open `POST /api/token` endpoint was removed. Identity is the socket id, only the server-recorded host can publish, and kicked users are removed from the SFU.
- LiveKit rooms are namespaced `w:<id>` / `m:<id>`; Meet Socket.IO rooms are namespaced `meet:<id>`.
- Clicking Share while the SFU is still connecting now waits instead of silently falling back to P2P.
- Dependency updates (`npm audit fix`): server 1 critical + 5 high advisories and client 3 high advisories resolved.

### Fixed
- Pause was inverted; mute, volume, boost and quality did nothing on the SFU; the host saw a blank preview; the PIN set on Home was not applied; ending a share from the browser's bar left viewers on a frozen frame; rooms expired during long films.
- Chat never falls back to plain text when encryption fails; long encrypted messages are no longer dropped.
- Per-IP limits collapsed to one bucket behind a load balancer; they now use the rightmost `X-Forwarded-For` hop when `TRUST_PROXY=true` (nginx overwrites the header).
- Multi-node: PIN could be bypassed via the token endpoint, and a same-named "shadow" room could be created on another node; sockets are now bound to their room.
- `docker-compose.yml` could never start LiveKit (key format) and handed browsers an unreachable hostname.
- nginx `events {}` capped the load balancer at ~256 users and the server Dockerfile HEALTHCHECK could never pass (IPv6 `localhost`).
- `/healthz`, `/health`, `/metrics` returned 500 in production for requests without an `Origin` header.
- Meet mesh fallback missed peers depending on join order; the "end-to-end encrypted" indicator no longer stays up after a fall back to P2P.
- Captions: a single bad audio window no longer stops captions; unsupported browsers fail cleanly instead of crashing the page.

### Accessibility
- `ConfirmModal` traps and restores focus, closes on Escape, and is labelled/described for screen readers.

### Known limitations
- A plain kick is not a ban (the link is the credential); the host can now opt in to blocking rejoin for the room's lifetime (keyed like the other abuse limits, so people behind one NAT may be blocked too). Meet is not frame-encrypted.
- `deploy/k8s/` has not been applied to a cluster. Caption accuracy is measured on one clean synthetic clip only.

### Planned
- Chat message search & filter (see `client/src/data/roadmap.js`).
- Audio description track support.

---

## [1.5.0] - 2026-08-29

### Added
- Dedicated **Google Meet Video Call Master Plan** (`VIDEO_CALL_MASTER_PLAN.md`, since removed) with comprehensive UX/UI blueprints and WebRTC signaling contracts.
- Automated **CodeQL static security analysis** workflow (`.github/workflows/codeql.yml`).
- Repository community standards: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, and `CHANGELOG.md`.
- Structured GitHub Issue Forms for bug reports and feature proposals (`.github/ISSUE_TEMPLATE/`).
- Automated dependency update configuration via `.github/dependabot.yml`.
- Turnkey deployment configurations for Vercel (`vercel.json`) and Render (`render.yaml`).
- Central architecture notes.

### Changed
- **Navbar Update**: Replaced `Security` in primary header navigation (`SiteHeader.jsx`) with `Video Meet` (`/meet`). Retained Security documentation link in `SiteFooter.jsx`.
- **Content Security Policy (CSP)**: Added `worker-src 'self' blob:` and `script-src blob:` directives to allow in-memory PWA and canvas background workers without CSP violations.
- **Render Build Compatibility**: Added explicit build command and `/health` health check path to `server/package.json` and `render.yaml`.

---

## [1.4.0] - 2026-08-20

### Added
- New informational and discovery pages: `/contact`, `/roadmap`, `/changelog`, and `/accessibility`.
- Universal `SiteHeader` and `SiteFooter` navigation across all informational routes.
- Screen recording hook (`useScreenRecording.js`) for capturing stream sessions locally.
- Route error boundary component (`RouteErrorBoundary.jsx`) for fault-tolerant page rendering.

---

## [1.3.0] - 2026-08-20

### Added
- Recent rooms local history on home page (last 10 rooms stored privately in `localStorage`).
- Automatic URL linkification in chat messages (`linkify.js`).
- One-click copy button on chat messages.
- Live character counter on participant join name field.
- Host instructions badge in the share modal.

---

## [1.2.0] - 2026-08-19

### Added
- Reconnection resilience: auto-rejoin PIN-protected rooms after brief network blips.
- Visual toast notification system for signaling errors, connection drops, and participant events.
- Screen Wake Lock API integration (`useWakeLock.js`) to keep displays awake during movies.
- Consistent avatar gender generator (`dicebear`) for hosts and viewers.

---

## [1.1.0] - 2026-08-18

### Security & Hardening
- WebRTC signaling validation: messages restricted strictly to authorized same-room peers.
- Leaky-bucket and sliding-window rate limiting on room creation and socket connection floods (`rateLimiter.js`).
- PIN protection brute-force rate limiter.
- Express security middleware: stripped `X-Powered-By`, enforced `X-Content-Type-Options: nosniff`.
- Global client error boundary (`ErrorBoundary.jsx`) and custom 404 page (`NotFound.jsx`).

---

## [1.0.0] - 2026-08-17

### Initial Release
- Peer-to-peer screen sharing up to 1080p60 via WebRTC mesh topology.
- Cinema-quality audio pass-through with voice suppression filters disabled.
- Web Audio API dialogue volume booster (`audioBooster.js`).
- Client-side AES-256-GCM encrypted chat via Web Crypto API with URL hash fragment key storage (`#key`).
- Live drawing canvas and synchronized laser pointer overlay (`AnnotationCanvas.jsx`).
- Real-time WebRTC telemetry diagnostics HUD (FPS, bitrate, packet loss, RTT).
- Complete informational pages: `/features`, `/security`, `/about`, `/help`, `/privacy`, `/terms`.
