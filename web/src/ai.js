// Oponente CPU: ghost ball + simulación de candidatos y puntuación de resultados.
import { v2, vadd, vsub, vscale, vnorm, vdot, vlen, vdist, vangle, v2angle, clamp } from './vector.js';
import { isOnTable } from './ball.js';
import { Simulator } from './engine.js';
import { defaultOptions } from './physics-params.js';

export const LEVEL_K = { easy: 4, medium: 10, hard: 16, pro: 24 };
/** Perfiles predefinidos (Personalizado). noise = sigma de puntería en grados. */
export const PRESETS = {
  facil: { name: 'Fácil', level: 'easy', noise: 1.6, aggression: 0.6, power: 1, speed: 1 },
  media: { name: 'Media', level: 'medium', noise: 0.7, aggression: 0.7, power: 1, speed: 1 },
  dificil: { name: 'Difícil', level: 'hard', noise: 0.32, aggression: 0.8, power: 1, speed: 1.15 },
  pro: { name: 'Pro', level: 'pro', noise: 0.18, aggression: 0.9, power: 1, speed: 1.3 },
};
export function resolveProfile(p) {
  const base = typeof p === 'string' ? (PRESETS[p] || PRESETS.media) : (p || PRESETS.media);
  return { name: 'CPU', level: 'medium', noise: 0.5, aggression: 0.7, power: 1, speed: 1, ...base };
}
const POWERS = [0.18, 0.28, 0.4, 0.55, 0.75];
const VERTS = [-0.6, -0.25, 0, 0.3, 0.6];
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

/** Distancia de la blanca a la bola legal más cercana (para jugadas de seguridad). */
function nearestTargetDist(g) {
  const cue = g.cueBall;
  if (!isOnTable(cue)) return 0;
  let d = Infinity;
  for (const id of g.legalTargets) {
    const b = g.ball(id);
    if (b && isOnTable(b)) d = Math.min(d, vdist(b.pos, cue.pos));
  }
  return Number.isFinite(d) ? d : 0;
}

/**
 * Puntúa el resultado de un tiro desde el punto de vista de `me`.
 * Una falta nunca debe salir más barata que una jugada legal: la penalización es mayor
 * que cualquier diferencia en lo que se le deja al rival.
 */
function evaluate(state, res, me, calledPocket) {
  const g = state.clone();
  const rep = g.apply(res, calledPocket);
  if (g.frameOver) return g.winner === me ? 10000 : -10000;
  if (state.isSnooker && g.pendingDecision.kind === 'snookerFoul') g.resolveSnookerFoulDecision(true, g.pendingDecision.freeBallAvailable);
  const E = Math.min(easyPots(g), 5);
  let s = 0;
  if (rep.foul) {
    s -= state.isSnooker ? 900 + 60 * (rep.foulPoints || 4) : 1200;
    s -= 40 * E;
    return s;
  }
  if (rep.turnContinues && g.current === me) {
    const pts = state.isScored ? rep.pointsScored : res.pocketedIDs.filter((i) => i !== 0).length * 3;
    // posición: tiros fáciles para la siguiente bola, sin quedarse pegado ni lejísimos
    const d = nearestTargetDist(g);
    s += 500 + pts * 25 + 45 * Math.min(E, 3) + (d > 0.12 && d < 1.2 ? 30 : 0);
    if (E === 0) s -= 120;
  } else {
    // turno para el rival: cuanto menos le dejemos, mejor
    s -= 90 * E;
    s += 40 * Math.min(nearestTargetDist(g), 2.5);
    if ((state.mode === 'snooker15' || state.mode === 'snooker6') && g.isSnookered()) s += 260;
    if (!state.isSnooker && g.ballInHand !== 'none') s -= 300;
  }
  return s;
}

