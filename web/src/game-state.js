// Estado de una partida (portado de GameState.swift).
import { v2, vdist, vnorm, vsub, v2angle } from './vector.js';
import { isOnTable, cueBall, makeBall, SNOOKER_COLOURS, isRed, snookerColour } from './ball.js';
import {
  SPEC_POOL9, SPEC_SNOOKER12, SPEC_HEYBALL, SPEC_SINUCA, SPEC_BAR, SPEC_PYRAMID, makeTableGeometry, makeMarkings,
} from './table.js';
import { BALL_POOL, BALL_SNOOKER, CUE_POOL, CUE_SNOOKER, BALL_BAR, BALL_PYRAMID, CUE_PYRAMID } from './physics-params.js';
import * as Racks from './racks.js';
import { snookerMethods } from './snooker-rules.js';
import { poolMethods } from './pool-rules.js';
import { extraMethods, SINUCA_FOUL, POINTS8_FOUL, SINUQUINHA_RULES } from './extra-rules.js';

export const MODES = {
  snooker15: { id: 'snooker15', title: 'Snooker 15 rojas', subtitle: 'Mesa de 12 pies, reglas WPBSA', isSnooker: true, spec: SPEC_SNOOKER12 },
  snooker6: { id: 'snooker6', title: 'Snooker 6 rojas', subtitle: 'Formato rápido de 6 rojas', isSnooker: true, spec: SPEC_SNOOKER12 },
  eightBall: { id: 'eightBall', title: '8 Bolas clásico', subtitle: 'Lisas y rayadas, cantar tronera de la 8', isSnooker: false, spec: SPEC_POOL9 },
  nineBall: { id: 'nineBall', title: '9 Bolas', subtitle: 'Toca siempre la bola más baja', isSnooker: false, spec: SPEC_POOL9 },
  heyball: { id: 'heyball', title: 'Heyball', subtitle: '8 bolas chino, troneras estrechas', isSnooker: false, spec: SPEC_HEYBALL },
  points8: { id: 'points8', title: 'Bola 8 a puntos', subtitle: 'Cada bola vale su número', isSnooker: false, scored: true, spec: SPEC_POOL9 },
  sinuca: { id: 'sinuca', title: 'Sinuca brasileña', subtitle: 'Bola de la vez y castigo de 7', isSnooker: true, scored: true, spec: SPEC_SINUCA },
  sinuquinha: { id: 'sinuquinha', title: 'Sinuquinha', subtitle: 'Bola 8 de bar: sin bola en mano', isSnooker: false, spec: SPEC_BAR, ball: BALL_BAR, fixedRules: SINUQUINHA_RULES },
  bolinho: { id: 'bolinho', title: 'Bolinho', subtitle: '3 bolas: gana quien mete la última', isSnooker: false, spec: SPEC_BAR, ball: BALL_BAR, fixedRules: SINUQUINHA_RULES },
  pyramid: { id: 'pyramid', title: 'Pirámide rusa', subtitle: 'Bolas blancas, tira con cualquiera', isSnooker: false, scored: true, spec: SPEC_PYRAMID, ball: BALL_PYRAMID, cue: CUE_PYRAMID },
};
/** Modos de snooker con las reglas WPBSA (rojas y colores). */
export const isWPBSA = (mode) => mode === 'snooker15' || mode === 'snooker6';
export const MODE_IDS = Object.keys(MODES);
export const modePhysics = (mode) => MODES[mode].ball || (MODES[mode].isSnooker ? BALL_SNOOKER : BALL_POOL);
export const modeCue = (mode) => MODES[mode].cue || (MODES[mode].isSnooker ? CUE_SNOOKER : CUE_POOL);

const tableCache = new Map();
const markCache = new Map();
export function tableFor(mode) {
  if (!tableCache.has(mode)) tableCache.set(mode, makeTableGeometry(MODES[mode].spec));
  return tableCache.get(mode);
}
export function markingsFor(mode) {
  if (!markCache.has(mode)) markCache.set(mode, makeMarkings(MODES[mode].spec));
  return markCache.get(mode);
}

export const groupContains = (g, n) => (g === 'solids' ? n >= 1 && n <= 7 : n >= 9 && n <= 15);
export const groupOpposite = (g) => (g === 'solids' ? 'stripes' : 'solids');
export const groupName = (g) => (g === 'solids' ? 'Lisas' : 'Rayadas');

