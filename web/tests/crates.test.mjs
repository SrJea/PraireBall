import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as K from '../src/crates.js';
import { BALL_SKINS, CUE_SKINS } from '../src/equipment-art.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const tables = JSON.parse(readFileSync(new URL('../assets/skins.json', import.meta.url))).skins;

test('cada objeto de caja existe y está bloqueado con su id', () => {
  for (const it of K.CRATE_ITEMS) {
    const list = it.kind === 'ball' ? BALL_SKINS : it.kind === 'cue' ? CUE_SKINS : tables;
    const skin = list.find((s) => s.id === it.skin);
    assert.ok(skin, `falta el acabado ${it.skin}`);
    assert.equal(skin.unlock, it.id);
    assert.ok(K.RARITIES[it.rarity]);
  }
  assert.equal(new Set(K.CRATE_ITEMS.map((i) => i.id)).size, K.CRATE_ITEMS.length);
  for (const t of K.CRATE_TYPES) assert.ok(Math.abs(Object.values(K.CRATES[t].odds).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test('ganar y abrir cajas sin repetir hasta completar la colección', () => {
  const s = mem();
  const got = [];
  K.onCrate((type) => got.push(type));
  assert.equal(K.openCrate('gold', Math.random, s), null);
  const n = K.CRATE_ITEMS.length;
  for (let i = 0; i < n + 2; i++) K.addCrate('bronze', 'x', s);
  assert.equal(got.length, n + 2);
  assert.equal(K.crateCount(s), n + 2);
  const seen = new Set();
  let r = 0.3;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) {
    const res = K.openCrate('bronze', rnd, s);
    assert.ok(res.item, 'debe dar objeto nuevo');
    assert.ok(!seen.has(res.item.id));
    seen.add(res.item.id);
  }
  assert.equal(K.ownedCrateItems(s).length, n);
  assert.equal(K.openCrate('bronze', rnd, s).refund, K.CRATES.bronze.refund);
  assert.equal(K.loadCrates(s).bronze, 1);
  K.onCrate(null);
});

test('caja según la ronda alcanzada', () => {
  assert.equal(K.crateForResult('W'), 'gold');
  assert.equal(K.crateForResult('F'), 'silver');
  assert.equal(K.crateForResult('SF'), 'bronze');
  assert.equal(K.crateForResult('QF'), null);
  assert.equal(K.crateForResult('W', { arcade: true, level: 'normal' }), 'silver');
  assert.equal(K.crateForResult('W', { arcade: true, level: 'legend' }), 'gold');
  assert.equal(K.crateForResult('SF', { arcade: true }), null);
});

test('siete colecciones de tres tacos únicos y bloqueados como premios', () => {
  const themed=K.CRATE_ITEMS.filter(i=>i.family), families=new Set(themed.map(i=>i.family));
  assert.equal(themed.length,21);assert.equal(families.size,7);
  for(const family of families) assert.deepEqual(themed.filter(i=>i.family===family).map(i=>i.rarity),['rare','epic','legendary']);
  assert.equal(CUE_SKINS[0].id,'ash','el acabado inicial sigue siendo Fresno');
  assert.equal(new Set(CUE_SKINS.map(s=>s.id)).size,CUE_SKINS.length);
});
