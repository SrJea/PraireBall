// Reglas configurables (bar / personalizadas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameState, makePlayer, BAR_RULES, DEFAULT_RULES } from '../src/game-state.js';
import { SimulationResult } from '../src/engine.js';
import { POCKETED } from '../src/ball.js';

function mkResult(gs, events, pocketed = []) {
  const finalBalls = gs.balls.map((b) => (pocketed.includes(b.id) ? { ...b, state: POCKETED } : { ...b }));
  return new SimulationResult(events, [], finalBalls, [], 1);
}
const bb = (a, b, time = 0.1) => ({ type: 'ballBall', a, b, time, speed: 1 });
const cu = (ball, rail = true, time = 0.5) => ({ type: 'cushion', ball, rail, time, speed: 1 });
const pk = (ball, pocket = 0, time = 0.6) => ({ type: 'pocket', ball, pocket, time });
const players = () => [makePlayer('A'), makePlayer('B')];
const midGame = (gs) => { gs.isBreakShot = false; gs.tableOpen = false; gs.players[0].group = 'solids'; gs.players[1].group = 'stripes'; };

test('reglas por defecto: oficiales', () => {
  const gs = new GameState('eightBall', players(), 3);
  assert.deepEqual(gs.ruleset, DEFAULT_RULES);
  const old = GameState.restore({ ...gs, rules: undefined });
  assert.deepEqual(old.ruleset, DEFAULT_RULES, 'estados antiguos sin reglas siguen funcionando');
});
test('bar: la 8 en el saque gana', () => {
  const gs = new GameState('eightBall', players(), 3, BAR_RULES);
  const rep = gs.apply(mkResult(gs, [bb(0, 1), pk(8)], [8]));
  assert.ok(rep.frameOver);
  assert.equal(rep.winner, 0);
});
test('la 8 en el saque con blanca dentro pierde', () => {
  const gs = new GameState('eightBall', players(), 3, BAR_RULES);
  const rep = gs.apply(mkResult(gs, [bb(0, 1), pk(8), pk(0, 1)], [8, 0]));
  assert.equal(rep.winner, 1);
});
test('bar: falta deja la blanca detrás de la línea y no hay que cantar', () => {
  const gs = new GameState('eightBall', players(), 3, BAR_RULES);
  midGame(gs);
  const rep = gs.apply(mkResult(gs, [bb(0, 9), cu(9)]));
  assert.ok(rep.foul, 'bola del rival primero sigue siendo falta');
  assert.equal(gs.ballInHand, 'behindHeadString');
  // B ya solo tiene la 8: con reglas de bar no hace falta cantar tronera.
  gs.current = 1; gs.ballInHand = 'none';
  gs.balls = gs.balls.filter((b) => b.id === 0 || b.id === 8);
  assert.equal(gs.isShootingEight, true);
  assert.equal(gs.requiresCalledPocket, false);
});
test('bar: sin regla de banda', () => {
  const gs = new GameState('eightBall', players(), 3, BAR_RULES);
  midGame(gs);
  const rep = gs.apply(mkResult(gs, [bb(0, 1)]));
  assert.ok(!rep.foul);
});
test('falta solo cambio de turno: la blanca no se mueve', () => {
  const gs = new GameState('eightBall', players(), 3, { foulBallInHand: 'none' });
  midGame(gs);
  const rep = gs.apply(mkResult(gs, [bb(0, 1), pk(0)], [0]));
  assert.ok(rep.foul);
  assert.equal(gs.ballInHand, 'none');
  assert.ok(gs.cueBall.state !== POCKETED, 'la blanca vuelve a la mesa');
});
test('sin falta por bola equivocada', () => {
  const gs = new GameState('eightBall', players(), 3, { wrongBallFoul: false });
  midGame(gs);
  const rep = gs.apply(mkResult(gs, [bb(0, 9), cu(9)]));
  assert.ok(!rep.foul);
});
test('8 bolas sin cantar: meter la 8 en cualquier tronera gana', () => {
  const gs = new GameState('eightBall', players(), 3, { callPocket: false });
  midGame(gs);
  gs.balls = gs.balls.filter((b) => b.id === 0 || b.id === 8 || b.id > 8);
  assert.equal(gs.requiresCalledPocket, false);
  const rep = gs.apply(mkResult(gs, [bb(0, 8), pk(8, 3)], [8]), null);
  assert.equal(rep.winner, 0);
});
test('9 bolas sin tres faltas', () => {
  const gs = new GameState('nineBall', players(), 5, { threeFouls: false });
  gs.isBreakShot = false;
  gs.players[0].consecutiveFouls = 2;
  const rep = gs.apply(mkResult(gs, []));
  assert.ok(rep.foul);
  assert.ok(!rep.frameOver);
});
