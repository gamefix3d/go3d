# Go 3D — Implemented Features
- 9×9 and 13×13 3D wooden goban with star points (*hoshi*) and raycasted intersection placement.
- Full Go rules: group liberties, captures, suicide prevention, simple Ko rule, two-pass game end, and Chinese area scoring with 6.5 komi.
- Tactical AI opponent + Local 2-player mode, Undo, Pass, and Goban/Stone appearance themes.

## Online (P2P) play
- Pick **Online** in the Match Setup mode selector. One player clicks **Host a game** and shares the 6-character room code or the invite link (`?join=CODE`); the other pastes the code (or opens the link) and joins. Moves travel browser-to-browser over WebRTC; the PeerJS cloud broker is only used for the handshake.
- Host plays Black and moves first, the guest plays White (the guest's camera starts from the White side).
- Synced: stone placement, passes, game end after two consecutive passes (both sides compute the same Chinese area score), new games.
- The host's board size (and komi, fixed at 6.5) is authoritative: the host sends it on connect and on every new game; the guest's size selector becomes read-only and mirrors it.
- Either player can start a new game with Reset / Play again: the guest sends a request, the host applies its setup and broadcasts it.
- Undo is disabled in online play. Illegal, malformed or out-of-turn remote payloads are ignored. On disconnect a toast appears, the board becomes read-only and the panel offers Host/Join again. Switching to vs AI / Local 2P closes the session.
- The end-of-game overlay is shown from the local player's perspective (win / defeat).

## Online (P2P) play
- Pick **Online** in the Match Setup mode selector. One player clicks **Host a game** and shares the 6-character room code or the invite link (`?join=CODE`); the other pastes the code (or opens the link) and joins. Moves travel browser-to-browser over WebRTC; the PeerJS cloud broker is only used for the handshake.
- Host plays Black and moves first, the guest plays White (the guest's camera starts from the White side).
- Synced: stone placement, passes, game end after two consecutive passes (both sides compute the same Chinese area score), new games.
- The host's board size (and komi, fixed at 6.5) is authoritative: the host sends it on connect and on every new game; the guest's size selector becomes read-only and mirrors it.
- Either player can start a new game with Reset / Play again: the guest sends a request, the host applies its setup and broadcasts it.
- Undo is disabled in online play. Illegal, malformed or out-of-turn remote payloads are ignored. On disconnect a toast appears, the board becomes read-only and the panel offers Host/Join again. Switching to vs AI / Local 2P closes the session.
- The end-of-game overlay is shown from the local player's perspective (win / defeat).
