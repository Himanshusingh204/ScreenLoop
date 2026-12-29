# System design

## Requirements
**Functional:** zero-account rooms; watch party (1 host → N viewers) and Meet (N↔N); encrypted chat; opt-in on-device captions/recap.
**Non-functional:** ephemeral state OK (a room may end if its node dies); join in < 3 s p95; no media or chat plaintext on any server we operate when the link carries the key; degrade gracefully (SFU down → P2P mesh).

## Architecture
```mermaid
flowchart LR
  B[Browsers] -->|HTTPS| C[CDN<br/>static website]
  B <-->|WSS| LB[Load balancer<br/>hash on room id]
  LB <--> N1[Signaling node 1]
  LB <--> N2[Signaling node 2]
  LB <--> N3[Signaling node N]
  N1 <--> R[(Redis<br/>pub/sub only)]
  N2 <--> R
  N3 <--> R
  B <==>|WebRTC| L[LiveKit cluster<br/>encrypted frames in watch rooms]
  N1 -->|remove a participant| L
  B -.->|caption model, once| H[Hugging Face CDN]
```
- **Signaling is stateless across rooms but stateful within one:** a room lives in one node's memory. The LB hashes on `?room=` so all of a room's sockets reach the same node; Redis relays broadcasts so a stray socket on another node cannot split a room.
- **Authorization is server-side and socket-bound:** LiveKit tokens are issued over the authenticated socket (membership + PIN already enforced), identity = socket id, publish only for the recorded host.
- **Media never touches signaling.** Watch rooms: host uploads once to the SFU (simulcast/dynacast), E2EE frames. Meet: SFU when `VITE_MEET_SFU=true`, mesh fallback.
- **Captions run on the viewer's device**, so cost per user is zero and audio stays private.

## Networking
| Path | Protocol / port | Notes |
|---|---|---|
| Signaling | WSS 443 (WebSocket first, long-polling fallback) | Heartbeats keep silent rooms alive; the client re-joins by itself and a host reclaims the room with a secret token |
| Media, normal | WebRTC over UDP to the SFU (7882) | Congestion control and simulcast pick the picture size per viewer |
| Media, UDP blocked | WebRTC over TCP to the SFU (7881) | For networks that allow TCP but not UDP, put LiveKit's TURN/TLS on 443 |
| Media, no SFU | Peer to peer: STUN first, then TURN | `TURN_URLS` + `TURN_SECRET`: HMAC credential per socket, valid 12 h, sent only after the PIN check |

How a watch room picks its media path:

```mermaid
flowchart TD
  A[Joined the room] --> B{LiveKit token and<br/>connection OK?}
  B -->|yes| C[LiveKit over UDP 7882]
  C -.->|UDP blocked| D[LiveKit over TCP 7881]
  B -->|no| E[Peer to peer via STUN]
  E -.->|no direct route| F[TURN relay, if configured]
```

When only one viewer cannot reach LiveKit (common on mobile networks), the others stay on it and the host sends that viewer a direct stream:

```mermaid
sequenceDiagram
  participant V as Viewer's phone
  participant S as Signaling server
  participant H as Host
  V->>V: LiveKit connection fails
  V->>S: webrtc:need-offer
  S->>S: member of this room? within rate limit?
  S->>H: webrtc:need-offer (viewer id)
  H->>S: webrtc:offer (same capture as the LiveKit share)
  S->>V: webrtc:offer
  V->>H: answer and ICE, then the film flows directly or through TURN
```

Calls work the same way without a host: whoever loses the media server connects directly to each participant. The lower socket id makes the offer; a higher one asks for it with `meet:signal {needOffer}`.

## Data model
All state is in one signaling node's memory; there is no database. A room is deleted when its host ends it, the last person leaves, or it is idle past its TTL.

```mermaid
erDiagram
  ROOM ||--|{ PARTICIPANT : contains
  ROOM ||--o{ CHAT_RECORD : "owns (id and author only)"
  MEET ||--|{ MEET_PARTICIPANT : contains
  ROOM { string id PK
         string hostId FK
         string pinHash "optional"
         bool hostOnlyControls }
  PARTICIPANT { string socketId PK
                string name
                bool isHost }
  CHAT_RECORD { string msgId PK
                string socketId FK
                string roomId FK
                int timestamp }
  MEET { string id PK }
  MEET_PARTICIPANT { string socketId PK
                     string name
                     bool micOn
                     bool cameraOn }
```

