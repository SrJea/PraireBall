// Parámetros físicos (portados de pooltool vía PhysicsParams.swift).
const mk = (o) => ({ g: 9.81, ...o, get u_sp() { return this.u_spProportionality * this.R; } });

export const BALL_POOL = mk({
  m: 0.170097, R: 0.028575, u_s: 0.2, u_r: 0.01,
  u_spProportionality: 10 * 2 / 5 / 9, e_b: 0.95, e_c: 0.85, f_c: 0.2,
});
export const BALL_SNOOKER = mk({
  m: 0.140, R: 0.02619375, u_s: 0.5, u_r: 0.01,
  u_spProportionality: 10 * 2 / 5 / 9, e_b: 0.95, e_c: 0.85, f_c: 0.5,
});

export const BALL_BAR = mk({ ...BALL_POOL, R: 0.026, m: 0.155 });
export const BALL_PYRAMID = mk({
  m: 0.285, R: 0.034, u_s: 0.2, u_r: 0.01,
  u_spProportionality: 10 * 2 / 5 / 9, e_b: 0.95, e_c: 0.85, f_c: 0.2,
});
export const CUE_PYRAMID = { M: 0.72, tipRadius: 0.0065, endMass: 0.285 / 30 };
export const CUE_POOL = { M: 0.567, tipRadius: 0.0106045, endMass: 0.170097 / 30 };
export const CUE_SNOOKER = { M: 0.478, tipRadius: 0.0106045, endMass: 0.140 / 30 };

export const defaultOptions = () => ({
  squirtThrottle: 1.0,
  englishThrottle: 1.0,
  alciatoreFriction: true,
  maxCueSpeed: 7.0,
});