/** Reglas de pool configurables (partidas entre personas). */
export const DEFAULT_RULES = {
  callPocket: true,          // cantar la tronera de la 8 (8 bolas)
  foulBallInHand: 'anywhere', // tras falta: 'anywhere' | 'kitchen' (detrás de la línea) | 'none' (solo cambio de turno)
  railFoul: true,            // falta si ninguna bola toca banda tras el contacto
  wrongBallFoul: true,       // falta si la primera bola tocada no es la tuya
  breakFour: true,           // saque legal: 4 bolas a banda o alguna metida
  eightOnBreak: 'respot',    // la 8 en el saque: 'respot' | 'win' | 'lose'
  threeFouls: true,          // 9 bolas: tres faltas seguidas pierden
};
export const BAR_RULES = {
  callPocket: false, foulBallInHand: 'kitchen', railFoul: false, wrongBallFoul: true,
  breakFour: false, eightOnBreak: 'win', threeFouls: false,
};

export const makePlayer = (name, isCPU = false) => ({
  name, isCPU, score: 0, framesWon: 0, group: null, consecutiveFouls: 0, highestBreak: 0,
});

export class GameState {
  constructor(mode, players, seed = Math.floor(Math.random() * 2 ** 31) + 1, rules = null) {
    this.mode = mode;
    this.rules = { ...DEFAULT_RULES, ...(MODES[mode].fixedRules || rules || {}) };
    this.players = players;
    this.rackSeed = seed;
    this.balls = [];
    this.current = 0;
    this.breaker = 0;
    this.isBreakShot = true;
    this.ballInHand = MODES[mode].isSnooker ? 'inD' : 'behindHeadString';
    this.pendingDecision = { kind: 'none', freeBallAvailable: false };
    this.frameOver = false;
    this.winner = null;
    this.frameNumber = 1;
    this.tableOpen = true;
    this.snookerPhase = { kind: 'red', colour: 0 };
    this.freeBall = false;
    this.currentBreak = 0;
    this.respottedBlack = false;
    this.sinucaState = 'start';
    this.lastReport = null;
    this.rack();
  }

  static restore(obj) {
    return Object.setPrototypeOf(structuredClone(obj), GameState.prototype);
  }
  clone() { return GameState.restore(this); }

  get isSnooker() { return MODES[this.mode].isSnooker; }
  /** El marcador es por puntos (snooker, sinuca, bola 8 a puntos). */
  get isScored() { return MODES[this.mode].isSnooker || !!MODES[this.mode].scored; }
  get table() { return tableFor(this.mode); }
  get markings() { return markingsFor(this.mode); }
  get physics() { return modePhysics(this.mode); }
  get cueSpecs() { return modeCue(this.mode); }
  get R() { return this.physics.R; }

  rack() {
    const m = this.markings, R = this.R;
    let list;
    switch (this.mode) {
      case 'snooker15': list = Racks.snooker(m, R, 15); break;
      case 'snooker6': list = Racks.snooker(m, R, 6); break;
      case 'nineBall': list = Racks.nineBall(m, R, this.rackSeed); break;
      case 'sinuca': list = Racks.sinuca(m, R, this.table.spec.width); break;
      case 'bolinho': list = Racks.bolinho(m, R); break;
      case 'pyramid': list = Racks.pyramid(m, R); break;
      default: list = Racks.eightBall(m, R, this.rackSeed);
    }
    const cueStart = this.isSnooker
      ? v2(m.baulkLineX - m.dRadius * 0.5, m.dRadius * 0.4)
      : v2(m.headStringX - 0.1, 0);
    list.push(this.mode === 'pyramid' ? makeBall(0, { t: 'pyrcue' }, cueStart) : cueBall(cueStart));
    this.balls = list.sort((a, b) => a.id - b.id);
    this.isBreakShot = true;
    this.ballInHand = this.isSnooker ? 'inD' : 'behindHeadString';
    this.tableOpen = true;
    this.snookerPhase = { kind: 'red', colour: 0 };
    this.freeBall = false;
    this.currentBreak = 0;
    this.respottedBlack = false;
    this.sinucaState = 'start';
    this.frameOver = false;
    this.winner = null;
    this.pendingDecision = { kind: 'none', freeBallAvailable: false };
    for (const p of this.players) {
      p.group = null;
      p.consecutiveFouls = 0;
      if (this.isScored) p.score = 0;
    }
  }