- **Identity follows the connection.** The media identity is the socket id, so a client asks for a media token only after the server confirms the join, and asks again when a dropped connection returns with a new id. A watch-room host keeps the old media session, because replacing it would end the share.
- **Leaving is acknowledged.** Socket.IO discards an event that is followed at once by a disconnect, so "Stop Room" waits for the server's reply (2 s at most).
- **Docker Desktop is not a media benchmark.** Its UDP relay added 200-860 ms here and froze video; the same build over TCP ran at 1 ms and a steady 30 fps.

## Capacity (estimates; only the first row is measured)
| Quantity | Number | Basis |
|---|---|---|
| One Node process | 500 sockets, 2,500 chat deliveries/s, p95 372 ms, 157 MB, ~0.3 core | Measured (`loadtest/README.md`, generator on same machine) |
| Sockets per node (planning) | ~1,500 at 1 msg/s/client; far more at real chat rates | Extrapolated from ~0.3 core per 500 |
| 1 M concurrent users, rooms of ~5 | ~200 k rooms; ~700 nodes at the pessimistic 1 msg/s/client rate, ~100 at 0.1 msg/s | Estimate |
| **Media bandwidth (the real wall)** | 1 M viewers × ~3 Mbps ≈ **3 Tbps egress** | Estimate: signaling is cheap, media is not |

Conclusion: scale signaling with commodity nodes; the cost and engineering limit is SFU egress, so use a multi-region LiveKit deployment (or LiveKit Cloud), regional TURN on 443, and keep P2P as the free fallback. Do not quote "supports millions" until a multi-node load test at that scale has been run.

## Failure modes
| Failure | Behavior |
|---|---|
| Signaling node dies | Its rooms end; clients auto-reconnect and recreate/rejoin (LB rehashes). Accepted: rooms are ephemeral. |
| Redis down | Node keeps serving local sockets; cross-node relay resumes on reconnect. |
| SFU down | Watch: P2P fallback with a toast (and the E2EE indicator is cleared). Meet: automatic mesh fallback; verified live. |
| Host refreshes or drops | The next person becomes host; the original host takes the room back on return, unless they handed it over. |
| Host changes | LiveKit reconnects with a new token (new publish rights) and the latest rotated key, never the original fragment key. |
| Share clicked before SFU ready | Waits (up to 15 s) instead of silently choosing P2P. |
| Hostile client | Rate limits, caps, size limits, server-side authz; see `THREAT_MODEL.md`. |
| Probe without Origin header | `/health`, `/healthz`, `/metrics` exempt from CORS (found by running the manifests). |

## Operability
- `/healthz` (liveness/readiness), `/metrics` (Prometheus: `rooms_active`, `meets_active`, `sockets_connected`, `token_requests_total` + process metrics; bearer token optional).
- Graceful shutdown tells clients to reconnect; k8s `terminationGracePeriodSeconds: 15`.
- Suggested SLOs: signaling availability 99.9 %, join p95 < 3 s, chat fan-out p95 < 500 ms at ≤ 60 % CPU, alert on `sockets_connected` per node > planned ceiling and on 5xx.
- Config is env-only (`TRUST_PROXY`, `REDIS_URL`, `MAX_*`, `METRICS_TOKEN`, `LIVEKIT_URL` vs `LIVEKIT_API_URL`).

## Key decisions
| Decision | Alternative | Why / cost |
|---|---|---|
| Room-affinity routing + Redis relay | Room registry in Redis | The registry is synchronous and used by ~740 lines of handlers; affinity preserves behavior. Cost: a node loss ends its rooms. |
| Token over socket | Open HTTP endpoint | Removes a multi-node PIN bypass, enables server-decided publish rights and un-spoofable identity. |
| E2EE key bound to URL fragment | Server-held keys | Operator cannot read media; cost: link without `#key` is unusable. |
| On-device ASR | Cloud ASR | Privacy and zero marginal cost; cost: per-viewer CPU/GPU and a one-time model download. |
| Opt-in SFU for Meet | Always SFU | Safe rollout; fallback to the existing mesh. |

## Why an SFU, and what it costs
- Mesh: the host uploads one stream per viewer, which breaks down at a handful of peers and fails behind symmetric NAT without TURN. SFU: the host uploads once and the SFU forwards, with simulcast layers so a slow viewer drops to a lower resolution without affecting others.
- Cinema preset: stereo Opus at 48 kHz with echo cancellation, noise suppression and AGC off (`client/src/utils/audioPresets.js`).
- Cost: LiveKit Cloud's free tier and a small self-hosted VPS both cover small friend groups; check current pricing before relying on a number. Egress is the real cost at scale (see Capacity).
