// Oponente CPU: ghost ball + simulación de candidatos y puntuación de resultados.
import { v2, vadd, vsub, vscale, vnorm, vdot, vlen, vdist, vangle, v2angle, clamp } from './vector.js';
import { isOnTable } from './ball.js';
import { Simulator } from './engine.js';
import { defaultOptions } from './physics-params.js';

export const LEVEL_K = { easy: 4, medium: 8, hard: 12, pro: 16 };
/** Perfiles predefinidos (Personalizado). noise = sigma de puntería en grados. */
export const PRESETS = {
  facil: { name: 'Fácil', level: 'easy', noise: 1.2, aggression: 0.6, power: 1, speed: 1 },
  media: { name: 'Media', level: 'medium', noise: 0.5, aggression: 0.7, power: 1, speed: 1 },
  dificil: { name: 'Difícil', level: 'hard', noise: 0.15, aggression: 0.8, power: 1, speed: 1.15 },
  pro: { name: 'Pro', level: 'pro', noise: 0.04, aggression: 0.9, power: 1, speed: 1.3 },
};
export function resolveProfile(p) {
  const base = typeof p === 'string' ? (PRESETS[p] || PRESETS.media) : (p || PRESETS.media);
  return { name: 'CPU', level: 'medium', noise: 0.5, aggression: 0.7, power: 1, speed: 1, ...base };
}
const POWERS = [0.2, 0.35, 0.55, 0.8];
const VERTS = [-0.6, 0, 0.6];
const MAX_CUT = 75 * Math.PI / 180;

function gaussian() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const mkShot = (angle, power, vertical = 0) => ({ angle, power, side: 0, vertical, elevation: 0 });

/** Tiros directos (objetivo -> tronera) legales desde la posición actual de la blanca. */
function potCandidates(state, cuePos, { checkCue = true, maxCut = MAX_CUT } = {}) {
  const R = state.R, table = state.table;
  const out = [];
  for (const id of state.legalTargets) {
    const obj = state.ball(id);
    if (!obj || !isOnTable(obj)) continue;
    for (const pk of table.pockets) {
      const dir = vnorm(vsub(pk.mouth, obj.pos));
      const ghost = vsub(obj.pos, vscale(dir, 2 * R));
      if (!table.isInsidePlayfield(ghost, R * 0.5)) continue;
      if (state.pathBlocked(obj.pos, pk.mouth, [0, id])) continue;
      let cut = 0, dCG = 0;
      if (checkCue) {
        if (state.pathBlocked(cuePos, ghost, [0, id])) continue;
        const u = vnorm(vsub(ghost, cuePos));
        cut = Math.acos(clamp(vdot(u, dir), -1, 1));
        if (cut > maxCut) continue;
        dCG = vdist(cuePos, ghost);
      }
      const dOP = vdist(obj.pos, pk.mouth);
      const ease = clamp(1 - 0.7 * (cut / MAX_CUT) - 0.5 * (dCG + dOP) / (table.spec.length), 0, 1);
      out.push({ id, pocket: pk.id, obj, ghost, dir, cut, ease, rank: cut * 1.0 + (dCG + dOP) * 0.5 });
    }
  }
  out.sort((a, b) => a.rank - b.rank);
  return out;
}

function easyPots(state) {
  if (state.frameOver) return 0;
  const cue = state.cueBall;
  if (!isOnTable(cue)) return 6;
  if (state.ballInHand !== 'none') return 6;
  return potCandidates(state, cue.pos, { maxCut: 45 * Math.PI / 180 }).length;
}

function evaluate(state, res, me, calledPocket) {
  const g = state.clone();
  const rep = g.apply(res, calledPocket);
  if (g.frameOver) return g.winner === me ? 10000 : -10000;
  let s = 0;
  if (rep.foul) s -= state.isSnooker ? 200 + rep.foulPoints : 500;
  if (rep.turnContinues && g.current === me && !rep.foul) {
    const pts = state.isSnooker ? rep.pointsScored : res.pocketedIDs.filter((i) => i !== 0).length;
    s += 300 + pts * 20 + 15 * easyPots(g);
  } else {
    s -= 15 * easyPots(g);
  }
  return s;
}

