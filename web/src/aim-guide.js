// Guías de apuntado (portado de AimGuide.swift).
import { v2, vadd, vsub, vscale, vnorm, vdot, vlen, vlen2, vdist, v2angle, clamp, V2ZERO } from './vector.js';
import { isOnTable } from './ball.js';
import { isMiddlePocket } from './table.js';
import { Simulator, makeShot } from './engine.js';

export function cast(start, direction, balls, ignoring, table, R, maxBounces, maxLength = 12) {
  let p = start;
  let d = vnorm(direction);
  const points = [p];
  let travelled = 0;
  const hl = table.halfLength - R, hw = table.halfWidth - R;
  for (let bounce = 0; bounce <= maxBounces; bounce++) {
    let tBall = Infinity, hitID = null;
    for (const b of balls) {
      if (!isOnTable(b) || ignoring.has(b.id)) continue;
      const s = vsub(b.pos, p);
      const proj = vdot(s, d);
      if (!(proj > 0)) continue;
      const perp2 = vlen2(s) - proj * proj;
      const r2 = 4 * R * R;
      if (!(perp2 < r2)) continue;
      const t = proj - Math.sqrt(r2 - perp2);
      if (t >= -1e-9 && t < tBall) { tBall = Math.max(0, t); hitID = b.id; }
    }
    let tWall = Infinity;
    let normal = V2ZERO;
    if (d.x > 1e-12) { const t = (hl - p.x) / d.x; if (t < tWall) { tWall = t; normal = v2(-1, 0); } }
    if (d.x < -1e-12) { const t = (-hl - p.x) / d.x; if (t < tWall) { tWall = t; normal = v2(1, 0); } }
    if (d.y > 1e-12) { const t = (hw - p.y) / d.y; if (t < tWall) { tWall = t; normal = v2(0, -1); } }
    if (d.y < -1e-12) { const t = (-hw - p.y) / d.y; if (t < tWall) { tWall = t; normal = v2(0, 1); } }
    tWall = Math.max(0, tWall);

    let tPocket = Infinity, pocketID = null;
    for (const pk of table.pockets) {
      const s = vsub(pk.center, p);
      const proj = vdot(s, d);
      if (!(proj > 0)) continue;
      const perp2 = vlen2(s) - proj * proj;
      const r = pk.radius * 0.95;
      if (!(perp2 < r * r)) continue;
      const t = proj - Math.sqrt(r * r - perp2);
      if (t < tPocket) { tPocket = Math.max(0, t); pocketID = pk.id; }
    }

    const tMin = Math.min(tBall, tWall, tPocket, maxLength - travelled);
    const hit = vadd(p, vscale(d, tMin));
    points.push(hit);
    travelled += tMin;
    if (tMin === tBall && hitID != null) return { points, end: { type: 'ball', id: hitID, ghost: hit } };
    if (tMin === tPocket && pocketID != null) return { points, end: { type: 'pocket', id: pocketID } };
    if (travelled >= maxLength - 1e-9 || bounce === maxBounces) break;
    const pk = table.pockets.find((q) => vdist(q.mouth, hit)
      < (isMiddlePocket(q.id) ? table.spec.sidePocketWidth : table.spec.cornerPocketWidth) * 0.55);
    if (pk) return { points, end: { type: 'pocket', id: pk.id } };
    d = vsub(d, vscale(normal, 2 * vdot(d, normal)));
    p = vadd(hit, vscale(d, 1e-6));
  }
  return { points, end: { type: 'open' } };
}

export function geometric(state, angle, cueBounces, objectBounces, deflectBounces = 0) {
  const cue = state.cueBall;
  const R = state.R, table = state.table;
  const dir = v2angle(angle);
  const ray = cast(cue.pos, dir, state.balls, new Set([0]), table, R, cueBounces);
  const target = ray.end.type === 'ball' ? state.ball(ray.end.id) : null;
  if (!target) return { cueRay: ray, targetID: null, ghost: null, objectRay: null, cueDeflection: [], cutAngle: 0 };
  const ghost = ray.end.ghost;
  const pts = ray.points;
  const incoming = vnorm(vsub(pts[pts.length - 1], pts[pts.length - 2]));
  const n = vnorm(vsub(target.pos, ghost));
  const cosCut = clamp(vdot(incoming, n), -1, 1);
  const objLen = objectBounces > 0 ? 1.2 + 3.5 * cosCut : Math.max(0.25, 2.5 * cosCut);
  const objRay = cast(target.pos, n, state.balls, new Set([0, target.id]), table, R, objectBounces, objLen);
  const tangent = vsub(incoming, vscale(n, vdot(incoming, n)));
  const tl = vlen(tangent);
  let deflection = [];
  if (tl > 1e-6) {
    if (deflectBounces > 0) {
      // Trayectoria de la blanca tras el choque (regla de los 90º) con rebotes en banda.
      deflection = cast(ghost, tangent, state.balls, new Set([0, target.id]), table, R, deflectBounces, 0.6 + 2.2 * tl).points;
    } else {
      const len = 0.6 * tl + 0.05;
      deflection = [ghost, vadd(ghost, vscale(tangent, len / tl))];
    }
  }
  return { cueRay: ray, targetID: target.id, ghost, objectRay: objRay, cueDeflection: deflection, cutAngle: Math.acos(cosCut) };
}

export function physical(state, shot, options, seconds = 4) {
  const sim = new Simulator(state.table, state.physics, state.cueSpecs, options);
  const res = sim.simulate(state.balls, shot, state.cueIndex, {
    recordFrames: false, recordPaths: true, stopAfterTime: seconds,
  });
  const first = res.firstContactBallID;
  const objIdx = first != null ? state.balls.findIndex((b) => b.id === first) : -1;
  return {
    cue: res.paths[state.cueIndex],
    object: objIdx >= 0 ? res.paths[objIdx] : [],
    objectID: first,
    events: res.events,
  };
}
export { makeShot };

/**
 * Trayectoria real de la blanca tras el primer contacto (incluye efecto: retroceso,
 * seguimiento, lateral en banda y massé). Parte del punto de la trayectoria simulada más
 * cercano a la bola fantasma y se corta tras `bounces` cambios bruscos de dirección
 * (bandas o bolas) o al llegar a `maxLen` metros.
 */
export function postContactPath(cuePath, ghost, bounces, maxLen) {
  if (!cuePath || cuePath.length < 2) return [];
  let start = 0;
  if (ghost) {
    let bd = Infinity;
    for (let i = 0; i < cuePath.length; i++) {
      const d = Math.hypot(cuePath[i].x - ghost.x, cuePath[i].y - ghost.y);
      if (d < bd) { bd = d; start = i; }
    }
  }
  const out = [ghost || cuePath[0]];
  let len = 0, turns = 0, prevDir = null;
  for (let i = start + 1; i < cuePath.length; i++) {
    const a = out[out.length - 1], b = cuePath[i];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < 0.012 && i < cuePath.length - 1) continue; // simplificar: un punto cada ~1 cm
    const dir = { x: dx / d, y: dy / d };
    if (prevDir && dir.x * prevDir.x + dir.y * prevDir.y < Math.cos(35 * Math.PI / 180)) {
      turns++;
      if (turns > bounces) { out.push(a); break; }
    }
    if (len + d > maxLen) {
      const k = (maxLen - len) / d;
      out.push({ x: a.x + dx * k, y: a.y + dy * k });
      break;
    }
    out.push(b); len += d; prevDir = dir;
  }
  return out;
}
