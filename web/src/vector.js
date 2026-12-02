// Vec2, Vec3 y Quat. Todos son objetos planos inmutables por convención (nunca se mutan).
export const v2 = (x, y) => ({ x, y });
export const V2ZERO = v2(0, 0);
export const v2angle = (a) => v2(Math.cos(a), Math.sin(a));
export const vadd = (a, b) => v2(a.x + b.x, a.y + b.y);
export const vsub = (a, b) => v2(a.x - b.x, a.y - b.y);
export const vscale = (a, s) => v2(a.x * s, a.y * s);
export const vneg = (a) => v2(-a.x, -a.y);
export const vlen = (a) => Math.sqrt(a.x * a.x + a.y * a.y);
export const vlen2 = (a) => a.x * a.x + a.y * a.y;
export const vangle = (a) => Math.atan2(a.y, a.x);
export const vnorm = (a) => {
  const l = vlen(a);
  return l > 1e-12 ? v2(a.x / l, a.y / l) : V2ZERO;
};
export const vperp = (a) => v2(-a.y, a.x);
export const vdot = (a, b) => a.x * b.x + a.y * b.y;
export const vcross = (a, b) => a.x * b.y - a.y * b.x;
export const vrot = (a, ang) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return v2(c * a.x - s * a.y, s * a.x + c * a.y);
};
export const vdist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const v3 = (x, y, z) => ({ x, y, z });
export const V3ZERO = v3(0, 0, 0);
export const v3from2 = (v, z = 0) => v3(v.x, v.y, z);
export const v3xy = (a) => v2(a.x, a.y);
export const v3len = (a) => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const v3norm = (a) => {
  const l = v3len(a);
  return l > 1e-12 ? v3(a.x / l, a.y / l, a.z / l) : V3ZERO;
};
export const v3dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const v3cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const v3rotZ = (a, ang) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return v3(c * a.x - s * a.y, s * a.x + c * a.y, a.z);
};
export const v3add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
export const v3sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const v3scale = (a, s) => v3(a.x * s, a.y * s, a.z * s);
export const v3neg = (a) => v3(-a.x, -a.y, -a.z);

export const QIDENT = { w: 1, x: 0, y: 0, z: 0 };
export const qaxis = (axis, angle) => {
  const n = v3norm(axis);
  const s = Math.sin(angle / 2);
  return { w: Math.cos(angle / 2), x: n.x * s, y: n.y * s, z: n.z * s };
};
export const qmul = (a, b) => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});
export const qnorm = (q) => {
  const l = Math.sqrt(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
  return l > 1e-12 ? { w: q.w / l, x: q.x / l, y: q.y / l, z: q.z / l } : QIDENT;
};
/** Integra una velocidad angular (rad/s, marco de la mesa) durante dt. */
export const qintegrate = (q, omega, dt) => {
  const mag = v3len(omega);
  if (!(mag * dt > 1e-9)) return q;
  return qnorm(qmul(qaxis(omega, mag * dt), q));
};
/** Rota un Vec3 con el cuaternión (local -> mesa). */
export const qrotate = (q, v) => {
  // v' = v + 2w (u x v) + 2 u x (u x v)
  const ux = q.x, uy = q.y, uz = q.z, w = q.w;
  const cx = uy * v.z - uz * v.y, cy = uz * v.x - ux * v.z, cz = ux * v.y - uy * v.x;
  const dx = uy * cz - uz * cy, dy = uz * cx - ux * cz, dz = ux * cy - uy * cx;
  return v3(v.x + 2 * (w * cx + dx), v.y + 2 * (w * cy + dy), v.z + 2 * (w * cz + dz));
};

export const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
