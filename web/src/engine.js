// Simulador por subpasos con detección continua de colisiones (portado de Engine.swift).
import { v2, vsub, vlen, vdist, vnorm, vperp, vdot, clamp, qintegrate, v3add, v3scale } from './vector.js';
import { STATIONARY, POCKETED, isOnTable, isMoving } from './ball.js';
import { evolve } from './motion.js';
import { cueStrike, ballBall, ballCushion } from './collisions.js';

export const MAX_TIP_OFFSET = 0.5;

export const makeShot = (o = {}) => ({ angle: 0, power: 0, side: 0, vertical: 0, elevation: 0, ...o });

/** Resultado de una simulación; añade helpers equivalentes a SimulationResult.swift. */
export class SimulationResult {
  constructor(events, frames, finalBalls, paths, duration) {
    this.events = events; this.frames = frames; this.finalBalls = finalBalls;
    this.paths = paths; this.duration = duration;
  }
  get firstContactBallID() {
    for (const e of this.events) {
      if (e.type === 'ballBall') {
        if (e.a === 0) return e.b;
        if (e.b === 0) return e.a;
      }
    }
    return null;
  }
  get pocketedIDs() { return this.events.filter((e) => e.type === 'pocket').map((e) => e.ball); }
  pocketOf(id) {
    for (const e of this.events) if (e.type === 'pocket' && e.ball === id) return e.pocket;
    return null;
  }
  get railAfterFirstContact() {
    const first = this.events.findIndex((e) => e.type === 'ballBall' && (e.a === 0 || e.b === 0));
    if (first < 0) return false;
    for (let i = first; i < this.events.length; i++) if (this.events[i].type === 'cushion') return true;
    return false;
  }
  get objectBallsThatHitCushion() {
    const s = new Set();
    for (const e of this.events) if (e.type === 'cushion' && e.ball !== 0) s.add(e.ball);
    return s;
  }
}

export const defaultConfig = () => ({
  maxTime: 60, recordFrames: true, frameInterval: 1 / 60, recordPaths: false,
  pathBalls: null, stopAfterBallBallCollisions: null, stopAfterTime: null,
});

// ---- Tiempos de impacto (fracción del subpaso, movimiento lineal) ----
export function ballBallTOI(p0x, p0y, dpx, dpy, q0x, q0y, dqx, dqy, dist) {
  const sx = q0x - p0x, sy = q0y - p0y;
  const dx = dqx - dpx, dy = dqy - dpy;
  const c = sx * sx + sy * sy - dist * dist;
  const b = 2 * (sx * dx + sy * dy);
  if (c <= 0) return b < 0 ? 0 : null;
  const a = dx * dx + dy * dy;
  if (!(a > 1e-18) || !(b < 0)) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const f = (-b - Math.sqrt(disc)) / (2 * a);
  return f >= 0 && f <= 1 ? f : null;
}

export function segmentTOI(p0, d, s, R) {
  const abx = s.b.x - s.a.x, aby = s.b.y - s.a.y;
  const len = Math.sqrt(abx * abx + aby * aby);
  if (!(len > 1e-9)) return null;
  const ux = abx / len, uy = aby / len;
  const nx = -uy, ny = ux;
  const d0 = (p0.x - s.a.x) * nx + (p0.y - s.a.y) * ny;
  const side = d0 >= 0 ? 1 : -1;
  const dist0 = side * d0;
  const vel = side * (d.x * nx + d.y * ny);
  if (!(vel < 0)) return null;
  let f;
  if (dist0 <= R) f = 0;
  else {
    f = (R - dist0) / vel;
    if (f > 1) return null;
  }
  const pcx = p0.x + d.x * f, pcy = p0.y + d.y * f;
  const proj = (pcx - s.a.x) * ux + (pcy - s.a.y) * uy;
  if (proj < 0 || proj > len) return null;
  if (dist0 < R * 0.5 && f === 0) return null;
  return f;
}

export function segmentNormalInto(p, s) {
  const u = vnorm(vsub(s.b, s.a));
  const n = vperp(u);
  const side = vdot(vsub(p, s.a), n) >= 0 ? 1 : -1;
  return v2(n.x * -side, n.y * -side);
}

export function circleTOI(p0, d, c, radius, outside) {
  const sx = p0.x - c.x, sy = p0.y - c.y;
  const cc = sx * sx + sy * sy - radius * radius;
  const b = 2 * (sx * d.x + sy * d.y);
  if (cc <= 0) {
    if (outside) return b < 0 ? 0 : null;
    return 0;
  }
  const a = d.x * d.x + d.y * d.y;
  if (!(a > 1e-18) || !(b < 0)) return null;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  const f = (-b - Math.sqrt(disc)) / (2 * a);
  return f >= 0 && f <= 1 ? f : null;
}

