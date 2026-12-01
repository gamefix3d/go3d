export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;

export class GoGame {
  constructor(size = 9, komi = 6.5) {
    this.size = size;
    this.komi = komi;
    this.reset(size);
  }

  reset(size = this.size) {
    this.size = size;
    this.board = Array.from({ length: size }, () => Array(size).fill(EMPTY));
    this.turn = BLACK;
    this.captures = { [BLACK]: 0, [WHITE]: 0 };
    this.passes = 0;
    this.over = false;
    this.lastMove = null;
    this.koHash = null;
    this.history = [];
  }

  _hash(b = this.board) {
    return b.map((row) => row.join('')).join('|');
  }

  _neighbors(r, c) {
    const res = [];
    if (r > 0) res.push([r - 1, c]);
    if (r < this.size - 1) res.push([r + 1, c]);
    if (c > 0) res.push([r, c - 1]);
    if (c < this.size - 1) res.push([r, c + 1]);
    return res;
  }

  _groupAndLiberties(b, r, c) {
    const color = b[r][c];
    const visited = new Set([`${r},${c}`]);
    const queue = [[r, c]];
    const group = [];
    const libs = new Set();

    while (queue.length > 0) {
      const [cr, cc] = queue.pop();
      group.push([cr, cc]);
      for (const [nr, nc] of this._neighbors(cr, cc)) {
        const val = b[nr][nc];
        if (val === EMPTY) libs.add(`${nr},${nc}`);
        else if (val === color) {
          const k = `${nr},${nc}`;
          if (!visited.has(k)) {
            visited.add(k);
            queue.push([nr, nc]);
          }
        }
      }
    }
    return { group, liberties: libs.size };
  }

  isLegal(r, c, color = this.turn) {
    if (this.over || r < 0 || c < 0 || r >= this.size || c >= this.size) return false;
    if (this.board[r][c] !== EMPTY) return false;

    const copy = this.board.map((row) => [...row]);
    copy[r][c] = color;
    const opp = color === BLACK ? WHITE : BLACK;

    let captured = 0;
    for (const [nr, nc] of this._neighbors(r, c)) {
      if (copy[nr][nc] === opp) {
        const { group, liberties } = this._groupAndLiberties(copy, nr, nc);
        if (liberties === 0) {
          captured += group.length;
          for (const [gr, gc] of group) copy[gr][gc] = EMPTY;
        }
      }
    }

    const self = this._groupAndLiberties(copy, r, c);
    if (self.liberties === 0 && captured === 0) return false; // suicide
    if (this.koHash && this._hash(copy) === this.koHash) return false; // Ko
    return true;
  }

  play(r, c) {
    if (!this.isLegal(r, c, this.turn)) return { ok: false };

    const prevHash = this._hash();
    this.history.push({
      board: this.board.map((row) => [...row]),
      turn: this.turn,
      captures: { ...this.captures },
      passes: this.passes,
      lastMove: this.lastMove,
      koHash: this.koHash,
    });

    const color = this.turn;
    const opp = color === BLACK ? WHITE : BLACK;
    this.board[r][c] = color;

    let capturedCount = 0;
    for (const [nr, nc] of this._neighbors(r, c)) {
      if (this.board[nr][nc] === opp) {
        const { group, liberties } = this._groupAndLiberties(this.board, nr, nc);
        if (liberties === 0) {
          capturedCount += group.length;
          for (const [gr, gc] of group) this.board[gr][gc] = EMPTY;
        }
      }
    }

    this.captures[color] += capturedCount;
    const self = this._groupAndLiberties(this.board, r, c);
    // Simple Ko: 1 stone captured and single-stone group with 1 liberty
    this.koHash = capturedCount === 1 && self.group.length === 1 && self.liberties === 1 ? prevHash : null;
    this.lastMove = [r, c];
    this.passes = 0;
    this.turn = opp;
    return { ok: true, captured: capturedCount };
  }

  pass() {
    if (this.over) return false;
    this.history.push({
      board: this.board.map((row) => [...row]),
      turn: this.turn,
      captures: { ...this.captures },
      passes: this.passes,
      lastMove: this.lastMove,
      koHash: this.koHash,
    });
    this.passes += 1;
    this.koHash = null;
    this.turn = this.turn === BLACK ? WHITE : BLACK;
    if (this.passes >= 2) this.over = true;
    return true;
  }

  undo() {
    const prev = this.history.pop();
    if (!prev) return false;
    this.board = prev.board;
    this.turn = prev.turn;
    this.captures = prev.captures;
    this.passes = prev.passes;
    this.lastMove = prev.lastMove;
    this.koHash = prev.koHash;
    this.over = false;
    return true;
  }

  scoreGame() {
    let blackArea = 0;
    let whiteArea = 0;
    const visited = new Set();

    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const v = this.board[r][c];
        if (v === BLACK) blackArea++;
        else if (v === WHITE) whiteArea++;
        else if (!visited.has(`${r},${c}`)) {
          const region = [];
          const q = [[r, c]];
          visited.add(`${r},${c}`);
          const borders = new Set();
          while (q.length > 0) {
            const [cr, cc] = q.pop();
            region.push([cr, cc]);
            for (const [nr, nc] of this._neighbors(cr, cc)) {
              const nv = this.board[nr][nc];
              if (nv === EMPTY) {
                const k = `${nr},${nc}`;
                if (!visited.has(k)) { visited.add(k); q.push([nr, nc]); }
              } else borders.add(nv);
            }
          }
          if (borders.size === 1) {
            if (borders.has(BLACK)) blackArea += region.length;
            else if (borders.has(WHITE)) whiteArea += region.length;
          }
        }
      }
    }

    const whiteTotal = whiteArea + this.komi;
    return {
      black: blackArea,
      white: whiteTotal,
      winner: blackArea > whiteTotal ? BLACK : WHITE,
    };
  }
}

export function chooseGoMove(game, color = WHITE) {
  const legal = [];
  const center = (game.size - 1) / 2;
  for (let r = 0; r < game.size; r++) {
    for (let c = 0; c < game.size; c++) {
      if (!game.isLegal(r, c, color)) continue;
      let score = 20 - (Math.abs(r - center) + Math.abs(c - center));
      // Prefer capturing or connecting
      for (const [nr, nc] of game._neighbors(r, c)) {
        if (game.board[nr][nc] === color) score += 4;
        else if (game.board[nr][nc] !== EMPTY) {
          const { liberties } = game._groupAndLiberties(game.board, nr, nc);
          if (liberties === 1) score += 40; // capture!
          else if (liberties === 2) score += 8;
        }
      }
      // Avoid playing on edge line 0 unless capturing
      if (r === 0 || c === 0 || r === game.size - 1 || c === game.size - 1) score -= 6;
      legal.push({ r, c, score: score + Math.random() * 2 });
    }
  }
  if (legal.length === 0) return null;
  legal.sort((a, b) => b.score - a.score);
  return legal[0].score < -2 && game.passes > 0 ? null : legal[0];
}
