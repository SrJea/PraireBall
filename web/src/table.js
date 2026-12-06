// Mesas y geometría (portado de Table.swift, a su vez de pooltool).
import { v2, vlen, vdist } from './vector.js';

export const POCKET = { bottomLeft: 0, bottomMiddle: 1, bottomRight: 2, topRight: 3, topMiddle: 4, topLeft: 5 };
export const POCKET_NAMES = [
  'Esquina inf. izq.', 'Central inferior', 'Esquina inf. der.',
  'Esquina sup. der.', 'Central superior', 'Esquina sup. izq.',
];
export const isMiddlePocket = (id) => id === POCKET.bottomMiddle || id === POCKET.topMiddle;

export const SPEC_POOL9 = {
  style: 'pool', length: 2.54, width: 1.27,
  cushionWidth: 2 * 2.54 / 100, cushionHeight: 0.64 * 2 * 0.028575,
  cornerPocketWidth: 0.116, cornerPocketAngle: 5.3, cornerPocketDepth: 0.0417,
  cornerPocketRadius: 0.062, cornerJawRadius: 0.02095,
  sidePocketWidth: 0.129, sidePocketAngle: 7.14, sidePocketDepth: 0.0685,
  sidePocketRadius: 0.0645, sideJawRadius: 0.00795,
};
export const SPEC_SNOOKER12 = {
  style: 'snooker', length: 3.569, width: 1.778,
  cushionWidth: 1.55 * 25.4 / 1000, cushionHeight: 0.028,
  cornerPocketWidth: 0.0889, cornerPocketAngle: 0, cornerPocketDepth: 0.036,
  cornerPocketRadius: 4 * 25.4 / 1000, cornerJawRadius: 4 * 25.4 / 1000,
  sidePocketWidth: 0.1016, sidePocketAngle: 0, sidePocketDepth: 0.95 * 25.4 / 1000,
  sidePocketRadius: 1.68 * 25.4 / 1000, sideJawRadius: 2.5 * 25.4 / 1000,
};
// Sinuca brasileña: mesa de 2,84 × 1,42 m con troneras más estrechas que las del snooker
// (no hay medida oficial publicada de la boca; ajustado para que sea exigente).
export const SPEC_SINUCA = {
  style: 'snooker', length: 2.84, width: 1.42,
  cushionWidth: 1.4 * 25.4 / 1000, cushionHeight: 0.028,
  cornerPocketWidth: 0.07, cornerPocketAngle: 0, cornerPocketDepth: 0.034,
  cornerPocketRadius: 0.05, cornerJawRadius: 0.03,
  sidePocketWidth: 0.066, sidePocketAngle: 0, sidePocketDepth: 0.022,
  sidePocketRadius: 0.035, sideJawRadius: 0.02,
};
// Sinuquinha: mesa de bar pequeña con troneras muy ajustadas (bolas de 52 mm).
export const SPEC_BAR = {
  style: 'pool', length: 1.96, width: 0.98,
  cushionWidth: 1.6 * 25.4 / 1000, cushionHeight: 0.036,
  cornerPocketWidth: 0.068, cornerPocketAngle: 0, cornerPocketDepth: 0.03,
  cornerPocketRadius: 0.04, cornerJawRadius: 0.025,
  sidePocketWidth: 0.064, sidePocketAngle: 0, sidePocketDepth: 0.02,
  sidePocketRadius: 0.032, sideJawRadius: 0.02,
};
// Pirámide rusa: mesa de 12 pies; las troneras apenas son más anchas que la bola (68 mm).
export const SPEC_PYRAMID = {
  style: 'pool', length: 3.55, width: 1.775,
  cushionWidth: 1.9 * 25.4 / 1000, cushionHeight: 0.046,
  cornerPocketWidth: 0.076, cornerPocketAngle: 0, cornerPocketDepth: 0.04,
  cornerPocketRadius: 0.045, cornerJawRadius: 0.03,
  sidePocketWidth: 0.076, sidePocketAngle: 0, sidePocketDepth: 0.03,
  sidePocketRadius: 0.04, sideJawRadius: 0.02,
};
export const SPEC_HEYBALL = {
  style: 'pool', length: 2.54, width: 1.27,
  cushionWidth: 1.75 * 25.4 / 1000, cushionHeight: 0.64 * 2 * 0.028575,
  cornerPocketWidth: 0.085, cornerPocketAngle: 0, cornerPocketDepth: 0.036,
  cornerPocketRadius: 0.1, cornerJawRadius: 0.1,
  sidePocketWidth: 0.088, sidePocketAngle: 0, sidePocketDepth: 0.025,
  sidePocketRadius: 0.045, sideJawRadius: 0.065,
};

