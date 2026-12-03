import test from 'node:test';
import assert from 'node:assert/strict';
import { BLACK, WHITE, GoGame } from '../src/go-engine.js';
import {
  buildSetup, canApplyRemoteMove, canApplyRemotePass, parseRemoteMove, parseSetup, sideForRole, sideName, snapshotGame,
} from '../src/online.js';

test('roles map to colours: host is Black (first), guest is White', () => {
  assert.equal(sideForRole('host'), BLACK);
  assert.equal(sideForRole('guest'), WHITE);
  assert.equal(sideForRole(null), null);
  assert.equal(sideName(BLACK), 'Black');
  assert.equal(sideName(WHITE), 'White');
  assert.equal(sideName(null), '');
});

test('parseSetup accepts supported sizes and komi, rejects the rest', () => {
  assert.deepEqual(parseSetup({ size: 9, komi: 6.5 }), { size: 9, komi: 6.5 });
  assert.deepEqual(parseSetup({ size: 13 }), { size: 13, komi: 6.5 });
  assert.deepEqual(parseSetup({ size: 13, komi: 0.5 }), { size: 13, komi: 0.5 });
  assert.equal(parseSetup(null), null);
  assert.equal(parseSetup({ size: 19 }), null);
  assert.equal(parseSetup({ size: '9' }), null);
  assert.equal(parseSetup({ size: 9, komi: 'x' }), null);
  assert.equal(parseSetup({ size: 9, komi: -3 }), null);
  assert.equal(parseSetup({ size: 9, komi: Infinity }), null);
  assert.equal(parseSetup('9'), null);
});

test('parseRemoteMove validates shape and board range', () => {
  assert.deepEqual(parseRemoteMove({ r: 2, c: 3 }, 9), { r: 2, c: 3 });
  assert.deepEqual(parseRemoteMove({ r: 8, c: 8, extra: 1 }, 9), { r: 8, c: 8 });
  assert.equal(parseRemoteMove({ r: 9, c: 0 }, 9), null);
  assert.equal(parseRemoteMove({ r: 12, c: 0 }, 9), null);
  assert.deepEqual(parseRemoteMove({ r: 12, c: 0 }, 13), { r: 12, c: 0 });
  assert.equal(parseRemoteMove({ r: -1, c: 0 }, 9), null);
  assert.equal(parseRemoteMove({ r: 1.5, c: 0 }, 9), null);
  assert.equal(parseRemoteMove({ r: '1', c: 0 }, 9), null);
  assert.equal(parseRemoteMove({ r: 1 }, 9), null);
  assert.equal(parseRemoteMove(null, 9), null);
  assert.equal(parseRemoteMove([1, 2], 9), null);
});

test('remote moves must be on the opponent turn and legal', () => {
  const g = new GoGame(9);
  // Black (host) to move: a guest (White) message is in turn, a host-echoed one is not.
  assert.equal(canApplyRemoteMove(g, BLACK, { r: 4, c: 4 }), false); // my own turn
  assert.equal(canApplyRemoteMove(g, WHITE, { r: 4, c: 4 }), true);
  assert.equal(canApplyRemoteMove(g, WHITE, null), false);
  g.play(4, 4);
  assert.equal(canApplyRemoteMove(g, WHITE, { r: 4, c: 4 }), false); // out of turn for guest to receive
  assert.equal(canApplyRemoteMove(g, BLACK, { r: 4, c: 4 }), false); // occupied
  assert.equal(canApplyRemoteMove(g, BLACK, { r: 0, c: 0 }), true);
});

test('suicide and ko are rejected as remote moves', () => {
  const g = new GoGame(9);
  g.play(0, 1); // B
  g.play(8, 8); // W
  g.play(1, 0); // B
  // White at the corner (0,0) would be suicide; it is White's turn so a Black-side receiver sees it as remote.
  assert.equal(canApplyRemoteMove(g, BLACK, { r: 0, c: 0 }), false);

  const k = new GoGame(9);
  // Classic ko shape around (1,1)/(1,2)
  k.board[0][1] = BLACK; k.board[1][0] = BLACK; k.board[2][1] = BLACK;
  k.board[0][2] = WHITE; k.board[1][3] = WHITE; k.board[2][2] = WHITE; k.board[1][2] = BLACK;
  k.turn = WHITE;
  assert.ok(k.play(1, 1).ok); // White captures (1,2)
  assert.equal(k.turn, BLACK);
  assert.equal(canApplyRemoteMove(k, WHITE, { r: 1, c: 2 }), false); // immediate ko recapture
});

