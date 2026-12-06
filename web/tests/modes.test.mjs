// Sinuca brasileña y bola 8 a puntos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameState, makePlayer, MODES } from '../src/game-state.js';
import { SimulationResult } from '../src/engine.js';
import { POCKETED, isOnTable } from '../src/ball.js';

function mkResult(gs, events, pocketed = []) {
  const finalBalls = gs.balls.map((b) => (pocketed.includes(b.id) ? { ...b, state: POCKETED } : { ...b }));
  return new SimulationResult(events, [], finalBalls, [], 1);
}
const bb = (a, b, time = 0.1) => ({ type: 'ballBall', a, b, time, speed: 1 });
const cu = (ball, rail = true, time = 0.5) => ({ type: 'cushion', ball, rail, time, speed: 1 });
const pk = (ball, pocket = 0, time = 0.6) => ({ type: 'pocket', ball, pocket, time });
const players = () => [makePlayer('A'), makePlayer('B')];
const RED = 101;

test('sinuca: mesa, bolas y troneras más estrechas que el snooker', () => {
  const gs = new GameState('sinuca', players(), 1);
  assert.deepEqual(gs.balls.map((b) => b.id), [0, 2, 3, 4, 5, 6, 7, RED]);
  assert.equal(gs.table.spec.length, 2.84);
  assert.ok(MODES.sinuca.spec.cornerPocketWidth < MODES.snooker15.spec.cornerPocketWidth);
  assert.equal(gs.sinucaOnBall(), RED);
  assert.equal(gs.ballInHand, 'inD');
  assert.ok(gs.isScored);
});

test('sinuca: bola de la vez metida suma y da tiro libre', () => {
  const gs = new GameState('sinuca', players(), 1);
  const rep = gs.apply(mkResult(gs, [bb(0, RED), pk(RED)], [RED]));
  assert.ok(!rep.foul && rep.turnContinues);
  assert.equal(gs.players[0].score, 1);
  assert.equal(gs.sinucaState, 'free');
  assert.equal(gs.sinucaOnBall(), 2, 'ahora la amarilla');
  // tiro libre a la negra: suma 7, vuelve a su marca y no hay castigo
  const rep2 = gs.apply(mkResult(gs, [bb(0, 7), pk(7)], [7]));
  assert.ok(!rep2.foul);
  assert.equal(gs.players[0].score, 8);
  assert.ok(isOnTable(gs.ball(7)));
  assert.equal(gs.sinucaState, 'start');
});

test('sinuca: numerada con castigo que no entra da 7 al rival y bola en mano en la D', () => {
  const gs = new GameState('sinuca', players(), 1);
  const rep = gs.apply(mkResult(gs, [bb(0, 6), cu(6)]));
  assert.ok(rep.foul);
  assert.equal(gs.players[1].score, 7);
  assert.equal(gs.current, 1);
  assert.equal(gs.ballInHand, 'inD');
});

test('sinuca: numerada con castigo metida obliga a la bola de la vez', () => {
  const gs = new GameState('sinuca', players(), 1);
  gs.apply(mkResult(gs, [bb(0, 7), pk(7)], [7]));
  assert.equal(gs.players[0].score, 7);
  assert.equal(gs.sinucaState, 'mustOn');
  assert.deepEqual(gs.legalTargets, [RED]);
  const rep = gs.apply(mkResult(gs, [bb(0, 5), cu(5)]));
  assert.ok(rep.foul);
  assert.equal(gs.players[1].score, 7);
});

test('sinuca: tocar la bola de la vez sin meter es cambio de turno sin castigo', () => {
  const gs = new GameState('sinuca', players(), 1);
  const rep = gs.apply(mkResult(gs, [bb(0, RED), cu(RED)]));
  assert.ok(!rep.foul && !rep.turnContinues);
  assert.equal(gs.players[1].score, 0);
  assert.equal(gs.current, 1);
});

test('sinuca: blanca a tronera es falta y la bola metida vuelve', () => {
  const gs = new GameState('sinuca', players(), 1);
  const rep = gs.apply(mkResult(gs, [bb(0, RED), pk(RED), pk(0, 2)], [RED, 0]));
  assert.ok(rep.foul);
  assert.ok(isOnTable(gs.ball(RED)));
  assert.equal(gs.players[0].score, 0);
});

test('sinuca: al meter la última gana quien más puntos tiene', () => {
  const gs = new GameState('sinuca', players(), 1);
  gs.balls = gs.balls.map((b) => (b.id !== 0 && b.id !== 7 ? { ...b, state: POCKETED } : b));
  gs.players[0].score = 20; gs.players[1].score = 30;
  const rep = gs.apply(mkResult(gs, [bb(0, 7), pk(7)], [7]));
  assert.ok(rep.frameOver);
  assert.equal(rep.winner, 1);
});

