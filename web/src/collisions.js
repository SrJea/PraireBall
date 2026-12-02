// Modelos de colisión portados de Collisions.swift (pooltool).
import {
  v2, v3, v3from2, v3xy, v3rotZ, v3add, v3sub, v3scale, v3cross, v3dot, v3len, v3norm, v3neg,
  vsub, vnorm, vangle, clamp,
} from './vector.js';
import { motionState, EPS } from './motion.js';

export function squirtAngle(ballMass, endMass, a, throttle) {
  const mr = ballMass / endMass;
  const A = 1 - a * a;
  const num = 5.0 / 2.0 * a * Math.sqrt(Math.max(A, 0));
  const den = 1 + mr + 5.0 / 2.0 * A;
  return -throttle * Math.atan2(num, den);
}

/**
 * side: -1…1 (derecha positivo), vertical: -1…1 (arriba positivo), theta: elevación en grados.
 */
export function cueStrike(ball, p, cue, options, V0, phi, theta, side, vertical) {
  const a = -side;
  const b = vertical;
  const thetaR = theta * Math.PI / 180;
  const cueC = Math.sqrt(Math.max(0, 1 - a * a - b * b));
  const ballA = a;
  const ballC = Math.cos(thetaR) * cueC - Math.sin(thetaR) * b;
  const ballB = Math.sin(thetaR) * cueC + Math.cos(thetaR) * b;
  const Q = v3(ballA * p.R, ballC * p.R, ballB * p.R);

  const Im = 2.0 / 5.0 * p.R * p.R;
  const qa = Q.x, qc = Q.y, qb = Q.z;
  const ct = Math.cos(thetaR), st = Math.sin(thetaR);
  const temp = qa * qa + Math.pow(qb * ct, 2) + Math.pow(qc * st, 2) - 2 * qb * qc * ct * st;
  const v = 2 * V0 / (1 + p.m / cue.M + temp / Im);
  const vB = v3(0, -v * ct, -v * st);
  const vec = v3(-qc * st + qb * ct, qa * st, -qa * ct);
  const wB = v3scale(vec, v / Im);

  const rot = phi + Math.PI / 2;
  let vT = v3rotZ(vB, rot);
  const wT = v3scale(v3rotZ(wB, rot), options.englishThrottle);

  const alpha = squirtAngle(p.m, cue.endMass, ballA, options.squirtThrottle);
  vT = v3rotZ(vT, alpha);

  const out = { ...ball };
  out.vel = v2(vT.x, vT.y);
  out.spin = wT;
  out.state = motionState(out.vel, out.spin, p.R);
  return out;
}

const surfaceVelocity = (v, w, d, R) => v3add(v, v3cross(w, v3scale(d, R)));

export function alciatoreFriction(b1, b2, R) {
  const nn = vnorm(vsub(b2.pos, b1.pos));
  const n = v3(nn.x, nn.y, 0);
  const tangent = (v, w, d) => v3add(v3sub(v, v3scale(d, v3dot(v, d))), v3cross(w, v3scale(d, R)));
  const v1c = tangent(v3from2(b1.vel), b1.spin, n);
  const v2c = tangent(v3from2(b2.vel), b2.spin, v3neg(n));
  const speed = v3len(v3sub(v1c, v2c));
  return 9.951e-3 + 0.108 * Math.exp(-1.088 * speed);
}