function separate(a, b, dist) {
  const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y;
  const l = Math.hypot(dx, dy);
  if (!(l < dist) || !(l > 1e-12)) return;
  const push = (dist - l) / 2 + 1e-7;
  const nx = dx / l, ny = dy / l;
  a.pos = v2(a.pos.x - nx * push, a.pos.y - ny * push);
  b.pos = v2(b.pos.x + nx * push, b.pos.y + ny * push);
}

export class Simulator {
  constructor(table, physics, cue, options) {
    this.table = table; this.physics = physics; this.cue = cue; this.options = options;
  }

  cueSpeed(power) {
    const p = clamp(power, 0, 1);
    return 0.15 + (this.options.maxCueSpeed - 0.15) * Math.pow(p, 1.35);
  }

  strike(balls, cueIndex, shot) {
    const out = balls.slice();
    out[cueIndex] = cueStrike(
      balls[cueIndex], this.physics, this.cue, this.options,
      this.cueSpeed(shot.power), shot.angle, shot.elevation,
      clamp(shot.side, -1, 1) * MAX_TIP_OFFSET, clamp(shot.vertical, -1, 1) * MAX_TIP_OFFSET,
    );
    return out;
  }

  simulate(balls, shot, cueIndex = 0, config = {}) {
    return this.run(this.strike(balls, cueIndex, shot), config);
  }

  advance(b, dt) {
    if (!(dt > 0) || !isMoving(b)) return b;
    const w0 = b.spin;
    const nb = evolve(b, this.physics, dt);
    const mid = v3scale(v3add(w0, nb.spin), 0.5);
    nb.orientation = qintegrate(nb.orientation, mid, dt);
    return nb;
  }