test('bola 8 a puntos: cada bola suma su número y la falta da 4 al rival', () => {
  const gs = new GameState('points8', players(), 3);
  assert.equal(gs.points8Remaining(), 120);
  gs.isBreakShot = false;
  const rep = gs.apply(mkResult(gs, [bb(0, 12), pk(12), pk(8, 1)], [12, 8]));
  assert.ok(!rep.foul && rep.turnContinues);
  assert.equal(gs.players[0].score, 20);
  const rep2 = gs.apply(mkResult(gs, [bb(0, 3), pk(3), pk(0, 2)], [3, 0]));
  assert.ok(rep2.foul);
  assert.equal(gs.players[1].score, 4);
  assert.ok(isOnTable(gs.ball(3)), 'la bola metida en falta vuelve');
  assert.equal(gs.current, 1);
});

test('bola 8 a puntos: mesa vacía, gana el de más puntos', () => {
  const gs = new GameState('points8', players(), 3);
  gs.isBreakShot = false;
  gs.balls = gs.balls.map((b) => (b.id !== 0 && b.id !== 15 ? { ...b, state: POCKETED } : b));
  gs.players[0].score = 50; gs.players[1].score = 60;
  const rep = gs.apply(mkResult(gs, [bb(0, 15), pk(15)], [15]));
  assert.ok(rep.frameOver);
  assert.equal(rep.winner, 0, '50 + 15 = 65 > 60');
});

const midGame = (gs) => { gs.isBreakShot = false; gs.tableOpen = false; gs.players[0].group = 'solids'; gs.players[1].group = 'stripes'; };

test('sinuquinha: sin bola en mano y el rival retira su bola más baja', () => {
  const gs = new GameState('sinuquinha', players(), 3);
  assert.equal(gs.R, 0.026);
  assert.ok(gs.table.spec.length < 2.1);
  midGame(gs);
  const rep = gs.apply(mkResult(gs, [bb(0, 9), cu(9)]));
  assert.ok(rep.foul);
  assert.equal(gs.current, 1);
  assert.equal(gs.ballInHand, 'none');
  assert.equal(rep.removedID, 9, 'B (rayadas) retira la 9');
  assert.ok(!isOnTable(gs.ball(9)));
});

test('sinuquinha: blanca a tronera vuelve a la cabecera sin bola en mano', () => {
  const gs = new GameState('sinuquinha', players(), 3);
  midGame(gs);
  const rep = gs.apply(mkResult(gs, [bb(0, 1), pk(0, 2)], [0]));
  assert.ok(rep.foul);
  assert.ok(isOnTable(gs.cueBall));
  assert.equal(gs.ballInHand, 'none');
});

test('bolinho: vale cualquier bola y gana quien mete la última', () => {
  const gs = new GameState('bolinho', players(), 3);
  assert.deepEqual(gs.objectBallsOnTable.map((b) => b.id).sort(), [1, 2, 3]);
  gs.isBreakShot = false;
  let rep = gs.apply(mkResult(gs, [bb(0, 3), pk(3)], [3]));
  assert.ok(rep.turnContinues);
  rep = gs.apply(mkResult(gs, [bb(0, 2), pk(2), pk(0, 1)], [2, 0]));
  assert.ok(rep.foul);
  assert.ok(isOnTable(gs.ball(2)), 'la bola metida en falta vuelve');
  assert.equal(gs.current, 1);
  gs.balls = gs.balls.map((b) => (b.id === 2 ? { ...b, state: POCKETED } : b));
  rep = gs.apply(mkResult(gs, [bb(0, 1), pk(1)], [1]));
  assert.ok(rep.frameOver);
  assert.equal(rep.winner, 1);
});

test('pirámide: bolas blancas, tirar con cualquiera y llegar a 8', () => {
  const gs = new GameState('pyramid', players(), 3);
  assert.equal(gs.objectBallsOnTable.length, 15);
  assert.equal(gs.cueBall.kind.t, 'pyrcue');
  assert.equal(gs.R, 0.034);
  gs.isBreakShot = false; gs.ballInHand = 'none';
  const k = gs.ball(5).kind;
  assert.ok(gs.selectStriker(5));
  assert.deepEqual(gs.cueBall.kind, k, 'la bola elegida pasa a ser la de tiro');
  // Mete otra y también la de tiro: 2 puntos y sigue con bola en mano.
  let rep = gs.apply(mkResult(gs, [bb(0, 7), pk(7), pk(0, 2)], [7, 0]));
  assert.equal(gs.players[0].score, 2);
  assert.ok(rep.turnContinues);
  assert.equal(gs.ballInHand, 'behindHeadString');
  // Falta: +1 para el rival y retira una bola.
  const before = gs.objectBallsOnTable.length;
  rep = gs.apply(mkResult(gs, []));
  assert.ok(rep.foul);
  assert.equal(gs.players[1].score, 1);
  assert.equal(gs.objectBallsOnTable.length, before - 1);
  gs.players[1].score = 7;
  gs.ballInHand = 'none';
  rep = gs.apply(mkResult(gs, [bb(0, 3), pk(3)], [3]));
  assert.ok(rep.frameOver);
  assert.equal(rep.winner, 1);
});
