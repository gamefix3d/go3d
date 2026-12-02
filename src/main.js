import './style.css';
import { showEndgame, hideEndgame } from './endgame.js';
import { BLACK, WHITE, GoGame, chooseGoMove } from './go-engine.js';
import { GoRenderer } from './renderer.js';
import { BOARD_THEMES, STONE_STYLES, loadThemePrefs, saveThemePrefs } from './themes.js';

let prefs = loadThemePrefs();
const game = new GoGame(9, 6.5);
let mode = 'ai';
let aiBusy = false;
let endgameShown = false;

const statusPill = document.getElementById('status-pill');
const capturePill = document.getElementById('capture-pill');
const scoreBox = document.getElementById('score-box');
const sizeSelect = document.getElementById('size-select');
const modeSelect = document.getElementById('mode-select');
const themeBoard = document.getElementById('theme-board');
const themeStones = document.getElementById('theme-stones');

const renderer = new GoRenderer(document.getElementById('board'), 9, prefs, (r, c) => {
  if (aiBusy || game.over) return;
  if (mode === 'ai' && game.turn !== BLACK) return;
  if (game.play(r, c).ok) {
    render();
    if (mode === 'ai' && !game.over) triggerAI();
  }
});
renderer.renderLoop();
window.addEventListener('resize', () => renderer.resize());

function triggerAI() {
  aiBusy = true;
  setTimeout(() => {
    const mv = chooseGoMove(game, WHITE);
    if (mv) game.play(mv.r, mv.c);
    else game.pass();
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
    scoreBox.innerHTML = `<strong>Final Score (6.5 komi):</strong> Black ${sc.black} · White ${sc.white}`;
    if (!endgameShown) {
      endgameShown = true;
      const winName = sc.winner === BLACK ? 'Black' : 'White';
      const humanWon = mode === 'pvp' || sc.winner === BLACK;
      showEndgame({
        container: document.getElementById('board').parentElement,
        outcome: humanWon ? 'win' : 'loss',
        title: humanWon ? `${winName} Wins!` : 'Defeat',
        subtitle: `Final Score (6.5 komi)`,
        stats: [
          { label: 'Black', value: String(sc.black) },
          { label: 'White', value: String(sc.white) },
        ],
        onPlayAgain: () => document.getElementById('btn-reset').click(),
      });
    }
  } else {
    endgameShown = false;
    scoreBox.classList.add('hidden');
    statusPill.textContent = game.turn === BLACK ? 'Black to play' : 'White to play';
  }
}

document.getElementById('btn-pass').addEventListener('click', () => {
  if (aiBusy || game.over) return;
  game.pass();
  render();
  if (mode === 'ai' && !game.over && game.turn === WHITE) triggerAI();
});
document.getElementById('btn-undo').addEventListener('click', () => {
  if (aiBusy) return;
  game.undo();
  if (mode === 'ai' && game.turn === WHITE) game.undo();
  render();
});
document.getElementById('btn-reset').addEventListener('click', () => {
  hideEndgame(document.getElementById('board').parentElement);
  endgameShown = false;
  aiBusy = false;
  game.reset(Number(sizeSelect.value));
  renderer.setSize(game.size);
  render();
});
sizeSelect.addEventListener('change', () => document.getElementById('btn-reset').click());
modeSelect.addEventListener('change', () => { mode = modeSelect.value; document.getElementById('btn-reset').click(); });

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
