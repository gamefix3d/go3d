// Pure helpers for Go online (P2P) play: role mapping and validation of remote payloads.
import { BLACK, WHITE } from './go-engine.js';

export const ONLINE_SIZES = [9, 13];
export const DEFAULT_KOMI = 6.5;

export function sideForRole(role) {
  if (role === 'host') return BLACK;
  if (role === 'guest') return WHITE;
  return null;
}

export function sideName(side) {
  return side === BLACK ? 'Black' : side === WHITE ? 'White' : '';
}

// Setup (board size + komi) is decided by the host and sent with `init` / `newgame`.
export function parseSetup(d) {
  if (!d || typeof d !== 'object' || !ONLINE_SIZES.includes(d.size)) return null;
  let komi = DEFAULT_KOMI;
  if (d.komi !== undefined && d.komi !== null) {
    if (typeof d.komi !== 'number' || !Number.isFinite(d.komi) || d.komi < 0 || d.komi > 30) return null;
    komi = d.komi;
  }
  return { size: d.size, komi };
}

export function buildSetup(game) {
  return { size: game.size, komi: game.komi };
}

// Returns a normalised {r,c} or null when malformed / outside the current board.
export function parseRemoteMove(d, size) {
  if (!d || typeof d !== 'object') return null;
  const { r, c } = d;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= size || c >= size) return null;
  return { r, c };
}

// A remote move is only acceptable on the remote side's turn and when the engine says it is legal.
export function canApplyRemoteMove(game, mySide, move) {
  if (!move || game.over || game.turn === mySide) return false;
  return game.isLegal(move.r, move.c, game.turn);
}

export function canApplyRemotePass(game, mySide) {
  return !game.over && game.turn !== mySide;
}

// Plain-data summary used by tests and the e2e harness to check that both peers converged.
export function snapshotGame(game) {
  return {
    size: game.size,
    komi: game.komi,
    turn: game.turn,
    over: game.over,
    passes: game.passes,
    captures: { ...game.captures },
    board: game.board.map((row) => row.join('')).join('/'),
  };
}