  nextFrame() {
    this.frameNumber += 1;
    this.rackSeed = (Math.imul(this.rackSeed, 1664525) + 1013904223) >>> 1;
    this.breaker = 1 - this.breaker;
    this.current = this.breaker;
    this.rack();
  }

  // --- Consultas ---
  get cueIndex() { return this.balls.findIndex((b) => b.id === 0); }
  get cueBall() { return this.balls[this.cueIndex]; }
  indexOf(id) { return this.balls.findIndex((b) => b.id === id); }
  ball(id) { return this.balls.find((b) => b.id === id) || null; }
  get objectBallsOnTable() { return this.balls.filter((b) => b.id !== 0 && isOnTable(b)); }
  get redsOnTable() { return this.balls.filter((b) => isRed(b) && isOnTable(b)).length; }

  get snookerPointsRemaining() {
    let colours = 0;
    for (const b of this.balls) if (isOnTable(b) && snookerColour(b) != null) colours += snookerColour(b);
    const reds = this.redsOnTable;
    switch (this.snookerPhase.kind) {
      case 'red': return reds * 8 + colours;
      case 'colour': return 7 + reds * 8 + colours;
      default: return colours;
    }
  }

  get legalTargets() {
    const onT = (b) => isOnTable(b);
    switch (this.mode) {
      case 'snooker15':
      case 'snooker6': {
        let ids;
        const ph = this.snookerPhase;
        if (ph.kind === 'red') ids = this.balls.filter((b) => isRed(b) && onT(b)).map((b) => b.id);
        else if (ph.kind === 'colour') ids = this.balls.filter((b) => snookerColour(b) != null && onT(b)).map((b) => b.id);
        else ids = [ph.colour];
        if (this.freeBall) ids = ids.concat(this.balls.filter((b) => snookerColour(b) != null && onT(b)).map((b) => b.id));
        return [...new Set(ids)].sort((a, b) => a - b);
      }
      case 'nineBall': {
        const ids = this.objectBallsOnTable.map((b) => b.id);
        return ids.length ? [Math.min(...ids)] : [];
      }
      case 'sinuca': {
        const on = this.sinucaOnBall();
        if (this.sinucaState === 'mustOn') return on != null ? [on] : [];
        return this.objectBallsOnTable.map((b) => b.id).sort((a, b) => a - b);
      }
      case 'points8': case 'bolinho': case 'pyramid': return this.objectBallsOnTable.map((b) => b.id);
      default: {
        const ids = this.objectBallsOnTable.map((b) => b.id);
        if (this.isBreakShot) return ids;
        const g = this.players[this.current].group;
        if (!g || this.tableOpen) return ids.filter((n) => n !== 8);
        const mine = ids.filter((n) => groupContains(g, n));
        return mine.length ? mine : [8];
      }
    }
  }

  get isShootingEight() {
    if (!(this.mode === 'eightBall' || this.mode === 'heyball' || this.mode === 'sinuquinha') || this.tableOpen || this.isBreakShot) return false;
    const g = this.players[this.current].group;
    if (!g) return false;
    return !this.objectBallsOnTable.some((b) => groupContains(g, b.id));
  }
  get ruleset() { return { ...DEFAULT_RULES, ...(this.rules || {}) }; }
  get requiresCalledPocket() { return this.mode === 'eightBall' && this.ruleset.callPocket && this.isShootingEight; }

  isValidCuePlacement(p) {
    const R = this.R;
    if (!this.table.isInsidePlayfield(p, R)) return false;
    for (const b of this.balls) if (b.id !== 0 && isOnTable(b) && vdist(b.pos, p) < 2 * R + 1e-4) return false;
    switch (this.ballInHand) {
      case 'none': case 'anywhere': return true;
      case 'behindHeadString': return this.markings.isBehindHeadString(p);
      case 'inD': return this.markings.isInD(p);
    }
    return true;
  }

