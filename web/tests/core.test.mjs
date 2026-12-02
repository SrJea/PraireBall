import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulator, SimulationResult } from '../src/engine.js';
import { BALL_POOL, CUE_POOL, defaultOptions } from '../src/physics-params.js';
import { makeTableGeometry, makeMarkings, SPEC_POOL9, SPEC_SNOOKER12, POCKET } from '../src/table.js';
import { cueBall, poolBall, STATIONARY, POCKETED } from '../src/ball.js';
import { v2, vnorm, vsub, vangle, vscale, vadd, vdist } from '../src/vector.js';
import * as Racks from '../src/racks.js';
import { GameState, makePlayer } from '../src/game-state.js';
import * as AimGuide from '../src/aim-guide.js';
import { chooseShot } from '../src/ai.js';

const table = makeTableGeometry(SPEC_POOL9);
const sim = new Simulator(table, BALL_POOL, CUE_POOL, defaultOptions());
const R = BALL_POOL.R;
const shot = (o) => ({ angle: 0, power: 0, side: 0, vertical: 0, elevation: 0, ...o });
const NF = { recordFrames: false };

test('la bola se detiene y permanece en la mesa', () => {
  const r = sim.simulate([cueBall(v2(-1, 0))], shot({ power: 0.1 }), 0, NF);
  assert.equal(r.finalBalls[0].state, STATIONARY);
  assert.ok(r.finalBalls[0].pos.x > -1);
  assert.ok(table.isInsidePlayfield(r.finalBalls[0].pos, R, -1e-3));
});

function straight(vertical, power = 0.12) {
  const r = sim.simulate([cueBall(v2(-1, 0)), poolBall(1, v2(-0.8, 0))], shot({ power, vertical }), 0, NF);
  assert.equal(r.firstContactBallID, 1);
  return { cue: r.finalBalls[0].pos.x, obj: r.finalBalls[1].pos.x, contact: -0.8 - 2 * R };
}

test('stun: la blanca se queda cerca del punto de impacto', () => {
  const s = straight(-0.45, 0.2);
  assert.ok(Math.abs(s.cue - s.contact) < 0.12, `cue ${s.cue} contact ${s.contact}`);
  assert.ok(s.obj > 0);
});
test('draw: la blanca vuelve', () => {
  const s = straight(-1, 0.4);
  assert.ok(s.cue < s.contact - 0.1);
});
test('follow: la blanca sigue', () => {
  const s = straight(1);
  assert.ok(s.cue > s.contact + 0.1);
});
test('el efecto lateral cambia el ángulo de rebote en banda', () => {
  const exitX = (side) => sim.simulate([cueBall(v2(0.3, 0))], shot({ angle: Math.PI / 2, power: 0.08, side }), 0, NF).finalBalls[0].pos.x;
  const l = exitX(-1), c = exitX(0), rr = exitX(1);
  assert.ok(Math.abs(l - rr) > 0.02, `izq ${l} centro ${c} der ${rr}`);
});
test('rebote en banda', () => {
  const r = sim.simulate([cueBall(v2(0.3, 0.3))], shot({ angle: Math.PI / 2, power: 0.2 }), 0, NF);
  assert.ok(r.events.some((e) => e.type === 'cushion' && e.ball === 0 && e.rail));
  assert.ok(r.finalBalls[0].pos.y < 0.6);
});
test('tiro recto a la tronera superior derecha', () => {
  const target = table.pockets.find((p) => p.id === POCKET.topRight).mouth;
  const obj = v2(0.8, 0.3);
  const dir = vnorm(vsub(target, obj));
  const ghost = vsub(obj, vscale(dir, 2 * R));
  const cuePos = vsub(ghost, vscale(dir, 0.5));
  const aim = vangle(vsub(ghost, cuePos));
  const r = sim.simulate([cueBall(cuePos), poolBall(1, obj)], shot({ angle: aim, power: 0.4 }), 0, NF);
  assert.equal(r.pocketOf(1), POCKET.topRight);
});
test('el saque mantiene bolas en mesa/troneras, sin solapes, y es rápido', () => {
  const rack = Racks.eightBall(makeMarkings(SPEC_POOL9), R, 1);
  const balls = [cueBall(v2(-0.7, 0.05)), ...rack].sort((a, b) => a.id - b.id);
  const t0 = performance.now();
  const r = sim.simulate(balls, shot({ angle: vangle(vsub(rack[0].pos, balls[0].pos)), power: 1 }), 0, {});
  const ms = performance.now() - t0;
  console.log(`break: ${r.duration.toFixed(2)}s simulados, ${ms.toFixed(0)} ms, metidas ${r.pocketedIDs}, frames ${r.frames.length}`);
  const on = r.finalBalls.filter((b) => b.state !== POCKETED);
  for (const b of on) {
    assert.ok(table.isInsidePlayfield(b.pos, R, -2e-3), `bola ${b.id} fuera`);
    assert.equal(b.state, STATIONARY);
  }
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) assert.ok(vdist(on[i].pos, on[j].pos) > 2 * R - 1e-3);
  assert.ok(r.objectBallsThatHitCushion.size >= 4);
  assert.ok(ms < 400);
});
test('geometría de snooker', () => {
  const g = makeTableGeometry(SPEC_SNOOKER12);
  assert.equal(g.segments.length, 18);
  assert.equal(g.jaws.length, 12);
  assert.equal(g.pockets.length, 6);
  const m = makeMarkings(SPEC_SNOOKER12);
  assert.ok(Math.abs(m.baulkLineX - (-3.569 / 2 + 0.737)) < 1e-9);
  assert.ok(Math.abs(m.blackSpot.x - (3.569 / 2 - 0.324)) < 1e-9);
  assert.ok(m.yellowSpot.y < 0);
});