test('pass: only on the opponent turn and never after the game ended', () => {
  const g = new GoGame(9);
  assert.equal(canApplyRemotePass(g, BLACK), false);
  assert.equal(canApplyRemotePass(g, WHITE), true);
  g.pass();
  g.pass();
  assert.ok(g.over);
  assert.equal(canApplyRemotePass(g, BLACK), false);
  assert.equal(canApplyRemotePass(g, WHITE), false);
  assert.equal(canApplyRemoteMove(g, WHITE, { r: 0, c: 0 }), false);
});

// Mimics the two browser pages: each side applies local actions and the other's validated messages.
function peers(size = 9) {
  const host = { game: new GoGame(size), side: BLACK };
  const guest = { game: new GoGame(size), side: WHITE };
  const play = (from, to, r, c) => {
    const mv = parseRemoteMove({ r, c }, from.game.size);
    if (!from.game.play(r, c).ok) return false;
    if (mv && canApplyRemoteMove(to.game, to.side, mv)) to.game.play(mv.r, mv.c);
    return true;
  };
  const pass = (from, to) => {
    if (!from.game.pass()) return false;
    if (canApplyRemotePass(to.game, to.side)) to.game.pass();
    return true;
  };
  return { host, guest, play, pass };
}

test('both peers converge through a capture, passes and scoring', () => {
  const { host, guest, play, pass } = peers(9);
  // Black surrounds a white stone in the corner; White passes into the end.
  assert.ok(play(host, guest, 0, 1));
  assert.ok(play(guest, host, 0, 0));
  assert.ok(play(host, guest, 1, 0)); // captures (0,0)
  assert.equal(host.game.captures[BLACK], 1);
  assert.deepEqual(snapshotGame(host.game), snapshotGame(guest.game));
  assert.ok(pass(guest, host));
  assert.ok(pass(host, guest));
  assert.ok(host.game.over && guest.game.over);
  assert.deepEqual(snapshotGame(host.game), snapshotGame(guest.game));
  assert.deepEqual(host.game.scoreGame(), guest.game.scoreGame());
  assert.equal(host.game.scoreGame().winner, BLACK);
});

test('a guest payload arriving while it is not the guest turn is ignored by the host', () => {
  const { host, guest, play } = peers(9);
  assert.ok(play(host, guest, 4, 4)); // now White's turn
  const before = snapshotGame(host.game);
  // Black (host) receives a second "White" move after White already moved: out of turn.
  assert.ok(play(guest, host, 0, 0));
  const afterOne = snapshotGame(host.game);
  assert.notDeepEqual(afterOne, before);
  assert.equal(canApplyRemoteMove(host.game, host.side, { r: 0, c: 1 }), false);
  assert.deepEqual(snapshotGame(host.game), afterOne);
  assert.deepEqual(snapshotGame(host.game), snapshotGame(guest.game));
});

test('snapshotGame and buildSetup describe the game as plain data', () => {
  const g = new GoGame(13, 7.5);
  assert.deepEqual(buildSetup(g), { size: 13, komi: 7.5 });
  g.play(0, 0);
  const snap = snapshotGame(g);
  assert.equal(snap.size, 13);
  assert.equal(snap.turn, WHITE);
  assert.ok(snap.board.startsWith('1000'));
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
  // Applying the same setup to a fresh game reproduces an identical empty board on the other side.
  const other = new GoGame(9);
  const setup = parseSetup(buildSetup(new GoGame(13, 7.5)));
  other.komi = setup.komi;
  other.reset(setup.size);
  assert.deepEqual(snapshotGame(other), snapshotGame(new GoGame(13, 7.5)));
});
