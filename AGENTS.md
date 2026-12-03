# Go 3D — Agent Guide
- Stack: Three.js, Tailwind CSS v4, Vite, Node built-in test runner (`npm test`).
- Files: `src/go-engine.js` (rules, captures, Ko, scoring, AI), `src/renderer.js` (3D goban & stones), `src/themes.js`, `src/main.js`.
- Update `FEATURES.md` and `BACKLOG.md` when implementing backlog items.

## Online (P2P) mode
- Files: `src/p2p-core.js` (shared session/heartbeat/room codes) and `src/p2p-ui.js` (shared panel + QR modal), `src/p2p-lan.js`/`src/qr.js`/`src/p2p-scan.js` (same-network mode, QR, camera scan), `qrcode-generator`+`jsqr` dependencies are identical across GameFix3D games and game-agnostic; `src/online.js` holds the Go-specific pure helpers (role mapping, `parseSetup`, `parseRemoteMove`, `canApplyRemoteMove`, `canApplyRemotePass`, `snapshotGame`); wiring is in `src/main.js` (`mode === 'online'`). Dependency: `peerjs`.
- Roles: host = Black (moves first), guest = White. `renderer.setPerspective(true)` flips the guest's camera.
- Authority: the host owns the setup (board size, komi). Go has no randomness.
- Protocol (`P2PSession.send(type, data)`; `hello`/`ping` are handled by the core):

| type | direction | data | effect |
| --- | --- | --- | --- |
| `init` | host → guest, on connect | `{size, komi}` | guest resets with the host's setup |
| `newgame` | host → guest | `{size, komi}` | guest resets with the setup |
| `newgame` | guest → host | `null` (request) | host resets with its own setup and answers with `newgame {size, komi}` |
| `move` | either | `{r, c}` | applied only if it is the sender's turn and `isLegal` (range, occupancy, suicide, ko) |
| `pass` | either | `null` | applied only on the sender's turn; two passes end the game and both sides score identically |

- Local input requires `p2p.connected` and `game.turn === mySide`. Remote actions run through `doPlay`/`doPass` with `remote: true` so they are not echoed. Undo is disabled online.
- Test hook: with `?e2e` in the URL `window.__gf3d = { p2p, game, playMove(r,c), pass(), snapshot(), getMode(), getMySide() }`.
- Tests: `tests/p2p-core.test.js` (fake network), `tests/online.test.js`. Two-browser check: `VITE_BASE=/go3d/ npm run build && VITE_BASE=/go3d/ npx vite preview --port 5621 --strictPort`, then from the shell repo `node e2e/p2p/go3d.mjs http://localhost:5621/go3d/` (needs `npm i` in `gamefix3d.github.io/e2e/p2p`).

## Online (P2P) mode
- Files: `src/p2p-core.js` (shared session/heartbeat/room codes) and `src/p2p-ui.js` (shared panel + QR modal), `src/p2p-lan.js`/`src/qr.js`/`src/p2p-scan.js` (same-network mode, QR, camera scan), `qrcode-generator`+`jsqr` dependencies are identical across GameFix3D games and game-agnostic; `src/online.js` holds the Go-specific pure helpers (role mapping, `parseSetup`, `parseRemoteMove`, `canApplyRemoteMove`, `canApplyRemotePass`, `snapshotGame`); wiring is in `src/main.js` (`mode === 'online'`). Dependency: `peerjs`.
- Roles: host = Black (moves first), guest = White. `renderer.setPerspective(true)` flips the guest's camera.
- Authority: the host owns the setup (board size, komi). Go has no randomness.
- Protocol (`P2PSession.send(type, data)`; `hello`/`ping` are handled by the core):

| type | direction | data | effect |
| --- | --- | --- | --- |
| `init` | host → guest, on connect | `{size, komi}` | guest resets with the host's setup |
| `newgame` | host → guest | `{size, komi}` | guest resets with the setup |
| `newgame` | guest → host | `null` (request) | host resets with its own setup and answers with `newgame {size, komi}` |
| `move` | either | `{r, c}` | applied only if it is the sender's turn and `isLegal` (range, occupancy, suicide, ko) |
| `pass` | either | `null` | applied only on the sender's turn; two passes end the game and both sides score identically |

