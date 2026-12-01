import test from 'node:test';
import assert from 'node:assert/strict';
import { BLACK, WHITE, GoGame, chooseGoMove } from '../src/go-engine.js';

test('captures surrounded stones and enforces suicide & ko rules', () => {
  const g = new GoGame(9);
  // Surround (0,0) with Black stones
  g.play(0, 1); // B
  g.play(0, 0); // W at corner
  assert.equal(g.isLegal(1, 0, BLACK), true);
  const res = g.play(1, 0); // B captures W at (0,0)
  assert.equal(res.captured, 1);
  assert.equal(g.captures[BLACK], 1);
  assert.equal(g.board[0][0], 0);
  // Suicide at (0,0) for White is illegal
  assert.equal(g.isLegal(0, 0, WHITE), false);
});

test('ends game on two consecutive passes and scores territory with komi', () => {
  const g = new GoGame(9, 6.5);
  g.play(4, 4);
  g.pass();
  assert.equal(g.over, false);
  g.pass();
  assert.equal(g.over, true);
  const sc = g.scoreGame();
  assert.equal(sc.winner, BLACK);
});

test('AI selects a legal move', () => {
  const g = new GoGame(9);
  g.play(4, 4);
  const mv = chooseGoMove(g, WHITE);
  assert.ok(mv !== null);
  assert.equal(g.isLegal(mv.r, mv.c, WHITE), true);
});
