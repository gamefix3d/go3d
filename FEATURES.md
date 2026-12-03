# Go 3D — Implemented Features
- 9×9 and 13×13 3D wooden goban with star points (*hoshi*) and raycasted intersection placement.
- Full Go rules: group liberties, captures, suicide prevention, simple Ko rule, two-pass game end, and Chinese area scoring with 6.5 komi.
- Tactical AI opponent + Local 2-player mode, Undo, Pass, and Goban/Stone appearance themes.

## Online (P2P) play
- Pick **Online** in the Match Setup mode selector. One player clicks **Host a game** and shares the 6-character room code or the invite link (`?join=CODE`); the other pastes the code (or opens the link) and joins. Moves travel browser-to-browser over WebRTC; the PeerJS cloud broker is only used for the handshake.
- **Same-network (LAN) play + QR codes**: in the Online panel pick `Local` for a serverless game on the same Wi-Fi/LAN (no matchmaking server — a direct WebRTC link using local addresses only). The host taps `Host on this network` and shows a QR code (or sends the link/code); the guest scans it with a phone camera (or pastes it), then shows a reply QR/code that the host scans or pastes under `Connect`. QR codes open in a modal on demand (also available for Internet room invites), the in-app `Scan QR` uses the camera (BarcodeDetector or jsQR) with an `Open image` fallback, and wrong/foreign/expired codes give friendly errors without ending the session. Needs both devices on the same network (guest/AP-isolated Wi-Fi blocks it).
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
- **Focus mode**: the header's `Focus` button (or `Alt+F`) hides the header and side panel so only the game field fills the screen; the gameplay controls that normally live in the side panel (marked `data-focus-keep`) move into a compact dock under the field, and `Exit focus` / `Esc` restores everything. Works on narrow screens, mirrors the online status and the Sound toggle in the focus bar, and `?focus` (or the remembered preference) opens straight into it.
- **Sound effects**: synthesised gameplay sounds (no audio files) for every meaningful moment — selections, moves, captures, dice, cards, chips, scoring, special events — plus a soft click on every button, the end-game jingles, and a header `Sound` toggle that is remembered across games (`localStorage['gf3d.sound']`).