// ---------- Reglas ----------
function mkResult(gs, events, pocketed = []) {
  const finalBalls = gs.balls.map((b) => (pocketed.includes(b.id) ? { ...b, state: POCKETED } : { ...b }));
  return new SimulationResult(events, [], finalBalls, [], 1);
}
const bb = (a, b, time = 0.1) => ({ type: 'ballBall', a, b, time, speed: 1 });
const cu = (ball, rail = true, time = 0.5) => ({ type: 'cushion', ball, rail, time, speed: 1 });
const pk = (ball, pocket = 0, time = 0.6) => ({ type: 'pocket', ball, pocket, time });
const players = () => [makePlayer('A'), makePlayer('B')];

test('snooker: meter la negra con roja en juego = 7 para el rival', () => {
  const gs = new GameState('snooker15', players(), 1);
  const rep = gs.apply(mkResult(gs, [bb(0, 101), pk(7)], [7]));
  assert.ok(rep.foul);
  assert.equal(rep.foulPoints, 7);
  assert.equal(gs.players[1].score, 7);
  assert.equal(gs.current, 1);
  assert.ok(gs.ball(7).state !== POCKETED, 'la negra se recoloca');
});
test('snooker: fallar todo = 4 puntos', () => {
  const gs = new GameState('snooker15', players(), 1);
  const rep = gs.apply(mkResult(gs, []));
  assert.ok(rep.foul);
  assert.equal(rep.foulPoints, 4);
  assert.equal(gs.players[1].score, 4);
  assert.equal(gs.pendingDecision.kind, 'snookerFoul');
});
test('snooker: roja legal da 1 punto y pasa a color', () => {
  const gs = new GameState('snooker15', players(), 1);
  const rep = gs.apply(mkResult(gs, [bb(0, 101), pk(101)], [101]));
  assert.ok(!rep.foul);
  assert.equal(gs.players[0].score, 1);
  assert.equal(gs.snookerPhase.kind, 'colour');
  assert.ok(rep.turnContinues);
});
test('snooker: decisión tras falta', () => {
  const gs = new GameState('snooker15', players(), 1);
  gs.apply(mkResult(gs, []));
  gs.resolveSnookerFoulDecision(false, false);
  assert.equal(gs.current, 0);
});
test('8 bolas: meter la 8 antes de tiempo pierde', () => {
  const gs = new GameState('eightBall', players(), 3);
  gs.isBreakShot = false; gs.tableOpen = false;
  gs.players[0].group = 'solids'; gs.players[1].group = 'stripes';
  const rep = gs.apply(mkResult(gs, [bb(0, 1), pk(8)], [8]));
  assert.ok(rep.frameOver);
  assert.equal(rep.winner, 1);
  assert.equal(gs.players[1].framesWon, 1);
});
test('8 bolas: mesa abierta asigna grupo al meter lisa', () => {
  const gs = new GameState('eightBall', players(), 3);
  gs.isBreakShot = false;
  const rep = gs.apply(mkResult(gs, [bb(0, 15), pk(2), cu(0)], [2]));
  assert.ok(!rep.foul);
  assert.equal(gs.players[0].group, 'solids');
  assert.ok(rep.turnContinues);
});
test('9 bolas: meter la 9 legalmente gana', () => {
  const gs = new GameState('nineBall', players(), 5);
  gs.isBreakShot = false;
  gs.balls = gs.balls.filter((b) => b.id === 0 || b.id === 9);
  const rep = gs.apply(mkResult(gs, [bb(0, 9), pk(9)], [9]));
  assert.ok(rep.frameOver);
  assert.equal(rep.winner, 0);
});
test('heyball: saque ilegal es falta con bola en mano', () => {
  const gs = new GameState('heyball', players(), 7);
  const rep = gs.apply(mkResult(gs, [bb(0, 1), cu(0)]));
  assert.ok(rep.foul);
  assert.equal(gs.current, 1);
  assert.notEqual(gs.ballInHand, 'none');
});
test('GameState se clona y restaura', () => {
  const gs = new GameState('eightBall', players(), 9);
  const c = gs.clone();
  assert.equal(c.legalTargets.length, 15);
  c.current = 1;
  assert.equal(gs.current, 0);
  assert.equal(gs.requiresCalledPocket, false);
});

// ---------- Guía e IA ----------
test('guía geométrica detecta la bola objetivo', () => {
  const gs = new GameState('eightBall', players(), 1);
  const rackBall = gs.balls.filter((b) => b.id !== 0).sort((a, b) => a.pos.x - b.pos.x)[0];
  const g = AimGuide.geometric(gs, vangle(vsub(rackBall.pos, gs.cueBall.pos)), 0, 0);
  assert.equal(g.targetID, rackBall.id);
  const p = AimGuide.physical(gs, shot({ angle: vangle(vsub(rackBall.pos, gs.cueBall.pos)), power: 0.5 }), defaultOptions());
  assert.ok(p.cue.length > 1);
});
test('la IA devuelve un golpe válido en cada modo', () => {
  for (const mode of ['snooker6', 'eightBall', 'nineBall', 'heyball']) {
    const gs = new GameState(mode, players(), 11);
    const t0 = performance.now();
    const plan = chooseShot(gs, 'media');
    console.log(`IA ${mode}: ${(performance.now() - t0).toFixed(0)} ms`);
    assert.ok(Number.isFinite(plan.shot.angle));
    assert.ok(plan.shot.power > 0);
  }
});