- Local input requires `p2p.connected` and `game.turn === mySide`. Remote actions run through `doPlay`/`doPass` with `remote: true` so they are not echoed. Undo is disabled online.
- Test hook: with `?e2e` in the URL `window.__gf3d = { p2p, game, playMove(r,c), pass(), snapshot(), getMode(), getMySide() }`.
- Tests: `tests/p2p-core.test.js` (fake network), `tests/online.test.js`. Two-browser check: `VITE_BASE=/go3d/ npm run build && VITE_BASE=/go3d/ npx vite preview --port 5621 --strictPort`, then from the shell repo `node e2e/p2p/go3d.mjs http://localhost:5621/go3d/` (needs `npm i` in `gamefix3d.github.io/e2e/p2p`).

- **Same-network (LAN) mode + QR**: serverless WebRTC with `iceServers: []` (host candidates only) and a manual two-code exchange. `src/p2p-lan.js` (code format `GFO|GFA` + `z|r` + base64url of `gameId\n` + slimmed SDP, `LanLink`), `src/qr.js` (QR matrix/SVG/RGBA via `qrcode-generator`), `src/p2p-scan.js` (camera scanner; `jsqr` loaded lazily). `P2PSession` gained `hostLan()`, `joinLan(code)`, `submitLanAnswer(code)` → `{ok, error?}`, and snapshot fields `transport` (`internet|lan`), `lanStep`, `lanCode`; `join()` auto-routes LAN codes, and `readJoinCodeFromUrl` also reads `?lan=` so each game's existing `?join=` handler works unchanged. These files are identical across games; keep them game-agnostic.
- UI hooks (`data-p2p`): `tab-net`, `tab-lan`, `host-lan`, `lan-qr`, `lan-copy-link`, `lan-copy-code`, `lan-answer-input`, `lan-scan-answer`, `lan-connect`, `lan-error`, `lan-join-input`, `lan-scan-join`, `lan-join`, `qr-net`, plus `qr-modal` (with `data-qr-payload`) / `qr-svg`. The QR modal closes on connect/leave/ESC and never blocks the board.
- Tests: `tests/qr.test.js`, `tests/p2p-lan.test.js` (fake RTCPeerConnection pair). Browser check: `node e2e/p2p/lan.mjs <id> http://localhost:<port>/<id>/` from the shell repo (real Chrome pair, faked camera).

## Focus mode
- `src/focus.js` (identical in every game; self-initialising via `import './focus.js'` in `main.js`): header `Focus` button / `Alt+F`, `Esc` or `Exit focus` to leave, `?focus` / remembered preference (`localStorage['gf3d.focus']`). While focused the header and `<aside>` are hidden and every `[data-focus-keep]` node inside `<main>` is MOVED (same node, ids and listeners intact) into `#gf3d-focus-dock` under the field, then moved back on exit.
- Rules for tagging in `index.html`: tag the OUTERMOST wrapper of each side-panel control group a player needs *during play* (roll/deal/bet/draw/score sheet/hand/sliders/new game…); never tag mode/side/difficulty/theme pickers, P2P panel, logs, tips or rules. If game code toggles `hidden` on a container, tag the container (not its children). Keep the dock compact (< ~15% of the height; tag rows, not whole big cards) and remember the dock has `.hidden {display:none!important}`.
- Controls deliberately not needed while focused go in `gamefix3d.github.io/e2e/p2p/focus-skip/<id>.json` (array of CSS selectors; defaults skip selects, `[id^="mode-"]`, `[data-diff]`, `[id^="side-"]`, `[data-p2p]`).
- Tests: `tests/focus.test.js` (key handling, nesting). Browser check: `node e2e/p2p/focus.mjs <id> http://localhost:<port>/<id>/` from the shell repo (field grows, controls reachable/hit-testable, nodes restored on exit, no scroll/errors).

## Sound effects
- `src/sfx.js` (identical in every game, imported from `main.js`): `sfx.play(name, { vol, rate, delay, throttleMs })`. Names: click select deselect move place stone slide capture clack flip deal shuffle chip chips dice bounce hit pop good bad error turn check chime cash coin tick flag reveal whoosh explode wheel ratchet twist buy jail lock puck goal pocket strike. Recipes are plain data (`recipe(name)`), so they are unit-tested (`tests/sfx.test.js`) with a fake AudioContext. Global mute + header toggle persist in `localStorage['gf3d.sound']`; `endgame.js` respects it. Every ordinary button gets a soft click automatically (`data-sfx="off"` opts out).
- Add sounds at gameplay moments (after the animation lands, for human + AI + remote moves); no sounds on pure re-renders. Run `node e2e/p2p/sound.mjs <id> <url>` (spec in `e2e/p2p/sound/<id>.json`; `?e2e` logs names to `window.__sfxLog`).

