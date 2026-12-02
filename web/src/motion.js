// Ecuaciones de movimiento analíticas (portadas de BallMotion.swift / pooltool).
import { v2, v3, v3rotZ, vlen, vnorm, vangle, vrot } from './vector.js';
import { STATIONARY, SPINNING, SLIDING, ROLLING, POCKETED } from './ball.js';

export const EPS = 1e-9;

export function relativeVelocity(vel, spin, R) {
  return v2(vel.x - R * spin.y, vel.y + R * spin.x);
}

export function slideTime(b, p) {
  if (!(p.u_s > 0)) return Infinity;
  return 2 * vlen(relativeVelocity(b.vel, b.spin, p.R)) / (7 * p.u_s * p.g);
}
export function rollTime(b, p) {
  if (!(p.u_r > 0)) return Infinity;
  return vlen(b.vel) / (p.u_r * p.g);
}
export function spinTime(b, p) {
  if (!(p.u_sp > 0)) return Infinity;
  return Math.abs(b.spin.z) * 2 / 5 * p.R / p.u_sp / p.g;
}

export function motionState(vel, spin, R) {
  if (vlen(relativeVelocity(vel, spin, R)) > EPS) return SLIDING;
  if (vlen(vel) > EPS) return ROLLING;
  if (Math.abs(spin.z) > EPS) return SPINNING;
  return STATIONARY;
}

export function decaySpinZ(wz, p, t) {
  if (!(t > 0) || !(Math.abs(wz) > EPS)) return wz;
  const alpha = 5 * p.u_sp * p.g / (2 * p.R);
  const tt = Math.min(t, Math.abs(wz) / alpha);
  return wz - (wz > 0 ? 1 : -1) * alpha * tt;
}

/** Avanza la bola un tiempo t con transiciones de estado. Devuelve una bola nueva. */
export function evolve(ball, p, t) {
  let b = ball;
  if (b.state === STATIONARY || b.state === POCKETED || t <= 0) return b;
  b = { ...ball };

  if (b.state === SLIDING) {
    const ts = slideTime(b, p);
    if (t >= ts) {
      b = evolveSlide(b, p, ts);
      b.state = ROLLING;
      t -= ts;
    } else {
      return evolveSlide(b, p, t);
    }
  }
  if (b.state === ROLLING) {
    const tr = rollTime(b, p);
    if (t >= tr) {
      b = evolveRoll(b, p, tr);
      b.vel = v2(0, 0);
      b.spin = v3(0, 0, b.spin.z);
      b.state = Math.abs(b.spin.z) > EPS ? SPINNING : STATIONARY;
      t -= tr;
    } else {
      return evolveRoll(b, p, t);
    }
  }
  if (b.state === SPINNING) {
    const tsp = spinTime(b, p);
    if (t >= tsp) {
      b.spin = v3(0, 0, 0);
      b.vel = v2(0, 0);
      b.state = STATIONARY;
    } else {
      b.spin = v3(b.spin.x, b.spin.y, decaySpinZ(b.spin.z, p, t));
    }
  }
  return b;
}

export function evolveSlide(ball, p, t) {
  if (!(t > 0)) return ball;
  const b = { ...ball };
  const phi = vangle(b.vel);
  const v0 = v3rotZ(v3(b.vel.x, b.vel.y, 0), -phi);
  const w0 = v3rotZ(b.spin, -phi);
  const rv = vnorm(relativeVelocity(b.vel, b.spin, p.R));
  const u0 = v3rotZ(v3(rv.x, rv.y, 0), -phi);
  const usg = p.u_s * p.g;

  const rB = v3(v0.x * t - 0.5 * usg * t * t * u0.x, -0.5 * usg * t * t * u0.y, 0);
  const vB = v3(v0.x - usg * t * u0.x, v0.y - usg * t * u0.y, 0);
  const k = 5.0 / 2.0 / p.R * usg * t;
  const wB = v3(w0.x - k * u0.y, w0.y + k * u0.x, decaySpinZ(w0.z, p, t));

  const r = v3rotZ(rB, phi);
  b.pos = v2(b.pos.x + r.x, b.pos.y + r.y);
  const vv = v3rotZ(vB, phi);
  b.vel = v2(vv.x, vv.y);
  b.spin = v3rotZ(wB, phi);
  return b;
}

export function evolveRoll(ball, p, t) {
  if (!(t > 0)) return ball;
  const b = { ...ball };
  const v0 = b.vel;
  const vhat = vnorm(v0);
  const urg = p.u_r * p.g;
  const h = 0.5 * urg * t * t;
  b.pos = v2(b.pos.x + v0.x * t - vhat.x * h, b.pos.y + v0.y * t - vhat.y * h);
  b.vel = v2(v0.x - vhat.x * urg * t, v0.y - vhat.y * urg * t);
  const w = vrot(v2(b.vel.x / p.R, b.vel.y / p.R), Math.PI / 2);
  b.spin = v3(w.x, w.y, decaySpinZ(ball.spin.z, p, t));
  return b;
}
