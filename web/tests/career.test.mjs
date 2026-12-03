import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/career.js';

const roster = JSON.parse(readFileSync(new URL('../assets/roster.json', import.meta.url))).players;
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
globalThis.localStorage = mem();

function playSeason(st, winProb) {
  let r = 0.5, guard = 0;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (;;) {
    assert.ok(guard++ < 500, 'bucle sin fin');
    const a = C.nextAction(st);
    if (a.kind === 'sponsor') { C.chooseSponsor(st, 'topo'); continue; }
    if (a.kind === 'seasonEnd') return C.endSeason(st);
    if (a.kind === 'match') {
      const m = C.startLive(st);
      assert.ok(m.profile.noise > 0);
      let res;
      do res = C.recordFrame(st, rnd() < winProb); while (!res.done);
      C.finishLive(st);
      continue;
    }
    if (a.kind === 'simulate') { C.simulateRound(st); continue; }
    C.nextEvent(st);
  }
}

for (const tour of ['pool', 'snooker']) {
  test(`${tour}: una temporada completa termina con ranking, premios y noticias coherentes`, () => {
    const st = C.newCareer({ name: 'Choco', tour, roster, seed: 42 });
    assert.equal(st.players.length, 32);
    assert.equal(C.rankOf(st, 'me'), 32, 'el debutante empieza el último');
    const sum = playSeason(st, 0.85);
    assert.equal(sum.season, 1);
    assert.ok(sum.rank < 32, 'ganando casi siempre sube en el ranking');
    assert.ok(st.money > 0);
    assert.equal(st.history.length, C.CALENDARS[tour].length);
    assert.ok(st.me.level > 1, 'gana experiencia');
    assert.equal(st.season, 2);
    // JSON ida y vuelta
    const copy = JSON.parse(JSON.stringify(st));
    playSeason(copy, 0.2);
    assert.equal(copy.season, 3);
  });
}

test('cada cuadro de 16 tiene 15 partidos y un único campeón', () => {
  const st = C.newCareer({ name: 'X', tour: 'pool', roster, seed: 7 });
  C.chooseSponsor(st, 'tiza');
  C.prepareEvent(st);
  C.simulateEvent(st);
  const ev = st.event;
  assert.ok(ev.done);
  assert.deepEqual(ev.rounds.map((r) => r.length), [8, 4, 2, 1]);
  assert.equal(Object.values(ev.results).filter((k) => k === 'W').length, 1);
});

test('los atributos mejoran con puntos y cambian la partida', () => {
  const st = C.newCareer({ name: 'X', tour: 'pool', roster, seed: 1 });
  const m0 = C.playerMods(st.me);
  assert.equal(m0.guideCap.guide, 'basic');
  st.me.points = 30;
  for (let i = 0; i < 30; i++) C.spendPoint(st, i % 2 ? 'vision' : 'power');
  const m1 = C.playerMods(st.me);
  assert.ok(m1.powerMax > m0.powerMax);
  assert.notEqual(m1.guideCap.guide, 'basic');
  assert.equal(st.me.points, 0);
  assert.equal(C.spendPoint(st, 'power'), false);
});

test('la tienda cobra y desbloquea una sola vez', () => {
  globalThis.localStorage = mem();
  const st = C.newCareer({ name: 'X', tour: 'pool', roster, seed: 3 });
  st.money = 20000;
  assert.equal(C.buy(st, 'cue:cobra'), true);
  assert.equal(st.money, 5000);
  assert.equal(C.buy(st, 'cue:cobra'), false);
  assert.ok(C.loadUnlocks().includes('cue:cobra'));
});

test('retirarse no da puntos ni premio', () => {
  const st = C.newCareer({ name: 'X', tour: 'pool', roster, seed: 9 });
  C.chooseSponsor(st, 'tiza');
  C.simulateEvent(st);
  assert.equal(st.event.results.me, 'RET');
  assert.equal(st.money, 0);
  assert.equal(C.playerById(st, 'me').pts[1], 0);
});

for (const [mode, size] of [['eightBall', 16], ['snooker6', 8], ['heyball', 16]]) {
  test(`arcade ${mode}: torneo de ${size} jugable hasta el final sin tocar la carrera`, () => {
    globalThis.localStorage = mem();
    const def = C.CUSTOM_EVENT(mode, size);
    const st = C.newArcade({ def, level: 'hard', roster, seed: 5, name: 'Mei' });
    assert.equal(st.players.length, size);
    let guard = 0, a;
    while ((a = C.nextAction(st)).kind !== 'arcadeDone') {
      assert.ok(guard++ < 50);
      if (a.kind === 'match') { C.startLive(st); let r; do r = C.recordFrame(st, true); while (!r.done); C.finishLive(st); }
      else if (a.kind === 'simulate') C.simulateRound(st);
      else C.nextEvent(st);
    }
    assert.equal(st.trophies.length, 1, 'ganando todo es campeón');
    assert.equal(C.loadUnlocks().length, 0, 'el arcade no desbloquea trofeos de carrera');
    assert.equal(C.loadCareer(), null);
  });
}
