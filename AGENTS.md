# Go 3D — Agent Guide
- Stack: Three.js, Tailwind CSS v4, Vite, Node built-in test runner (`npm test`).
- Files: `src/go-engine.js` (rules, captures, Ko, scoring, AI), `src/renderer.js` (3D goban & stones), `src/themes.js`, `src/main.js`.
- Update `FEATURES.md` and `BACKLOG.md` when implementing backlog items.

## Online (P2P) mode
- Files: `src/p2p-core.js` (shared session/heartbeat/room codes) and `src/p2p-ui.js` (shared panel) are identical across GameFix3D games and game-agnostic; `src/online.js` holds the Go-specific pure helpers (role mapping, `parseSetup`, `parseRemoteMove`, `canApplyRemoteMove`, `canApplyRemotePass`, `snapshotGame`); wiring is in `src/main.js` (`mode === 'online'`). Dependency: `peerjs`.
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
- Files: `src/p2p-core.js` (shared session/heartbeat/room codes) and `src/p2p-ui.js` (shared panel) are identical across GameFix3D games and game-agnostic; `src/online.js` holds the Go-specific pure helpers (role mapping, `parseSetup`, `parseRemoteMove`, `canApplyRemoteMove`, `canApplyRemotePass`, `snapshotGame`); wiring is in `src/main.js` (`mode === 'online'`). Dependency: `peerjs`.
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
