import { THEMED_CUES } from './cue-editions.js';
// Cajas de premio: se ganan en torneos (carrera y arcade), al subir de nivel, al cerrar la
// temporada en el top 8 y, a veces, al ganar partidas rápidas u online. Cada caja da un objeto
// exclusivo (bolas, taco o tapete) que no se puede conseguir de otra forma.
// Sin dependencias de la UI: se puede probar en Node con un localStorage falso.

export const CRATES_KEY = 'praireball.crates.v1';
const UNLOCKS_KEY = 'praireball.unlocks.v1'; // el mismo que usa career.js

export const CRATE_TYPES = ['bronze', 'silver', 'gold'];
export const CRATES = {
  bronze: { name: 'Caja de bronce', color: '#c98a4b', odds: { common: 0.72, rare: 0.23, epic: 0.05, legendary: 0 }, refund: 800 },
  silver: { name: 'Caja de plata', color: '#c4ccd6', odds: { common: 0.40, rare: 0.42, epic: 0.15, legendary: 0.03 }, refund: 2000 },
  gold: { name: 'Caja de oro', color: '#f2c94c', odds: { common: 0.10, rare: 0.40, epic: 0.35, legendary: 0.15 }, refund: 5000 },
};
export const RARITIES = {
  common: { name: 'Común', color: '#9fb7a8' },
  rare: { name: 'Rara', color: '#4cb6ff' },
  epic: { name: 'Épica', color: '#b277ff' },
  legendary: { name: 'Legendaria', color: '#ffb02e' },
};
const ORDER = ['common', 'rare', 'epic', 'legendary'];

// id = id de desbloqueo; skin = id del acabado en equipment-art.js (bolas, taco) o skins.json (tapete).
export const CRATE_ITEMS = [
  ...THEMED_CUES.map(s => ({id:s.unlock,kind:'cue',skin:s.id,name:s.name,rarity:s.rarity,family:s.family})),
  { id: 'ball:crate-candy', kind: 'ball', skin: 'candy', name: 'Bolas Caramelo', rarity: 'common' },
  { id: 'ball:crate-sunset', kind: 'ball', skin: 'sunset', name: 'Bolas Atardecer', rarity: 'common' },
  { id: 'ball:crate-ruby', kind: 'ball', skin: 'ruby', name: 'Bolas Rubí', rarity: 'rare' },
  { id: 'ball:crate-emerald', kind: 'ball', skin: 'emerald', name: 'Bolas Esmeralda', rarity: 'epic' },
  { id: 'ball:crate-obsidian', kind: 'ball', skin: 'obsidian', name: 'Bolas Obsidiana', rarity: 'legendary' },
  { id: 'cue:crate-sakura', kind: 'cue', skin: 'sakura', name: 'Taco Sakura', rarity: 'common' },
  { id: 'cue:crate-arena', kind: 'cue', skin: 'arena', name: 'Taco Arena', rarity: 'common' },
  { id: 'cue:crate-lava', kind: 'cue', skin: 'lava', name: 'Taco Lava', rarity: 'rare' },
  { id: 'cue:crate-neon', kind: 'cue', skin: 'neon-cue', name: 'Taco Neón', rarity: 'epic' },
  { id: 'cue:crate-dragon', kind: 'cue', skin: 'dragon', name: 'Taco Dragón', rarity: 'legendary' },
  { id: 'table:crate-coral', kind: 'table', skin: 'crate-coral', name: 'Tapete Coral', rarity: 'common' },
  { id: 'table:crate-ambar', kind: 'table', skin: 'crate-ambar', name: 'Tapete Ámbar', rarity: 'common' },
  { id: 'table:crate-glaciar', kind: 'table', skin: 'crate-glaciar', name: 'Tapete Glaciar', rarity: 'rare' },
  { id: 'table:crate-carmesi', kind: 'table', skin: 'crate-carmesi', name: 'Tapete Carmesí', rarity: 'rare' },
  { id: 'table:crate-esmeralda', kind: 'table', skin: 'crate-esmeralda', name: 'Tapete Esmeralda real', rarity: 'epic' },
  { id: 'table:crate-onix', kind: 'table', skin: 'crate-onix', name: 'Tapete Ónix', rarity: 'legendary' },
];
export const isCrateUnlock = (id) => !!id && CRATE_ITEMS.some((i) => i.id === id);

const store = (s) => s ?? globalThis.localStorage;
const read = (key, def, s) => { try { return JSON.parse(store(s)?.getItem(key) || 'null') ?? def; } catch { return def; } };
const write = (key, v, s) => { try { store(s)?.setItem(key, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

export function loadCrates(s) {
  const c = read(CRATES_KEY, {}, s);
  return { bronze: c.bronze | 0, silver: c.silver | 0, gold: c.gold | 0, opened: c.opened | 0 };
}
export const crateCount = (s) => { const c = loadCrates(s); return c.bronze + c.silver + c.gold; };

let listener = null;
/** La UI se apunta para avisar cuando se gana una caja. */
export function onCrate(fn) { listener = fn; }

/** Suma una caja. `reason` es el texto del aviso (p. ej. «Campeón del Open de Sheffield»). */
export function addCrate(type, reason = '', s) {
  if (!CRATES[type]) return;
  const c = loadCrates(s);
  c[type]++;
  write(CRATES_KEY, c, s);
  try { listener?.(type, reason); } catch (e) { console.warn(e); }
}

/** Caja por la ronda alcanzada en un torneo (null si no hay). */
export function crateForResult(reached, { arcade = false, level = 'normal' } = {}) {
  if (arcade) {
    if (reached === 'W') return level === 'hard' || level === 'legend' ? 'gold' : 'silver';
    if (reached === 'F') return 'bronze';
    return null;
  }
  return { W: 'gold', F: 'silver', SF: 'bronze' }[reached] || null;
}

function pickRarity(odds, rnd) {
  let x = rnd(), acc = 0;
  for (const r of ORDER) { acc += odds[r] || 0; if (x < acc) return r; }
  return 'common';
}

/**
 * Abre una caja. Devuelve { item } con un objeto nuevo, { refund } si ya se tiene todo
 * (dinero para la carrera) o null si no quedan cajas de ese tipo.
 */
export function openCrate(type, rnd = Math.random, s) {
  const c = loadCrates(s);
  if (!CRATES[type] || c[type] <= 0) return null;
  c[type]--; c.opened++;
  write(CRATES_KEY, c, s);
  const owned = read(UNLOCKS_KEY, [], s);
  const free = CRATE_ITEMS.filter((i) => !owned.includes(i.id));
  if (!free.length) return { type, refund: CRATES[type].refund };
  const want = pickRarity(CRATES[type].odds, rnd);
  // Si de esa rareza ya está todo, la más cercana con objetos pendientes (primero hacia abajo).
  const wi = ORDER.indexOf(want);
  const tryOrder = [want, ...ORDER.slice(0, wi).reverse(), ...ORDER.slice(wi + 1)];
  let pool = [];
  for (const r of tryOrder) { pool = free.filter((i) => i.rarity === r); if (pool.length) break; }
  const item = pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
  owned.push(item.id);
  write(UNLOCKS_KEY, owned, s);
  return { type, item };
}

export const ownedCrateItems = (s) => { const o = read(UNLOCKS_KEY, [], s); return CRATE_ITEMS.filter((i) => o.includes(i.id)); };