  run(initial, cfg = {}) {
    const config = { ...defaultConfig(), ...cfg };
    const { table, physics } = this;
    const R = physics.R;
    let balls = initial.slice();
    const events = [], frames = [];
    const paths = balls.map(() => []);
    let t = 0, nextFrame = 0, ballBallCount = 0;
    const segs = table.segments, jaws = table.jaws, pockets = table.pockets;

    const recordFrame = () => frames.push({
      time: t,
      positions: balls.map((b) => b.pos),
      orientations: balls.map((b) => b.orientation),
      onTable: balls.map((b) => b.state !== POCKETED),
    });
    const recordPathPoint = (i) => {
      if (!config.recordPaths || (config.pathBalls && !config.pathBalls.has(i))) return;
      const arr = paths[i];
      if (arr.length && vdist(arr[arr.length - 1], balls[i].pos) < 1e-4) return;
      arr.push(balls[i].pos);
    };

    if (config.recordFrames) recordFrame();
    for (let i = 0; i < balls.length; i++) if (isOnTable(balls[i])) recordPathPoint(i);

    let safety = 0;
    mainLoop:
    while (t < config.maxTime) {
      const moving = [];
      for (let i = 0; i < balls.length; i++) if (isMoving(balls[i])) moving.push(i);
      if (moving.length === 0) break;
      if (++safety > 2000000) break;

      let vmax = 0;
      for (const i of moving) vmax = Math.max(vmax, vlen(balls[i].vel));
      let dt = Math.min(config.frameInterval, vmax > 1e-6 ? 0.3 * R / vmax : config.frameInterval);
      dt = Math.max(dt, 2e-5);
      if (config.recordFrames) dt = Math.min(dt, Math.max(nextFrame - t, 2e-5));

      const next = balls.slice();
      for (const i of moving) next[i] = evolve(balls[i], physics, dt);

      let best = 2.0;
      let hitType = 0, hi = 0, hk = 0; // 1 ball, 2 seg, 3 jaw, 4 pocket
      for (const i of moving) {
        const p0 = balls[i].pos, p1 = next[i].pos;
        const d = v2(p1.x - p0.x, p1.y - p0.y);
        for (let j = 0; j < balls.length; j++) {
          if (j === i || balls[j].state === POCKETED) continue;
          if (isMoving(balls[j]) && j < i) continue;
          const q0 = balls[j].pos, q1 = next[j].pos;
          const f = ballBallTOI(p0.x, p0.y, d.x, d.y, q0.x, q0.y, q1.x - q0.x, q1.y - q0.y, 2 * R);
          if (f !== null && f < best) { best = f; hitType = 1; hi = i; hk = j; }
        }
        for (let k = 0; k < segs.length; k++) {
          const f = segmentTOI(p0, d, segs[k], R);
          if (f !== null && f < best) { best = f; hitType = 2; hi = i; hk = k; }
        }
        for (let k = 0; k < jaws.length; k++) {
          const f = circleTOI(p0, d, jaws[k].center, R + jaws[k].radius, true);
          if (f !== null && f < best) { best = f; hitType = 3; hi = i; hk = k; }
        }
        for (let k = 0; k < pockets.length; k++) {
          const f = circleTOI(p0, d, pockets[k].center, pockets[k].radius, false);
          if (f !== null && f < best) { best = f; hitType = 4; hi = i; hk = pockets[k].id; }
        }
      }

      let stepT = dt;
      if (hitType && best <= 1) {
        stepT = Math.max(0, best * dt);
        for (const i of moving) balls[i] = this.advance(balls[i], stepT);
        t += stepT;
        if (hitType === 1) {
          const i = hi, j = hk;
          const rvx = balls[i].vel.x - balls[j].vel.x, rvy = balls[i].vel.y - balls[j].vel.y;
          const nn = vnorm(vsub(balls[j].pos, balls[i].pos));
          const speed = Math.abs(rvx * nn.x + rvy * nn.y);
          const [a, b] = ballBall(balls[i], balls[j], physics, this.options);
          separate(a, b, 2 * R);
          balls[i] = a; balls[j] = b;
          const ia = a.id, ib = b.id;
          events.push(ib === 0 ? { type: 'ballBall', a: 0, b: ia, time: t, speed }
            : { type: 'ballBall', a: ia, b: ib, time: t, speed });
          ballBallCount++;
          recordPathPoint(i); recordPathPoint(j);
        } else if (hitType === 2) {
          const i = hi, s = segs[hk];
          const n = segmentNormalInto(balls[i].pos, s);
          const speed = Math.max(0, vdot(balls[i].vel, n));
          balls[i] = ballCushion(balls[i], n, table.spec.cushionHeight, physics);
          events.push({ type: 'cushion', ball: balls[i].id, rail: s.isRail, time: t, speed });
          recordPathPoint(i);
        } else if (hitType === 3) {
          const i = hi;
          const n = vnorm(vsub(jaws[hk].center, balls[i].pos));
          const speed = Math.max(0, vdot(balls[i].vel, n));
          balls[i] = ballCushion(balls[i], n, table.spec.cushionHeight, physics);
          events.push({ type: 'cushion', ball: balls[i].id, rail: false, time: t, speed });
          recordPathPoint(i);
        } else {
          const i = hi;
          const nb = { ...balls[i] };
          nb.state = POCKETED; nb.vel = v2(0, 0); nb.spin = { x: 0, y: 0, z: 0 }; nb.pocket = hk;
          balls[i] = nb;
          events.push({ type: 'pocket', ball: nb.id, pocket: hk, time: t });
          recordPathPoint(i);
        }
      } else {
        for (const i of moving) balls[i] = this.advance(balls[i], dt);
        t += dt;
      }

      // Seguridad: bola fuera de la mesa por un fallo numérico
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (b.state === POCKETED) continue;
        if (Math.abs(b.pos.x) > table.halfLength + 0.25 || Math.abs(b.pos.y) > table.halfWidth + 0.25) {
          let pk = pockets[0], bd = Infinity;
          for (const q of pockets) { const dd = vdist(q.center, b.pos); if (dd < bd) { bd = dd; pk = q; } }
          balls[i] = { ...b, state: POCKETED, pocket: pk.id, vel: v2(0, 0), spin: { x: 0, y: 0, z: 0 } };
          events.push({ type: 'pocket', ball: b.id, pocket: pk.id, time: t });
        }
      }

      if (config.recordFrames && t >= nextFrame - 1e-9) {
        recordFrame();
        nextFrame += config.frameInterval;
      }
      if (config.recordPaths && Math.trunc(t * 240) !== Math.trunc((t - stepT) * 240)) {
        for (let i = 0; i < balls.length; i++) if (isMoving(balls[i])) recordPathPoint(i);
      }
      if (config.stopAfterBallBallCollisions != null && ballBallCount >= config.stopAfterBallBallCollisions) break mainLoop;
      if (config.stopAfterTime != null && t >= config.stopAfterTime) break mainLoop;
    }

    for (let i = 0; i < balls.length; i++) if (isOnTable(balls[i])) recordPathPoint(i);
    if (config.recordFrames) recordFrame();
    return new SimulationResult(events, frames, balls, paths, t);
  }
}
export { STATIONARY };
