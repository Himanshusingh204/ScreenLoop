<div align="center">

<img src="client/public/logo.svg" alt="" width="76" height="76" />

# Screenloop

**Watch films together and hold video calls in the browser. No account, no install.**

[Live site](https://screen-loop.vercel.app) · [Architecture](ARCHITECTURE.md) · [System design](docs/SYSTEM_DESIGN.md) · [Threat model](docs/THREAT_MODEL.md) · [Deployment](DEPLOYMENT.md)

[![CI](https://github.com/Himanshusingh204/ScreenLoop/actions/workflows/ci.yml/badge.svg)](https://github.com/Himanshusingh204/ScreenLoop/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Himanshusingh204/ScreenLoop/actions/workflows/codeql.yml/badge.svg)](https://github.com/Himanshusingh204/ScreenLoop/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-6366F1)](LICENSE)

<img src="docs/images/watch-room.jpg" alt="A watch room: the shared film on the left, encrypted chat on the right, playback controls below" width="900" />

</div>

## What it does

- **Watch room:** the host shares a tab, window or screen with its sound. Everyone else opens a link and watches, on a phone or a computer.
- **Video Meet:** a group call with camera, microphone, screen share, chat, reactions and raised hands.

Rooms live in server memory and disappear when they end. There are no accounts and no database.

## Screenshots

| Home | Video Meet |
|---|---|
| <img src="docs/images/home.jpg" alt="Home page with the create-room form" width="440" /> | <img src="docs/images/meet.jpg" alt="A call with four people, one sharing a screen and one with a raised hand" width="440" /> |

<details>
<summary>On a phone</summary>
<br />
<img src="docs/images/watch-room-phone.jpg" alt="The watch room on a phone, with every control in one row" width="260" />
</details>

## Features

| Area | Included |
|---|---|
| Picture and sound | 1440p, 1080p and 720p presets, stereo film sound without speech filters, volume boost, audio-only mode, picture in picture |
| Together | Shared pause and resume, chat with edit and delete, reactions, laser pointer, drawing on the screen |
| Phones | Film on top with chat below, camera hosting with front and back switch, data saver, quick reconnect after unlocking |
| Host tools | Room PIN, host-only controls, remove or block someone, hand over the room, end it for everyone, record to your own device |
| Accessibility | Live captions with optional English translation, described-audio track, keyboard shortcuts, light and dark themes |
| Recovery | Dropped connections re-join by themselves; a host who refreshes gets the room back |

Captions run on the viewer's device, so no audio is sent to a caption service. Phones can watch but cannot share a screen, because mobile browsers do not allow it.

## Architecture

Signaling (who is in the room, chat, controls) and media (picture and sound) travel separately. The signaling server never carries media.

```mermaid
flowchart TB
  H[Host browser] <-->|WebSocket: join, chat, controls| S[Signaling server<br/>Node.js + Socket.IO]
  V[Viewer browsers] <-->|WebSocket| S
  H ==>|WebRTC: one upload| L[LiveKit media server]
  L ==>|WebRTC: one copy each| V
  H -.->|fallback: direct WebRTC| V
  S -->|remove a participant| L
  S <-.->|optional, several nodes| R[(Redis)]
```

| Layer | Technology |
|---|---|
| Client | React 18, Vite, React Router 7, plain CSS with design tokens |
| Signaling | Node.js, Express, Socket.IO, optional Redis adapter |
| Media | WebRTC through LiveKit, or peer to peer |
| Cryptography | Web Crypto (AES-256-GCM, ECDH P-256, HKDF), LiveKit frame encryption |
| Captions | Whisper in a Web Worker (WebGPU or WebAssembly) |
| Operations | Docker Compose, nginx, Kubernetes manifests, Prometheus metrics, GitHub Actions |

### How someone joins a watch room

```mermaid
sequenceDiagram
  participant V as Viewer
  participant S as Signaling server
  participant L as LiveKit
  V->>S: join (room, name, PIN)
  S->>S: check PIN, limits and capacity
  S-->>V: joined + short-lived relay credentials
  V->>S: request media token
  S-->>V: token bound to this connection
  V->>L: connect
  L-->>V: encrypted picture and sound
  Note over V: decrypted with the key from the link
```

If LiveKit is not configured or cannot be reached, the host connects to each viewer directly.

### Networking

| Traffic | Path |
|---|---|
| Signaling | WebSocket over TLS (443), long polling as fallback |
| Media | UDP to LiveKit (7882), or TCP (7881) where UDP is blocked |
| Peer to peer | STUN first, then a TURN relay with credentials that expire after 12 hours |

### Scaling

A room lives on one signaling node. A load balancer hashes on the room id so everyone in a room reaches the same node, and Redis relays between nodes. In load tests, 1,500 connections across 3 nodes on one machine received every message (p95 602 ms). Media bandwidth, not signaling, is the real cost at scale. See [System design](docs/SYSTEM_DESIGN.md) for capacity estimates, failure modes and trade-offs.

## Security

| Protection | Watch room, LiveKit | Watch room, peer to peer | Video Meet |
|---|---|---|---|
| Media encrypted in transit | Yes | Yes | Yes |
| Media end-to-end encrypted | Yes, with the full link | Direct between browsers | No, when LiveKit is used |
| Chat end-to-end encrypted | Yes, with the full link | Yes, with the full link | No |

- The key sits after the `#` in the link. Browsers never send that part to a server.
- Removing someone changes the media key for everyone who stays.
- Host actions, PIN attempts, message sizes and event rates are checked on the server.
- **The link is the credential.** Anyone with the full link can join, unless you set a PIN or block them.

Read the [threat model](docs/THREAT_MODEL.md) for the known limits, and report problems through [SECURITY.md](SECURITY.md).

## Run it locally

Requires Node.js 20 or newer.

```bash
git clone https://github.com/Himanshusingh204/ScreenLoop.git
cd ScreenLoop

# terminal 1: signaling server on :4000
cd server && npm install && npm run dev

# terminal 2: website on :5173
cd client && npm install && npm run dev
```

Open http://localhost:5173, create a room, and open the invite link in a second window. This uses peer-to-peer media. To run LiveKit as well, use `docker compose up`.

To try it on a phone, run `npm run dev:phone` in `client/` instead of `npm run dev` and open the https Wi-Fi address it prints. To host it yourself with HTTPS and a relay, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Configuration

Copy the `.env.example` files. Everything is optional for local use.

| Where | Variable | Purpose |
|---|---|---|
| Client | `VITE_SERVER_URL` | Address of the signaling server |
| Client | `VITE_MEET_SFU` | `true` runs Video Meet through LiveKit |
| Server | `ALLOWED_ORIGIN` | Website addresses allowed to connect |
| Server | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Media server; without it, media is peer to peer |
| Server | `TURN_URLS`, `TURN_SECRET` | Relay for people behind strict firewalls |
| Server | `REDIS_URL` | Several signaling nodes |
| Server | `TRUST_PROXY` | `true` only behind your own proxy |
| Server | `METRICS_TOKEN` | Protects `/metrics` |

Limits and the full list are in [DEPLOYMENT.md](DEPLOYMENT.md), along with steps for Vercel, Render and Docker.

## Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>F</kbd> | Fullscreen |
| <kbd>M</kbd> | Mute or unmute the film |
| <kbd>P</kbd> | Picture in picture |
| <kbd>Esc</kbd> | Close a menu or dialog |
| <kbd>Enter</kbd> / <kbd>Shift</kbd>+<kbd>Enter</kbd> | Send a message / new line |

## Tests

```bash
cd server && npm test
cd client && npm test
cd e2e && npm install && node controls.js   # needs Chrome and the app running
```

`e2e/controls.js` opens real Chrome tabs, clicks every room and Meet control, and checks the result on the other person's screen. Results and what has **not** been tested (Safari, Firefox and real phones) are in the [verification log](docs/VERIFICATION.md).

## Project layout

```
client/     website (React)
  src/pages/       Room, MeetRoom, and site/ for the website pages
  src/components/  room/, meet/, site/, ui/, icons/
  src/styles/      tokens, base, site, room, meet
server/     signaling server (Node.js)
e2e/        browser tests and screenshot script
loadtest/   connection load test and results
deploy/     HTTPS self-hosting (Caddy), multi-node Compose, Kubernetes
docs/       system design, threat model, verification, case study
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