  // --- Aplicar resultado ---
  apply(result, calledPocket = null) {
    const before = this.balls;
    this.balls = result.finalBalls.map((b) => {
      const c = { ...b, vel: v2(0, 0), spin: { x: 0, y: 0, z: 0 } };
      if (isOnTable(c)) c.state = 0;
      return c;
    });
    let report;
    switch (this.mode) {
      case 'snooker15': case 'snooker6': report = this.applySnooker(result); break;
      case 'nineBall': report = this.applyNineBall(result, before); break;
      case 'sinuca': report = this.applySinuca(result, before); break;
      case 'points8': report = this.applyPoints8(result, before); break;
      case 'sinuquinha': report = this.applySinuquinha(result, calledPocket, before); break;
      case 'bolinho': report = this.applyBolinho(result, before); break;
      case 'pyramid': report = this.applyPyramid(result, before); break;
      default: report = this.applyEightBall(result, calledPocket, before);
    }
    report.pottedIDs = result.pocketedIDs;
    this.isBreakShot = false;
    if (report.frameOver) {
      this.frameOver = true;
      this.winner = report.winner;
      if (report.winner != null) this.players[report.winner].framesWon += 1;
    }
    this.lastReport = report;
    return report;
  }

  /** Falta por agotar el tiempo de tiro (reloj de tiro, como en el Shoot Out y en el pool profesional). */
  applyTimeFoul() {
    const rep = { foul: true, foulReason: 'Tiempo agotado', foulPoints: 0, messages: [], turnContinues: false, pointsScored: 0, pottedIDs: [], frameOver: false, winner: null };
    const me = this.current, opp = 1 - me;
    if (this.mode === 'sinuca') {
      this._sinucaFoul(rep, 'tiempo agotado', []);
    } else if (this.mode === 'points8') {
      this.players[opp].score += POINTS8_FOUL;
      rep.foulPoints = POINTS8_FOUL;
      this._endBreak();
      this._foulPool(rep, `Tiempo agotado (+${POINTS8_FOUL} para el rival)`, 'anywhere');
    } else if (this.mode === 'pyramid') {
      this._pyramidPenalty(rep, 'tiempo agotado', [], false);
    } else if (this.mode === 'bolinho') {
      rep.messages.push(`Tiempo agotado. Turno de ${this.players[opp].name}`);
      this.switchTurn();
    } else if (this.isSnooker) {
      const ph = this.snookerPhase;
      const pts = ph.kind === 'clearance' ? Math.max(4, ph.colour) : 4;
      rep.foulPoints = pts;
      this.players[opp].score += pts;
      this.players[me].consecutiveFouls += 1;
      rep.messages.push(`Falta: tiempo agotado. ${pts} puntos para ${this.players[opp].name}`);
      this._endBreak();
      if (ph.kind !== 'clearance') this.snookerPhase = this.redsOnTable > 0 ? { kind: 'red', colour: 0 } : { kind: 'clearance', colour: this.lowestColourOnTable() ?? 7 };
      this.freeBall = false;
      this.switchTurn();
      this.ballInHand = this.ballInHand === 'inD' ? 'inD' : 'none';
      this.pendingDecision = { kind: 'snookerFoul', freeBallAvailable: false };
    } else {
      this._foulPool(rep, 'Tiempo agotado', 'anywhere');
      if (this.mode === 'sinuquinha') this._sinuquinhaPenalty(rep);
      if (this.mode === 'nineBall' && this.ruleset.threeFouls && this.players[me].consecutiveFouls >= 3) {
        rep.frameOver = true; rep.winner = opp;
        rep.messages.push(`${this.players[me].name} hace tres faltas seguidas y pierde`);
      }
    }
    this.isBreakShot = false;
    if (rep.frameOver) { this.frameOver = true; this.winner = rep.winner; this.players[rep.winner].framesWon += 1; }
    this.lastReport = rep;
    return rep;
  }

  respotPoolBall(id) {
    const i = this.indexOf(id);
    if (i < 0) return;
    let p = this.markings.footSpot;
    const step = this.R * 0.25;
    while (!this.isFree(p, id) && p.x < this.table.halfLength - this.R) p = v2(p.x + step, p.y);
    if (!this.isFree(p, id)) {
      p = this.markings.footSpot;
      while (!this.isFree(p, id) && p.x > -this.table.halfLength + this.R) p = v2(p.x - step, p.y);
    }
    this.balls[i] = { ...this.balls[i], pos: p, state: 0, pocket: null };
  }

  isFree(p, ignoringId) {
    for (const b of this.balls) {
      if (b.id !== ignoringId && isOnTable(b) && vdist(b.pos, p) < 2 * this.R + 1e-4) return false;
    }
    return true;
  }

  switchTurn() { this.current = 1 - this.current; }
}
Object.assign(GameState.prototype, snookerMethods, poolMethods, extraMethods);
export { SNOOKER_COLOURS, vnorm, vsub, v2angle };