/** Pirámide rusa: se puede tirar con cualquier bola; prueba las más prometedoras. */
export function chooseShot(state, profileIn = 'media', opts = {}) {
  if (state.mode !== 'pyramid' || state.ballInHand !== 'none') return chooseShotCore(state, profileIn, opts);
  const balls = state.balls.filter((b) => isOnTable(b));
  const pockets = state.table.pockets;
  // Puntuación barata: bola de tiro cerca de una bola que está bien orientada a una tronera.
  const rate = (s) => {
    let best = Infinity;
    for (const o of balls) {
      if (o === s) continue;
      for (const p of pockets) {
        const a = vsub(o.pos, s.pos), b = vsub(p.center, o.pos);
        const la = vlen(a), lb = vlen(b);
        if (vdot(a, b) / (la * lb) < 0.75) continue;
        best = Math.min(best, la + lb);
      }
    }
    return best;
  };
  const cands = balls.map((b) => ({ b, r: rate(b) })).sort((x, y) => x.r - y.r).slice(0, 5).map((c) => c.b.id);
  if (!cands.includes(0)) cands.push(0);
  const budget = opts.timeBudgetMs ? { ...opts, timeBudgetMs: opts.timeBudgetMs / cands.length } : opts;
  let best = null;
  for (const id of cands) {
    const st = state.clone();
    if (id !== 0) st.selectStriker(id);
    const plan = chooseShotCore(st, profileIn, budget);
    if (!best || plan.score > best.score) best = { ...plan, striker: id };
  }
  return best;
}

