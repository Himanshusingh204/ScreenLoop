# Master plan: make every control work, on every device, safely

Found by reading the code and driving the real app in Chrome at 320, 390, 820, 844x390, 1366 and 1920 px.
Rule for every item: it is done only when a test or the browser suite (`e2e/`) shows it working.

## 1. Broken controls (watch room)
- [x] Pause/resume is inverted, so Pause never pauses; a viewer's own player ignores their click
- [x] PIN typed on Home is never applied: the room is created open
- [x] Host sees a blank stage while sharing through the SFU, so Record has nothing to record
- [x] Mute, volume and boost do nothing for SFU viewers (audio played in a separate element)
- [x] Quality choice ignored on the SFU; "audio only" does nothing for viewers
- [x] Ending the share from the browser's own bar leaves the button stuck and viewers on a frozen frame
- [x] "Stop Room" promises to disconnect everyone but only leaves
- [x] Sidebar toggle does nothing on desktop; seek slider can never be used on a live stream
- [x] Long encrypted messages are silently dropped by the server
- [x] Host loses the room on refresh or a network blip; "Reconnecting" overlay never appears
- [x] Rooms are deleted after 30 minutes without clicks, i.e. during a movie

## 2. Broken controls (Meet)
- [x] Camera preview never appears; mic/camera buttons dead before joining
- [x] Camera/mic pickers in Settings do nothing
- [x] Screen share cannot be stopped, is invisible to the sharer and to late joiners
- [x] People without a camera are not heard; people without devices see nobody
- [x] "Meeting full" is silent; reactions only appear as chat text

## 3. Security and privacy
- [x] Server-side host checks for stop, draw, pointer, offers and "host only" playback
- [x] PIN lockout could be reset by joining your own room
- [x] Any guest could delete a message the server had forgotten
- [x] Participant names were sent to a third-party avatar service
- [x] Flood cap on every socket event; tighter CSP; dependency advisories
- [x] Per-IP limit of 5 connections locked out households (and everyone, behind a proxy)

## 4. Responsive and easy to use
- [x] One-row control bar with Reactions and More menus (was up to 6 rows on a phone)
- [x] Usable phone landscape; Meet grid fits any screen; larger touch targets
- [x] Clear messages: server waking up, phones cannot share, link without a key is not encrypted

## 5. Architecture and networking
- [x] Short-lived TURN credentials from the server instead of a password in the client bundle
- [x] Media re-joins with the right identity after a dropped connection; Meet really uses the SFU
- [x] "Stop Room" is acknowledged, so it cannot be lost
- [x] Networking section in `SYSTEM_DESIGN.md`

## 6. Prove it
- [x] Unit tests for new server rules
- [x] `e2e/controls.js`: clicks every room and Meet control, on both the SFU and P2P paths
- [x] Existing suites still pass

## Still open
- [ ] Firefox, Safari and real phones; a live TURN relay
- [ ] Major upgrades of build and test tools (vite 8, vitest 4); their advisories do not ship to users
