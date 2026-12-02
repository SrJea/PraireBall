import { V2ZERO, V3ZERO, QIDENT, v2 } from './vector.js';

// Estados de movimiento
export const STATIONARY = 0, SPINNING = 1, SLIDING = 2, ROLLING = 3, POCKETED = 4;

// Colores de snooker (valor = id de bola)
export const YELLOW = 2, GREEN = 3, BROWN = 4, BLUE = 5, PINK = 6, BLACK = 7;
export const SNOOKER_COLOURS = [YELLOW, GREEN, BROWN, BLUE, PINK, BLACK];
export const COLOUR_NAMES = { 2: 'Amarilla', 3: 'Verde', 4: 'Marrón', 5: 'Azul', 6: 'Rosa', 7: 'Negra' };

// kind: {t:'cue'} | {t:'pool', n} | {t:'red', i} | {t:'colour', c}
export function makeBall(id, kind, pos) {
  return {
    id, kind, pos, vel: V2ZERO, spin: V3ZERO, state: STATIONARY,
    orientation: QIDENT, pocket: null,
  };
}
export const cueBall = (pos) => makeBall(0, { t: 'cue' }, pos);
export const poolBall = (n, pos) => makeBall(n, { t: 'pool', n }, pos);
export const redBall = (i, pos) => makeBall(101 + i, { t: 'red', i }, pos);
export const colourBall = (c, pos) => makeBall(c, { t: 'colour', c }, pos);

export const isOnTable = (b) => b.state !== POCKETED;
export const isMoving = (b) => b.state !== STATIONARY && b.state !== POCKETED;
export const isRed = (b) => b.kind.t === 'red';
export const snookerColour = (b) => (b.kind.t === 'colour' ? b.kind.c : null);
export const snookerValue = (b) => (b.kind.t === 'red' ? 1 : b.kind.t === 'colour' ? b.kind.c : 0);
export const cloneBall = (b) => ({ ...b });
export const cloneBalls = (bs) => bs.map(cloneBall);
export { v2 };