export function ballBall(ball1, ball2, p, options) {
  const R = p.R;
  const u_b = options.alciatoreFriction ? alciatoreFriction(ball1, ball2, R) : 0.05;
  const e_b = p.e_b;
  const ang = vangle(vsub(ball2.pos, ball1.pos));

  let v1 = v3rotZ(v3from2(ball1.vel), -ang);
  let w1 = v3rotZ(ball1.spin, -ang);
  let v2_ = v3rotZ(v3from2(ball2.vel), -ang);
  let w2 = v3rotZ(ball2.spin, -ang);

  const ux = v3(1, 0, 0);
  const v1nf = 0.5 * ((1 - e_b) * v1.x + (1 + e_b) * v2_.x);
  const v2nf = 0.5 * ((1 + e_b) * v1.x + (1 - e_b) * v2_.x);
  const dvn = Math.abs(v2nf - v1nf);
  const w1nf = w1.x;
  const w2nf = w2.x;
  v1 = v3(0, v1.y, v1.z); v2_ = v3(0, v2_.y, v2_.z);
  w1 = v3(0, w1.y, w1.z); w2 = v3(0, w2.y, w2.z);

  let v1f = v1, w1f = w1, v2f = v2_, w2f = w2;
  const v12c = v3sub(surfaceVelocity(v1, w1, ux, R), surfaceVelocity(v2_, w2, v3neg(ux), R));
  const hasRel = v3len(v12c) > EPS;
  let slipOK = false;
  if (hasRel) {
    const hat = v3norm(v12c);
    const dv1t = v3scale(hat, -u_b * dvn);
    const dw1 = v3scale(v3cross(ux, dv1t), 2.5 / R);
    v1f = v3add(v1, dv1t);
    w1f = v3add(w1, dw1);
    v2f = v3sub(v2_, dv1t);
    w2f = v3add(w2, dw1);
    const slip = v3sub(surfaceVelocity(v1f, w1f, ux, R), surfaceVelocity(v2f, w2f, v3neg(ux), R));
    slipOK = v3dot(v12c, slip) > 0;
  }
  if (!hasRel || !slipOK) {
    const dv1t = v3scale(v3add(v3sub(v1, v2_), v3scale(v3cross(v3add(w1, w2), ux), R)), -1.0 / 7.0);
    const dw1 = v3scale(v3add(v3add(v3scale(v3cross(ux, v3sub(v1, v2_)), 1 / R), w1), w2), -5.0 / 14.0);
    v1f = v3add(v1, dv1t);
    w1f = v3add(w1, dw1);
    v2f = v3sub(v2_, dv1t);
    w2f = v3add(w2, dw1);
  }
  v1f = v3(v1nf, v1f.y, v1f.z); v2f = v3(v2nf, v2f.y, v2f.z);
  w1f = v3(w1nf, w1f.y, w1f.z); w2f = v3(w2nf, w2f.y, w2f.z);

  const o1 = { ...ball1 }, o2 = { ...ball2 };
  o1.vel = v3xy(v3rotZ(v1f, ang));
  o1.spin = v3rotZ(w1f, ang);
  o2.vel = v3xy(v3rotZ(v2f, ang));
  o2.spin = v3rotZ(w2f, ang);
  o1.state = motionState(o1.vel, o1.spin, R);
  o2.state = motionState(o2.vel, o2.spin, R);
  return [o1, o2];
}

/** normalInto: vector unitario desde la bola hacia la banda. Han 2005. */
export function ballCushion(ball, n, h, p) {
  const R = p.R, m = p.m;
  const psi = vangle(n);
  let v = v3rotZ(v3from2(ball.vel), -psi);
  let w = v3rotZ(ball.spin, -psi);
  if (!(v.x > 0)) return ball;

  const e = p.e_c;
  const mu = p.f_c;
  const thetaA = Math.asin(clamp(h / R - 1, -1, 1));
  const st = Math.sin(thetaA), ct = Math.cos(thetaA);

  const sx = v.x * st - v.z * ct + R * w.y;
  const sy = -v.y - R * w.z * ct + R * w.x * st;
  const c = -v.x * ct;

  const II = 2.0 / 5.0 * m * R * R;
  const A = 7.0 / 2.0 / m;
  const B = 1.0 / m;

  const PzE = -(1 + e) * c / B;
  const absS0 = Math.sqrt(sx * sx + sy * sy);
  const PzS = absS0 / A;

  let PxE, PyE;
  if (PzS <= mu * PzE || absS0 < 1e-12) {
    PxE = sx / A;
    PyE = sy / A;
  } else {
    PxE = mu * PzE * sx / absS0;
    PyE = mu * PzE * sy / absS0;
  }

  const PX = -PxE * st - PzE * ct;
  const PY = PyE;
  const PZ = PxE * ct - PzE * st;

  v = v3(v.x + PX / m, v.y, v.z);
  w = v3(w.x + -R / II * PY * st, w.y + R / II * (PX * st - PZ * ct), w.z + R / II * PY * ct);

  const out = { ...ball };
  out.vel = v3xy(v3rotZ(v, psi));
  out.spin = v3rotZ(w, psi);
  out.state = motionState(out.vel, out.spin, R);
  return out;
}