export function chooseShot(state, profileIn = 'media', opts = {}) {
  const prof = resolveProfile(profileIn);
  const lv = { K: LEVEL_K[prof.level] || 8, sigma: prof.noise };
  const powers = POWERS.map((p) => Math.min(1, p * prof.power));
  const bigThreshold = 0.8;
  const me = state.current;
  const sim = new Simulator(state.table, state.physics, state.cueSpecs, opts.options || defaultOptions());
  const R = state.R;
  const cfg = { recordFrames: false, maxTime: 40 };
  const deadline = opts.timeBudgetMs ? performance.now() + opts.timeBudgetMs : Infinity;

  let best = null; // {score, shot, cuePos, calledPocket, continues}
  const consider = (s, shot, cuePos, calledPocket, continues) => {
    if (!best || s > best.score) best = { score: s, shot, cuePos, calledPocket, continues };
  };

  const runShot = (st, shot, cuePos, calledPocket) => {
    const res = sim.simulate(st.balls, shot, st.cueIndex, cfg);
    const sc = evaluate(st, res, me, calledPocket);
    const g = st.clone();
    const rep = g.apply(res, calledPocket);
    consider(sc, shot, cuePos, calledPocket, rep.turnContinues && !rep.foul || (g.frameOver && g.winner === me));
  };

  const withCue = (pos) => {
    const st = state.clone();
    const i = st.cueIndex;
    st.balls[i] = { ...st.balls[i], pos };
    return st;
  };

  const inHand = state.ballInHand !== 'none';
  const cueNow = state.cueBall.pos;

  if (state.isBreakShot && !state.isSnooker) {
    // Saque de pool: potente contra la bola de cabeza
    const head = state.balls.filter((b) => b.id !== 0 && isOnTable(b)).sort((a, b) => a.pos.x - b.pos.x)[0];
    let pos = cueNow;
    const angle = vangle(vsub(head.pos, pos));
    for (const p of [0.85, 1.0]) for (const v of [0, -0.2]) runShot(state, mkShot(angle, p, v), null, null);
  } else if (inHand) {
    // Bola en mano: colocar detrás de la fantasma sobre la línea de la tronera
    const cands = potCandidates(state, cueNow, { checkCue: false }).slice(0, Math.min(lv.K, 6));
    const seen = new Set();
    const placements = [];
    for (const c of cands) {
      for (const dist of [0.25, 0.35, 0.5]) {
        const pos = vsub(c.ghost, vscale(c.dir, dist));
        if (!state.isValidCuePlacement(pos)) continue;
        const st = withCue(pos);
        if (st.pathBlocked(pos, c.ghost, [0, c.id])) continue;
        placements.push({ c, pos, st });
      }
    }
    for (const pl of placements.slice(0, lv.K * 2)) {
      if (performance.now() > deadline) break;
      const angle = vangle(vsub(pl.c.ghost, pl.pos));
      const called = state.requiresCalledPocket ? pl.c.pocket : null;
      for (const p of [0.35, 0.55, 0.8].map((x) => Math.min(1, x * prof.power))) runShot(pl.st, mkShot(angle, p, 0), pl.pos, called);
    }
    if (!best) {
      // Colocación segura por defecto
      const pos = state.isValidCuePlacement(cueNow) ? cueNow : state.findFreeSpot(cueNow);
      const st = withCue(pos);
      const t = st.legalTargets.map((id) => st.ball(id)).filter(Boolean)
        .sort((a, b) => vdist(a.pos, pos) - vdist(b.pos, pos))[0];
      if (t) runShot(st, mkShot(vangle(vsub(t.pos, pos)), 0.45, 0), pos, null);
    }
  } else {
    // La agresividad decide qué tan difícil puede ser un tiro para intentarlo
    const cands = potCandidates(state, cueNow).slice(0, lv.K)
      .filter((c) => c.ease > (1 - prof.aggression) * bigThreshold);
    for (const c of cands) {
      if (performance.now() > deadline) break;
      const angle = vangle(vsub(c.ghost, cueNow));
      const called = state.requiresCalledPocket ? c.pocket : null;
      for (const p of powers) for (const v of VERTS) runShot(state, mkShot(angle, p, v), null, called);
    }
  }

  // Seguridad si nada continúa el turno
  if (!state.isBreakShot && (!best || !best.continues)) {
    const st = best && best.cuePos ? withCue(best.cuePos) : (inHand ? withCue(state.isValidCuePlacement(cueNow) ? cueNow : state.findFreeSpot(cueNow)) : state);
    const pos = st.cueBall.pos;
    const targets = st.legalTargets.map((id) => st.ball(id)).filter((b) => b && isOnTable(b))
      .sort((a, b) => vdist(a.pos, pos) - vdist(b.pos, pos)).slice(0, 8);
    const safeties = [];
    for (const t of targets) {
      const d = Math.max(vdist(t.pos, pos), 0.1);
      const off = Math.atan(R / d);
      for (const o of [0, off, -off]) for (const p of [0.18, 0.3]) safeties.push(mkShot(vangle(vsub(t.pos, pos)) + o, p, 0));
    }
    for (let i = safeties.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [safeties[i], safeties[j]] = [safeties[j], safeties[i]];
    }
    for (const sh of safeties.slice(0, 24)) {
      if (performance.now() > deadline) break;
      runShot(st, sh, inHand ? pos : null, null);
    }
  }

  if (!best) {
    // Último recurso: golpe suave a la bola legal más cercana
    const t = state.legalTargets.map((id) => state.ball(id)).filter(Boolean)
      .sort((a, b) => vdist(a.pos, cueNow) - vdist(b.pos, cueNow))[0];
    const a = t ? vangle(vsub(t.pos, cueNow)) : 0;
    best = { score: -Infinity, shot: mkShot(a, 0.4, 0), cuePos: null, calledPocket: null };
  }

  const shot = { ...best.shot, angle: best.shot.angle + gaussian() * lv.sigma * Math.PI / 180 };
  return { shot, cuePos: best.cuePos, calledPocket: best.calledPocket, score: best.score };
}
