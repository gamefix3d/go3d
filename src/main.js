import './style.css';
import './focus.js';
import Peer from 'peerjs';
import { showEndgame, hideEndgame } from './endgame.js';
import { BLACK, WHITE, GoGame, chooseGoMove } from './go-engine.js';
import { P2PSession, readJoinCodeFromUrl } from './p2p-core.js';
import { mountP2PPanel } from './p2p-ui.js';
import {
  buildSetup, canApplyRemoteMove, canApplyRemotePass, parseRemoteMove, parseSetup, sideForRole, sideName, snapshotGame,
} from './online.js';
import { GoRenderer } from './renderer.js';
import { sfx } from './sfx.js';
import { BOARD_THEMES, STONE_STYLES, loadThemePrefs, saveThemePrefs } from './themes.js';

let prefs = loadThemePrefs();
const game = new GoGame(9, 6.5);
let mode = 'ai'; // 'ai' | 'local' | 'online'
let aiBusy = false;
let aiToken = 0;
let endgameShown = false;
let mySide = BLACK; // online: host = Black (moves first), guest = White
let toastTimer = null;

const statusPill = document.getElementById('status-pill');
const capturePill = document.getElementById('capture-pill');
const scoreBox = document.getElementById('score-box');
const sizeSelect = document.getElementById('size-select');
const modeSelect = document.getElementById('mode-select');
const themeBoard = document.getElementById('theme-board');
const themeStones = document.getElementById('theme-stones');
const toastEl = document.getElementById('toast');
const resetBtn = document.getElementById('btn-reset');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

const p2p = new P2PSession({ gameId: 'go3d', PeerCtor: Peer });
const p2pPanel = mountP2PPanel(document.getElementById('p2p-panel'), p2p, {
  roleHint: (role) => (role === 'host' ? 'You play Black (first)' : 'You play White'),
});

// Local input is allowed only on the local player's turn (online: also only while connected).
function canLocalAct() {
  if (aiBusy || game.over) return false;
  if (mode === 'ai') return game.turn === BLACK;
  if (mode === 'online') return p2p.connected && game.turn === mySide;
  return true;
}

const renderer = new GoRenderer(document.getElementById('board'), 9, prefs, (r, c) => {
  if (!canLocalAct()) return;
  if (doPlay(r, c) && mode === 'ai' && !game.over) triggerAI();
});
renderer.renderLoop();
window.addEventListener('resize', () => renderer.resize());

function sfxStone(color, captured) {
  sfx.play('stone', { rate: color === BLACK ? 0.95 : 1.05 });
  for (let i = 0; i < Math.min(captured, 6); i++) sfx.play('pop', { delay: 0.08 + i * 0.07, throttleMs: 0, rate: 1 + i * 0.04 });
  if (captured >= 3) sfx.play('chime', { delay: 0.12 + Math.min(captured, 6) * 0.07, vol: 0.6 });
}

// `remote` moves arrive from the opponent and are never echoed back.
function doPlay(r, c, { remote = false } = {}) {
  const color = game.turn;
  const res = game.play(r, c);
  if (!res.ok) {
    if (!remote) sfx.play('error', { vol: 0.6 });
    return false;
  }
  sfxStone(color, res.captured);
  render();
  if (mode === 'online' && !remote) p2p.send('move', { r, c });
  return true;
}

function doPass({ remote = false } = {}) {
  if (!game.pass()) return false;
  sfx.play('tick');
  render();
  if (mode === 'online' && !remote) p2p.send('pass', null);
  return true;
}

function triggerAI() {
  aiBusy = true;
  const token = aiToken;
  setTimeout(() => {
    if (token !== aiToken) return;
    const mv = chooseGoMove(game, WHITE);
    if (mv) {
      const res = game.play(mv.r, mv.c);
      sfxStone(WHITE, res.captured);
    } else if (game.pass()) sfx.play('tick');
    if (!game.over) sfx.play('turn', { vol: 0.5, delay: 0.2 });
    aiBusy = false;
    render();
  }, 260);
}

function render() {
  renderer.syncBoard(game.board, game.lastMove);
  capturePill.textContent = `Captures B:${game.captures[BLACK]} · W:${game.captures[WHITE]}`;
  if (game.over) {
    const sc = game.scoreGame();
    statusPill.textContent = sc.winner === BLACK ? 'Black wins!' : 'White wins!';
    scoreBox.classList.remove('hidden');
    scoreBox.innerHTML = `<strong>Final Score (${game.komi} komi):</strong> Black ${sc.black} · White ${sc.white}`;
    if (!endgameShown) {
      endgameShown = true;
      const winName = sc.winner === BLACK ? 'Black' : 'White';
      const humanWon = mode === 'local' || (mode === 'online' ? sc.winner === mySide : sc.winner === BLACK);
      showEndgame({
        container: document.getElementById('board').parentElement,
        outcome: humanWon ? 'win' : 'loss',
        title: humanWon ? `${winName} Wins!` : 'Defeat',
        subtitle: `Final Score (${game.komi} komi)`,
        stats: [
          { label: 'Black', value: String(sc.black) },
          { label: 'White', value: String(sc.white) },
        ],
        onPlayAgain: () => resetBtn.click(),
      });
    }
  } else {
    endgameShown = false;
    scoreBox.classList.add('hidden');
    const turnName = game.turn === BLACK ? 'Black' : 'White';
    if (mode !== 'online') statusPill.textContent = `${turnName} to play`;
    else if (!p2p.connected) statusPill.textContent = 'Online · not connected';
    else statusPill.textContent = game.turn === mySide ? `Your move (${turnName})` : `Opponent's move (${turnName})`;
  }
}

