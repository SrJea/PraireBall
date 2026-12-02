// Reglas de snooker (portado de SnookerRules.swift). Métodos que se añaden a GameState.prototype.
import { v2, vdist, vnorm, vsub, vdot, vperp, vscale, vadd, vlen } from './vector.js';
import { isOnTable, isRed, snookerColour, snookerValue, SNOOKER_COLOURS, COLOUR_NAMES, BLACK } from './ball.js';
import { spotFor } from './racks.js';

const snookerName = (b) => (isRed(b) ? 'roja' : snookerColour(b) != null ? COLOUR_NAMES[snookerColour(b)].toLowerCase() : 'blanca');

export const snookerMethods = {
  applySnooker(r) {
    const rep = newReport();
    const first = r.firstContactBallID;
    const potted = r.pocketedIDs.filter((id) => id !== 0);
    const cuePotted = r.pocketedIDs.includes(0);
    const firstBall = first != null ? this.balls.find((b) => b.id === first) || null : null;
    const usingFreeBall = this.freeBall;
    this.freeBall = false;
    const ph = this.snookerPhase;

    let nominated = null;
    if (firstBall && snookerColour(firstBall) != null) {
      if (ph.kind === 'colour') nominated = firstBall.id;
      else if (ph.kind === 'red') { if (usingFreeBall) nominated = firstBall.id; }
      else if (usingFreeBall && snookerColour(firstBall) !== ph.colour) nominated = firstBall.id;
    }

    const foulValues = [4];
    let foul = false;
    let reason = null;
    const addFoul = (msg, ...values) => {
      if (!foul) reason = msg;
      foul = true;
      foulValues.push(...values);
    };

    let onValue;
    if (ph.kind === 'red') onValue = 1;
    else if (ph.kind === 'colour') {
      const nb = nominated != null ? this.balls.find((b) => b.id === nominated) : null;
      onValue = nb ? snookerValue(nb) : 0;
    } else onValue = ph.colour;
    foulValues.push(onValue);

    if (firstBall) {
      let legalFirst;
      if (ph.kind === 'red') legalFirst = isRed(firstBall) || (usingFreeBall && snookerColour(firstBall) != null);
      else if (ph.kind === 'colour') legalFirst = snookerColour(firstBall) != null;
      else legalFirst = snookerColour(firstBall) === ph.colour || (usingFreeBall && snookerColour(firstBall) != null);
      if (!legalFirst) addFoul(`Primera bola tocada incorrecta (${snookerName(firstBall)})`, snookerValue(firstBall));
    } else {
      addFoul('La blanca no tocó ninguna bola');
    }

    let legalPoints = 0;
    const pottedOn = [];
    for (const id of potted) {
      const b = r.finalBalls.find((x) => x.id === id);
      if (!b) continue;
      if (ph.kind === 'red') {
        if (isRed(b)) { legalPoints += 1; pottedOn.push(id); }
        else if (id === nominated) { legalPoints += 1; pottedOn.push(id); }
        else addFoul(`Metió ${snookerName(b)} sin estar en juego`, snookerValue(b));
      } else if (ph.kind === 'colour') {
        if (id === nominated && pottedOn.length === 0) { legalPoints += snookerValue(b); pottedOn.push(id); }
        else addFoul(`Metió ${snookerName(b)} sin estar en juego`, snookerValue(b));
      } else {
        if (snookerColour(b) === ph.colour && pottedOn.length === 0) { legalPoints += ph.colour; pottedOn.push(id); }
        else if (id === nominated && pottedOn.length === 0) { legalPoints += ph.colour; pottedOn.push(id); }
        else addFoul(`Metió ${snookerName(b)} sin estar en juego`, snookerValue(b));
      }
    }
    if (cuePotted) addFoul('Blanca a tronera');

    const lowest = () => this.lowestColourOnTable() ?? BLACK;

    if (foul) {
      const pts = Math.min(7, Math.max(...foulValues));
      rep.foul = true;
      rep.foulReason = reason;
      rep.foulPoints = pts;
      this.players[1 - this.current].score += pts;
      this.players[this.current].consecutiveFouls += 1;
      rep.messages.push(`Falta: ${reason}. ${pts} puntos para ${this.players[1 - this.current].name}`);

      for (const id of potted) {
        const b = this.ball(id);
        if (b && snookerColour(b) != null) this.respotColour(id);
      }
      this._endBreak();

      if (ph.kind === 'clearance' && ph.colour === BLACK) {
        if (this._finishSnookerFrameIfNeeded(rep)) return rep;
      }
      if (ph.kind === 'clearance') {
        // sigue en juego el mismo color
      } else if (this.redsOnTable === 0) {
        this.snookerPhase = { kind: 'clearance', colour: lowest() };
      } else {
        this.snookerPhase = { kind: 'red', colour: 0 };
      }

      this.switchTurn();
      if (cuePotted) {
        this.ballInHand = 'inD';
        const ci = this.indexOf(0);
        const m = this.markings;
        this.balls[ci] = {
          ...this.balls[ci], state: 0, pocket: null,
          pos: this.findFreeSpot(vsub(m.brownSpot, v2(m.dRadius * 0.5, 0))),
        };
        this.pendingDecision = { kind: 'snookerFoul', freeBallAvailable: false };
      } else {
        this.ballInHand = 'none';
        this.pendingDecision = { kind: 'snookerFoul', freeBallAvailable: this.isSnookered() };
      }
      return rep;
    }

    // Tiro legal
    this.players[this.current].consecutiveFouls = 0;
    this.ballInHand = 'none';
    this.pendingDecision = { kind: 'none', freeBallAvailable: false };
    rep.pointsScored = legalPoints;
    if (legalPoints > 0) {
      const pl = this.players[this.current];
      pl.score += legalPoints;
      this.currentBreak += legalPoints;
      pl.highestBreak = Math.max(pl.highestBreak, this.currentBreak);
    }

    if (ph.kind === 'red') {
      if (nominated != null && pottedOn.includes(nominated)) this.respotColour(nominated);
      if (pottedOn.length) {
        this.snookerPhase = { kind: 'colour', colour: 0 };
        rep.turnContinues = true;
      } else {
        this.snookerPhase = this.redsOnTable > 0 ? { kind: 'red', colour: 0 } : { kind: 'clearance', colour: lowest() };
      }
    } else if (ph.kind === 'colour') {
      if (pottedOn.length) this.respotColour(pottedOn[0]);
      this.snookerPhase = this.redsOnTable > 0 ? { kind: 'red', colour: 0 } : { kind: 'clearance', colour: lowest() };
      rep.turnContinues = pottedOn.length > 0;
    } else {
      const c = ph.colour;
      if (pottedOn.length) {
        const id = pottedOn[0];
        if (id === nominated && id !== c) {
          this.respotColour(id);
        } else {
          rep.turnContinues = true;
          if (c === BLACK) {
            if (this._finishSnookerFrameIfNeeded(rep)) return rep;
          }
          this.snookerPhase = { kind: 'clearance', colour: lowest() };
        }
        rep.turnContinues = true;
      }
    }

    if (rep.turnContinues) {
      if (legalPoints > 0) rep.messages.push(`+${legalPoints} (tacada ${this.currentBreak})`);
    } else {
      this._endBreak();
      this.switchTurn();
    }
    return rep;
  },

  _finishSnookerFrameIfNeeded(rep) {
    const s0 = this.players[0].score, s1 = this.players[1].score;
    if (s0 === s1) {
      this.respotColour(BLACK);
      this.snookerPhase = { kind: 'clearance', colour: BLACK };
      this.respottedBlack = true;
      this.current = Math.random() < 0.5 ? 0 : 1;
      this.ballInHand = 'inD';
      this.pendingDecision = { kind: 'none', freeBallAvailable: false };
      rep.turnContinues = false;
      rep.messages.push(`Empate: se recoloca la negra. Sale ${this.players[this.current].name} desde la D`);
      return true;
    }
    rep.frameOver = true;
    rep.winner = s0 > s1 ? 0 : 1;
    rep.messages.push(`${this.players[rep.winner].name} gana el frame ${Math.max(s0, s1)}–${Math.min(s0, s1)}`);
    this._endBreak();
    return true;
  },

  _endBreak() {
    const pl = this.players[this.current];
    pl.highestBreak = Math.max(pl.highestBreak, this.currentBreak);
    this.currentBreak = 0;
  },

  lowestColourOnTable() {
    let best = null;
    for (const b of this.balls) {
      const c = isOnTable(b) ? snookerColour(b) : null;
      if (c != null && (best == null || c < best)) best = c;
    }
    return best;
  },

  respotColour(id) {
    const i = this.indexOf(id);
    if (i < 0) return;
    const c = snookerColour(this.balls[i]);
    if (c == null) return;
    const m = this.markings, R = this.R;
    let target = spotFor(c, m);
    if (!this.isFree(target, id)) {
      const alt = SNOOKER_COLOURS.slice().reverse().map((k) => spotFor(k, m)).find((s) => this.isFree(s, id));
      if (alt) target = alt;
      else {
        let p = spotFor(c, m);
        const step = R * 0.2;
        while (!this.isFree(p, id) && p.x < this.table.halfLength - R) p = v2(p.x + step, p.y);
        if (!this.isFree(p, id)) {
          p = spotFor(c, m);
          while (!this.isFree(p, id) && p.x > -this.table.halfLength + R) p = v2(p.x - step, p.y);
        }
        target = p;
      }
    }
    this.balls[i] = { ...this.balls[i], pos: target, state: 0, pocket: null };
  },

  isSnookered() {
    const cue = this.cueBall.pos, R = this.R;
    const ph = this.snookerPhase;
    let ons;
    if (ph.kind === 'red') ons = this.balls.filter((b) => isRed(b) && isOnTable(b));
    else if (ph.kind === 'colour') ons = this.balls.filter((b) => snookerColour(b) != null && isOnTable(b));
    else ons = this.balls.filter((b) => snookerColour(b) === ph.colour && isOnTable(b));
    for (const target of ons) {
      const dir = vnorm(vsub(target.pos, cue));
      const perp = vperp(dir);
      let bothClear = true;
      for (const sgn of [-1, 1]) {
        const ghost = vadd(target.pos, vscale(perp, sgn * 2 * R * 0.999));
        if (this.pathBlocked(cue, ghost, [0, target.id])) { bothClear = false; break; }
      }
      if (bothClear) return false;
    }
    return ons.length > 0;
  },

  pathBlocked(a, b, ignoring) {
    const R = this.R;
    const ab = vsub(b, a);
    const len = vlen(ab);
    if (!(len > 1e-9)) return false;
    const ux = ab.x / len, uy = ab.y / len;
    for (const o of this.balls) {
      if (!isOnTable(o) || ignoring.includes(o.id)) continue;
      const t = (o.pos.x - a.x) * ux + (o.pos.y - a.y) * uy;
      if (!(t > 0 && t < len + 2 * R)) continue;
      const tc = Math.min(t, len);
      if (Math.hypot(a.x + ux * tc - o.pos.x, a.y + uy * tc - o.pos.y) < 2 * R - 1e-6) return true;
    }
    return false;
  },

  resolveSnookerFoulDecision(playOn, takeFreeBall) {
    if (this.pendingDecision.kind !== 'snookerFoul') return;
    const fbAvailable = this.pendingDecision.freeBallAvailable;
    this.pendingDecision = { kind: 'none', freeBallAvailable: false };
    if (playOn) {
      this.freeBall = fbAvailable && takeFreeBall;
    } else {
      this.switchTurn();
      this.freeBall = false;
    }
  },
};

export function newReport() {
  return {
    foul: false, foulReason: null, pointsScored: 0, foulPoints: 0, pottedIDs: [],
    turnContinues: false, messages: [], frameOver: false, winner: null,
  };
}
export { snookerName, vdot, vdist };