function chooseShotCore(state, profileIn = 'media', opts = {}) {
  const prof = resolveProfile(profileIn);
  const lv = { K: LEVEL_K[prof.level] || 8, sigma: prof.noise };
  const powers = POWERS.map((p) => Math.min(1, p * prof.power));
  const bigThreshold = 0.8;
  const me = state.current;
  const sim = new Simulator(state.table, state.physics, state.cueSpecs, opts.options || defaultOptions());
  const R = state.R;
  const cfg = { recordFrames: false, maxTime: 40 };
  const deadline = opts.timeBudgetMs ? performance.now() + opts.timeBudgetMs : Infinity;

  let best = null; // {score, shot, cuePos, calledPocket, continues, st}
  const pool = [];
  const consider = (s, shot, cuePos, calledPocket, continues, st) => {
    const c = { score: s, shot, cuePos, calledPocket, continues, st };
    pool.push(c);
    if (!best || s > best.score) best = c;
  };

  const runShot = (st, shot, cuePos, calledPocket) => {
    const res = sim.simulate(st.balls, shot, st.cueIndex, cfg);
    const sc = evaluate(st, res, me, calledPocket);
    const g = st.clone();
    const rep = g.apply(res, calledPocket);
    consider(sc, shot, cuePos, calledPocket, rep.turnContinues && !rep.foul || (g.frameOver && g.winner === me), st);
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

  // Seguridad si nada continúa el turno (o si el mejor tiro es demasiado arriesgado)
  if ((!state.isBreakShot || state.isSnooker) && (!best || !best.continues || best.score < 450)) {
    const origins = [];
    if (inHand && state.isSnooker) {
      // Bola en mano en la D: probar varias posiciones (saque de snooker incluido)
      const m = state.markings;
      for (const fy of [-0.9, -0.65, -0.4, -0.15, 0.15, 0.4, 0.65, 0.9]) {
        const pos = { x: m.baulkLineX - 0.07, y: fy * m.dRadius * 0.9 };
        if (state.isValidCuePlacement(pos)) origins.push(withCue(pos));
      }
    }
    if (!origins.length) {
      origins.push(best && best.cuePos ? withCue(best.cuePos) : (inHand ? withCue(state.isValidCuePlacement(cueNow) ? cueNow : state.findFreeSpot(cueNow)) : state));
    }
    const safeties = [], kicks = [];
    for (const st of origins) {
      const pos = st.cueBall.pos;
      const targets = st.legalTargets.map((id) => st.ball(id)).filter((b) => b && isOnTable(b))
        .sort((a, b) => vdist(a.pos, pos) - vdist(b.pos, pos)).slice(0, 10);
      for (const t of targets) {
        // escapes a una banda (imagen especular de la bola respecto a cada banda)
        const hl = st.table.spec.length / 2 - R, hw = st.table.spec.width / 2 - R;
        for (const m of [{ x: 2 * hl - t.pos.x, y: t.pos.y }, { x: -2 * hl - t.pos.x, y: t.pos.y }, { x: t.pos.x, y: 2 * hw - t.pos.y }, { x: t.pos.x, y: -2 * hw - t.pos.y }]) {
          for (const p of [0.3, 0.45, 0.6]) kicks.push({ st, pos, shot: mkShot(vangle(vsub(m, pos)), p, 0) });
        }
        // solo bolas a las que se puede dar directamente
        if (st.pathBlocked(pos, t.pos, [0, t.id]) && st.pathBlocked(pos, vadd(t.pos, vscale(vnorm({ x: -(t.pos.y - pos.y), y: t.pos.x - pos.x }), 1.6 * R)), [0, t.id])) continue;
        const d = Math.max(vdist(t.pos, pos), 0.1);
        for (const f of [0, 0.4, -0.4, 0.75, -0.75, 0.93, -0.93]) {
          const o = Math.asin(clamp(f * 2 * R / d, -0.99, 0.99));
          for (const p of [0.14, 0.22, 0.32, 0.45]) {
            const side = Math.abs(f) > 0.7 ? -Math.sign(f) * 0.3 : 0;
            safeties.push({ st, pos, shot: { angle: vangle(vsub(t.pos, pos)) + o, power: p, side, vertical: f === 0 ? -0.3 : 0, elevation: 0 } });
          }
        }
      }
    }
    for (let i = safeties.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [safeties[i], safeties[j]] = [safeties[j], safeties[i]];
    }
    const nSafe = { easy: 40, medium: 90, hard: 160, pro: 240 }[prof.level] || 90;
    const directOK = safeties.length > 0;
    // si no hay bola directa (snooker), probar escapes por banda
    const list = directOK ? safeties.slice(0, nSafe) : kicks;
    if (directOK && (!best || best.score < 0)) list.push(...kicks.slice(0, 30));
    for (const sf of list) {
      if (performance.now() > deadline) break;
      runShot(sf.st, sf.shot, inHand ? sf.pos : null, null);
    }
  }

  // Robustez: repetir los mejores tiros con el error de puntería del perfil y quedarse con el más fiable
  if (pool.length > 1 && lv.sigma > 0.02) {
    pool.sort((a, b) => b.score - a.score);
    const top = pool.slice(0, prof.level === 'easy' ? 3 : 6);
    const dA = Math.max(lv.sigma, 0.08) * Math.PI / 180;
    let bestR = null;
    for (const c of top) {
      if (performance.now() > deadline + 800) break;
      let sum = c.score * 0.4;
      for (const sg of [-1, 1]) {
        const sh = { ...c.shot, angle: c.shot.angle + sg * dA };
        const res = sim.simulate(c.st.balls, sh, c.st.cueIndex, cfg);
        sum += 0.3 * evaluate(c.st, res, me, c.calledPocket);
      }
      if (!bestR || sum > bestR.r) bestR = { r: sum, c };
    }
    if (bestR) best = { ...bestR.c, score: bestR.r };
  }

  if (!best) {
    // Último recurso: golpe suave a la bola legal más cercana
    const t = state.legalTargets.map((id) => state.ball(id)).filter(Boolean)
      .sort((a, b) => vdist(a.pos, cueNow) - vdist(b.pos, cueNow))[0];
    const a = t ? vangle(vsub(t.pos, cueNow)) : 0;
    best = { score: -Infinity, shot: mkShot(a, 0.4, 0), cuePos: null, calledPocket: null };
  }

  // Error humano: dispersión normal y, de vez en cuando, un fallo claro (nadie limpia todas las mesas)
  const slip = { easy: 0.2, medium: 0.12, hard: 0.08, pro: 0.05 }[prof.level] ?? 0.12;
  const k = Math.random() < slip ? 3 + Math.random() * 3 : 1;
  const shot = {
    ...best.shot,
    angle: best.shot.angle + gaussian() * lv.sigma * k * Math.PI / 180,
    power: clamp(best.shot.power * (1 + gaussian() * 0.04 * k), 0.05, 1),
  };
  return { shot, cuePos: best.cuePos, calledPocket: best.calledPocket, score: best.score };
}
