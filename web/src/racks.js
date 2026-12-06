// Colocación de bolas (portado de Racks.swift).
import { v2 } from './vector.js';
import { makeBall, poolBall, redBall, colourBall, SNOOKER_COLOURS, YELLOW, GREEN, BROWN, BLUE, PINK, BLACK } from './ball.js';

/** PRNG determinista (mulberry32). */
export function makeRNG(seed) {
  let a = (Math.floor(seed) >>> 0) ^ 0x9e3779b9;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return next;
}
function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function triangle(apex, rows, R) {
  const d = 2 * R + 0.0002;
  const out = [];
  for (let k = 0; k < rows; k++) {
    const row = [];
    for (let j = 0; j <= k; j++) row.push(v2(apex.x + k * d * Math.sqrt(3) / 2, (j - k / 2) * d));
    out.push(row);
  }
  return out;
}

export function eightBall(m, R, seed) {
  const rng = makeRNG(seed);
  const pos = triangle(m.footSpot, 5, R).flat();
  const solids = shuffled(range(1, 7), rng);
  const stripes = shuffled(range(9, 15), rng);
  const order = new Array(15).fill(0);
  order[4] = 8;
  const solidLeft = rng() < 0.5;
  order[10] = solidLeft ? solids.pop() : stripes.pop();
  order[14] = solidLeft ? stripes.pop() : solids.pop();
  const rest = shuffled(solids.concat(stripes), rng);
  for (let i = 0; i < 15; i++) if (order[i] === 0) order[i] = rest.pop();
  return order.map((n, i) => poolBall(n, pos[i]));
}

export function nineBall(m, R, seed) {
  const rng = makeRNG(seed);
  const d = 2 * R + 0.0002;
  const h = d * Math.sqrt(3) / 2;
  const positions = [];
  [1, 2, 3, 2, 1].forEach((count, k) => {
    for (let j = 0; j < count; j++) positions.push(v2(m.footSpot.x + k * h, (j - (count - 1) / 2) * d));
  });
  const others = shuffled(range(2, 8), rng);
  return positions.map((p, i) => {
    const n = i === 0 ? 1 : i === 4 ? 9 : others.pop();
    return poolBall(n, p);
  });
}

export function spotFor(c, m) {
  switch (c) {
    case YELLOW: return m.yellowSpot;
    case GREEN: return m.greenSpot;
    case BROWN: return m.brownSpot;
    case BLUE: return m.blueSpot;
    case PINK: return m.pinkSpot;
    default: return m.blackSpot;
  }
}

export function snooker(m, R, reds) {
  const balls = [];
  const rows = reds === 6 ? 3 : 5;
  const apex = v2(m.pinkSpot.x + 2 * R + 0.001, 0);
  const pos = triangle(apex, rows, R).flat();
  pos.slice(0, reds).forEach((p, i) => balls.push(redBall(i, p)));
  for (const c of SNOOKER_COLOURS) balls.push(colourBall(c, spotFor(c, m)));
  return balls;
}
export { BLACK };

/** Sinuca brasileña: colores en sus marcas y la roja en el campo superior, entre la rosa y la banda. */
export function sinuca(m, R, width) {
  const balls = [redBall(0, v2(m.pinkSpot.x, width / 4))];
  for (const c of SNOOKER_COLOURS) balls.push(colourBall(c, spotFor(c, m)));
  return balls;
}

/** Bolinho: la 1 delante y la 2 y la 3 detrás, en el punto de pie. */
export function bolinho(m, R) {
  const pos = triangle(m.footSpot, 2, R).flat();
  return [poolBall(1, pos[0]), poolBall(2, pos[1]), poolBall(3, pos[2])];
}

/** Pirámide rusa: 15 bolas blancas numeradas en triángulo (la roja es la bola de tiro). */
export function pyramid(m, R) {
  const pos = triangle(m.footSpot, 5, R).flat();
  return pos.map((p, i) => makeBall(i + 1, { t: 'pyr', n: i + 1 }, p));
}