document.getElementById('btn-pass').addEventListener('click', () => {
  if (!canLocalAct()) return;
  doPass();
  if (mode === 'ai' && !game.over && game.turn === WHITE) triggerAI();
});
document.getElementById('btn-undo').addEventListener('click', () => {
  if (mode === 'online') { showToast('Undo is not available in online play'); return; }
  if (aiBusy) return;
  game.undo();
  if (mode === 'ai' && game.turn === WHITE) game.undo();
  sfx.play('slide');
  render();
});

// Single place that (re)starts a game; online setup (size, komi) comes from the host.
function startGame({ size = game.size, komi = game.komi, toast } = {}) {
  hideEndgame(document.getElementById('board').parentElement);
  endgameShown = false;
  aiBusy = false;
  aiToken += 1;
  game.komi = komi;
  game.reset(size);
  sfx.play('shuffle', { vol: 0.7 });
  sizeSelect.value = String(game.size);
  renderer.setSize(game.size);
  render();
  if (toast) showToast(toast);
}

function updateSizeLock() {
  // The host's board size is authoritative, so the guest's selector only mirrors it.
  sizeSelect.disabled = mode === 'online' && p2p.connected && p2p.role === 'guest';
}

function hostNewGame(toast) {
  startGame({ size: game.size, komi: game.komi, toast });
  p2p.send('newgame', buildSetup(game));
}

resetBtn.addEventListener('click', () => {
  if (mode === 'online' && p2p.connected) {
    if (p2p.role === 'host') hostNewGame();
    else { p2p.send('newgame', null); showToast('Asked the host to start a new game'); }
    return;
  }
  startGame({ size: Number(sizeSelect.value) });
});
sizeSelect.addEventListener('change', () => {
  if (mode === 'online' && p2p.connected) {
    if (p2p.role !== 'host') { sizeSelect.value = String(game.size); return; }
    startGame({ size: Number(sizeSelect.value), komi: game.komi });
    p2p.send('newgame', buildSetup(game));
    return;
  }
  startGame({ size: Number(sizeSelect.value) });
});

function setMode(next, { toast } = {}) {
  if (mode === 'online' && next !== 'online' && p2p.active) p2p.close();
  mode = next;
  modeSelect.value = next;
  mySide = BLACK;
  renderer.setPerspective(false);
  p2pPanel.setVisible(next === 'online');
  updateSizeLock();
  startGame({ size: Number(sizeSelect.value), toast });
}
modeSelect.addEventListener('change', () => setMode(modeSelect.value));

// Online (P2P): the host (Black) decides the setup; every remote payload is validated before it is applied.
p2p.on('connect', ({ role }) => {
  if (mode !== 'online') return;
  mySide = sideForRole(role);
  renderer.setPerspective(mySide === WHITE);
  updateSizeLock();
  startGame({ size: game.size, komi: game.komi, toast: `Connected — you play ${sideName(mySide)}` });
  if (role === 'host') p2p.send('init', buildSetup(game));
});
p2p.on('message', ({ t, d }) => {
  if (mode !== 'online') return;
  try {
    if (t === 'init') {
      const setup = p2p.role === 'guest' ? parseSetup(d) : null;
      if (setup) startGame({ ...setup });
    } else if (t === 'newgame') {
      if (p2p.role === 'host') hostNewGame('Opponent started a new game');
      else {
        const setup = parseSetup(d);
        if (setup) startGame({ ...setup, toast: 'New game started' });
      }
    } else if (t === 'move') {
      const mv = parseRemoteMove(d, game.size);
      if (mv && canApplyRemoteMove(game, mySide, mv)) doPlay(mv.r, mv.c, { remote: true });
    } else if (t === 'pass') {
      if (canApplyRemotePass(game, mySide)) doPass({ remote: true });
    }
  } catch (err) {
    console.error('[go3d] bad remote message', err);
  }
});
p2p.on('state', () => { updateSizeLock(); render(); });
p2p.on('disconnect', ({ reason }) => {
  if (mode === 'online' && reason !== 'local') showToast('Opponent disconnected');
  updateSizeLock();
  render();
});

for (const t of BOARD_THEMES) {
  const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; if (t.id === prefs.boardId) o.selected = true; themeBoard.appendChild(o);
}
for (const s of STONE_STYLES) {
  const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; if (s.id === prefs.stoneId) o.selected = true; themeStones.appendChild(o);
}
themeBoard.addEventListener('change', () => { prefs.boardId = themeBoard.value; saveThemePrefs(prefs); renderer.setTheme(prefs.boardId, prefs.stoneId); render(); });
themeStones.addEventListener('change', () => { prefs.stoneId = themeStones.value; saveThemePrefs(prefs); renderer.setTheme(prefs.boardId, prefs.stoneId); render(); });

for (const tab of document.querySelectorAll('[data-tab]')) {
  tab.addEventListener('click', () => {
    const t = tab.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === tab)));
    document.getElementById('panel-play').classList.toggle('hidden', t !== 'play');
    document.getElementById('panel-rules').classList.toggle('hidden', t !== 'rules');
    document.getElementById('panel-rules').classList.toggle('flex', t === 'rules');
  });
}

render();

// Automation hook used by end-to-end tests (only active with ?e2e in the URL).
if (new URLSearchParams(window.location.search).has('e2e')) {
  window.__gf3d = {
    p2p,
    game,
    playMove: (r, c) => canLocalAct() && doPlay(r, c),
    pass: () => canLocalAct() && doPass(),
    snapshot: () => snapshotGame(game),
    getMode: () => mode,
    getMySide: () => mySide,
  };
}

const initialJoinCode = readJoinCodeFromUrl(window.location.search);
if (initialJoinCode) {
  setMode('online');
  p2p.join(initialJoinCode);
}
