# Verification log

Environment: Windows 11, Chrome (headless, fake camera/mic), LiveKit v1.13.11 in Docker, Node 25. Scripts: `e2e/`. Nothing here was run on a phone, Firefox/Safari, or on more than one machine.

## Live (real browser + real LiveKit)
| Claim | Result |
|---|---|
| Meet on the SFU: 3 tabs each decode 3 tiles | PASS; LiveKit lists 3 participants with 2 tracks each; 2 after one leaves |
| SFU unavailable: Meet falls back to the mesh | PASS after fixing a join-order race the first run exposed (was 1/2/2 tiles, now 3/3/3) |
| Watch-room frames are end-to-end encrypted | PASS: keyed viewers decode; a viewer without the `#key` decodes 0 frames |
| Only the host can publish | PASS: LiveKit reports 1 publisher; viewers `canPublish=false` |
| LiveKit identity = signaling socket id | PASS |
| Kick: key rotates, remaining viewer keeps decoding | PASS |
| Kicked user removed from the SFU by the server | PASS |
| Late joiner (URL key only) receives the current key | PASS |
| Same suite through nginx + 3 Docker signaling nodes + Redis + LiveKit | PASS |
| Captions on the E2EE-decrypted SFU stream | PASS (below) |
| 1,500 sockets / 300 rooms through nginx + 3 nodes + Redis | PASS: 100% delivered, p95 602 ms (`loadtest/README.md`) |
| Kick with opt-in ban blocks rejoin; plain kick allows it | Unit |

## Every control (`e2e/controls.js`, 2026-12-23)
Real Chrome tabs click each control and check the effect on the *other* side.
| Suite | Peer to peer | SFU |
|---|---|---|
| Watch room | 55/55 | 57/57 |
| Video Meet | 21/21 | 22/22 |

The production build, served by `client/nginx.conf` with its Content-Security-Policy, passed the same watch-room suite (55/56; the one miss was a console line from the test cutting the connection, now ignored).

The SFU runs used LiveKit over TCP, because Docker Desktop's UDP relay on the test machine added 200-860 ms and froze video. Layout was checked at 320, 390, 820, 844x390 and 1366 px. TURN credentials are unit-tested only; no live relay was used.

## After the redesign (2026-12-30)
| Suite | Result |
|---|---|
| Server / client unit tests | 196/196, 103/103 |
| Every control, peer to peer | 76/76 |
| Every control, SFU, production build with the headers of `client/nginx.conf` | 77/77 |
| `e2e/blocked.js`: one viewer and one caller cannot reach LiveKit | 7/7: both see the picture and are seen |
| `npm run dev:phone` over https on the Wi-Fi address (Chrome, phone size) | Joins a room |

## Bugs that only live testing found
1. `docker-compose.yml` could never start LiveKit (`LIVEKIT_KEYS` needs `key: secret` with a space); also handed browsers an unreachable container hostname.
2. Meet mesh fallback missed peers depending on join order.
3. Clicking **Share** before the SFU connected silently used P2P (no SFU, no E2EE) for the whole session.
4. `/healthz` and `/metrics` returned 500 in production because CORS rejected requests with no `Origin` (every LB/k8s probe).
5. nginx `events {}` capped the load balancer at ~256 users; the Dockerfile HEALTHCHECK could never pass (IPv6 `localhost`); server prod dependencies had 1 critical + 5 high advisories (now 0).
6. The `e2e` run showed per-IP limits keyed on the proxy address (fixed earlier) and, with the independent review, a multi-node PIN bypass.
7. "Stop Room" sometimes left the room open: the event was discarded because the disconnect followed it at once.
8. Meet requested its SFU token before its join was accepted, and so always fell back to the mesh.

## Caption benchmark (see `docs/AI_EVAL.md`)
4 synthetic clips (3 voices, WebGPU and WASM, one noisy): pooled WER 16.4 %. Shows the pipeline works on both backends; not a general accuracy claim.

## Not verified
`deploy/docker-compose.prod.yml` has not been started on a server (its Compose and Caddy files validate). No relayed (TURN) connection was tried. A call moving to direct connections half-way was not triggered.

Firefox/Safari/mobile; real network loss/latency; Kubernetes manifests (compose and nginx were run, `deploy/k8s/` was not); more than 3 nodes; the 1 M-user design target.