/** Geometría de colisión. Marco: origen en el centro, x largo, y ancho. */
export function makeTableGeometry(spec) {
  const l = spec.length, w = spec.width;
  const P = (px, py) => v2(py - l / 2, px - w / 2);
  const cw = spec.cushionWidth;
  const ca = (spec.cornerPocketAngle + 45) * Math.PI / 180;
  const sa = spec.sidePocketAngle * Math.PI / 180;
  const pw = spec.cornerPocketWidth;
  const sw = spec.sidePocketWidth;
  const rc = spec.cornerJawRadius;
  const rs = spec.sideJawRadius;
  const dc = rc / Math.tan((Math.PI / 2 + ca) / 2);
  const ds = rs / Math.tan((Math.PI / 2 + sa) / 2);
  const c45 = Math.cos(Math.PI / 4);
  const tan = Math.tan, sin = Math.sin, cos = Math.cos;

  const segments = [];
  const add = (a, b, isRail) => segments.push({ a, b, isRail });

  add(P(0, pw * c45 + dc), P(0, (l - sw) / 2 - ds), true);
  add(P(0, (l + sw) / 2 + ds), P(0, -pw * c45 + l - dc), true);
  add(P(w, pw * c45 + dc), P(w, (l - sw) / 2 - ds), true);
  add(P(w, (l + sw) / 2 + ds), P(w, -pw * c45 + l - dc), true);
  add(P(pw * c45 + dc, 0), P(-pw * c45 + w - dc, 0), true);
  add(P(pw * c45 + dc, l), P(-pw * c45 + w - dc, l), true);
  add(P(-cw, (l + sw) / 2 - cw * sin(sa)), P(-ds * cos(sa), (l + sw) / 2 - ds * sin(sa)), false);
  add(P(-cw, (l - sw) / 2 + cw * sin(sa)), P(-ds * cos(sa), (l - sw) / 2 + ds * sin(sa)), false);
  add(P(w + cw, (l + sw) / 2 - cw * sin(sa)), P(w + ds * cos(sa), (l + sw) / 2 - ds * sin(sa)), false);
  add(P(w + cw, (l - sw) / 2 + cw * sin(sa)), P(w + ds * cos(sa), (l - sw) / 2 + ds * sin(sa)), false);
  add(P(pw * c45 - cw * tan(ca), -cw), P(pw * c45 - dc * sin(ca), -dc * cos(ca)), false);
  add(P(-cw, pw * c45 - cw * tan(ca)), P(-dc * cos(ca), pw * c45 - dc * sin(ca)), false);
  add(P(pw * c45 - cw * tan(ca), cw + l), P(pw * c45 - dc * sin(ca), l + dc * cos(ca)), false);
  add(P(-cw, -pw * c45 + cw * tan(ca) + l), P(-dc * cos(ca), -pw * c45 + l + dc * sin(ca)), false);
  add(P(cw + w, -pw * c45 + cw * tan(ca) + l), P(w + dc * cos(ca), -pw * c45 + l + dc * sin(ca)), false);
  add(P(-pw * c45 + cw * tan(ca) + w, cw + l), P(-pw * c45 + w + dc * sin(ca), l + dc * cos(ca)), false);
  add(P(cw + w, pw * c45 - cw * tan(ca)), P(w + dc * cos(ca), pw * c45 - dc * sin(ca)), false);
  add(P(-pw * c45 + cw * tan(ca) + w, -cw), P(-pw * c45 + w + dc * sin(ca), -dc * cos(ca)), false);

  const jaws = [
    { center: P(pw * c45 + dc, -rc), radius: rc },
    { center: P(-rc, pw * c45 + dc), radius: rc },
    { center: P(-rs, l / 2 - sw / 2 - ds), radius: rs },
    { center: P(-rs, l / 2 + sw / 2 + ds), radius: rs },
    { center: P(-rc, l - (pw * c45 + dc)), radius: rc },
    { center: P(pw * c45 + dc, l + rc), radius: rc },
    { center: P(w - pw * c45 - dc, l + rc), radius: rc },
    { center: P(w + rc, l - (pw * c45 + dc)), radius: rc },
    { center: P(w + rs, l / 2 + sw / 2 + ds), radius: rs },
    { center: P(w + rs, l / 2 - sw / 2 - ds), radius: rs },
    { center: P(w + rc, pw * c45 + dc), radius: rc },
    { center: P(w - pw * c45 - dc, -rc), radius: rc },
  ];

  const cD = spec.cornerPocketDepth / Math.SQRT2;
  const sD = spec.sidePocketDepth;
  const hl = l / 2, hw = w / 2;
  const cm = pw / (2 * Math.SQRT2);
  const pockets = [
    { id: POCKET.bottomLeft, center: v2(-hl - cD, -hw - cD), radius: spec.cornerPocketRadius, mouth: v2(-hl + cm, -hw + cm) },
    { id: POCKET.bottomMiddle, center: v2(0, -hw - sD), radius: spec.sidePocketRadius, mouth: v2(0, -hw) },
    { id: POCKET.bottomRight, center: v2(hl + cD, -hw - cD), radius: spec.cornerPocketRadius, mouth: v2(hl - cm, -hw + cm) },
    { id: POCKET.topRight, center: v2(hl + cD, hw + cD), radius: spec.cornerPocketRadius, mouth: v2(hl - cm, hw - cm) },
    { id: POCKET.topMiddle, center: v2(0, hw + sD), radius: spec.sidePocketRadius, mouth: v2(0, hw) },
    { id: POCKET.topLeft, center: v2(-hl - cD, hw + cD), radius: spec.cornerPocketRadius, mouth: v2(-hl + cm, hw - cm) },
  ];

  return {
    spec, segments, jaws, pockets,
    halfLength: l / 2, halfWidth: w / 2,
    isInsidePlayfield(p, R, margin = 0) {
      return Math.abs(p.x) <= l / 2 - R - margin && Math.abs(p.y) <= w / 2 - R - margin;
    },
  };
}

/** Marcas de la mesa. La cabecera (baulk) está en x negativa. */
export function makeMarkings(spec) {
  const scale = spec.length / 3.569;
  const baulkLineX = -spec.length / 2 + 0.737 * scale;
  const dRadius = 0.292 * scale;
  const brownSpot = v2(baulkLineX, 0);
  const m = {
    spec, baulkLineX, dRadius,
    yellowSpot: v2(baulkLineX, -dRadius),
    greenSpot: v2(baulkLineX, dRadius),
    brownSpot,
    blueSpot: v2(0, 0),
    pinkSpot: v2(spec.length / 4, 0),
    blackSpot: v2(spec.length / 2 - 0.324 * scale, 0),
    headStringX: -spec.length / 4,
    headSpot: v2(-spec.length / 4, 0),
    footSpot: v2(spec.length / 4, 0),
    isInD(p) { return p.x <= baulkLineX && vdist(p, brownSpot) <= dRadius; },
    isBehindHeadString(p) { return p.x <= -spec.length / 4; },
  };
  return m;
}
export { vlen };
