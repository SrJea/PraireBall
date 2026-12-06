// Sinuca brasileña (reglas de la CBBS) y bola 8 a puntos. Métodos que se añaden a GameState.prototype.
//
// Sinuca: 7 bolas (roja 1, amarilla 2, verde 3, marrón 4, azul 5, rosa 6, negra 7) y la blanca.
// La «bola de la vez» es la de menor valor en la mesa; las demás son «numeradas».
//  - Cada tacada empieza por la bola de la vez (sin castigo) o por una numerada con castigo:
//    si no entra, 7 puntos para el rival.
//  - Numerada metida: suma su valor, vuelve a su marca y hay que seguir con la bola de la vez.
//  - Bola de la vez metida: suma y se queda fuera; el siguiente tiro es libre (numerada sin castigo).
//  - Falta: 7 puntos para el rival, bola en mano dentro de la D; las bolas metidas en falta vuelven.
//  - Gana quien más puntos tenga al meter la última bola (empate: se recoloca la negra).
//
// Bola 8 a puntos (regla de bar): las 15 bolas, cada bola metida suma su número. Vale tocar
// cualquier bola. Falta: 4 puntos para el rival, bola en mano y las bolas metidas vuelven a la mesa.
import { v2 } from './vector.js';
import { isOnTable, snookerValue, COLOUR_NAMES, BLACK } from './ball.js';
import { newReport } from './snooker-rules.js';

export const SINUCA_FOUL = 7;
export const POINTS8_FOUL = 4;

const sinucaName = (b) => (b.kind.t === 'red' ? 'roja' : COLOUR_NAMES[b.kind.c].toLowerCase());

export const extraMethods = {
  /** Id de la bola de la vez (menor valor en la mesa). */
  sinucaOnBall(balls = this.balls) {
    let best = null;
    for (const b of balls) {
      if (b.id === 0 || !isOnTable(b)) continue;
      if (!best || snookerValue(b) < snookerValue(best)) best = b;
    }
    return best ? best.id : null;
  },

  sinucaSpot(id) {
    const m = this.markings;
    if (id >= 100) return v2(m.pinkSpot.x, this.table.spec.width / 4);
    return { 2: m.yellowSpot, 3: m.greenSpot, 4: m.brownSpot, 5: m.blueSpot, 6: m.pinkSpot, 7: m.blackSpot }[id];
  },

  respotSinuca(id) {
    const i = this.indexOf(id);
    if (i < 0) return;
    const R = this.R;
    let p = this.sinucaSpot(id);
    const step = R * 0.25;
    for (let k = 0; k < 80 && !this.isFree(p, id); k++) p = v2(p.x + (k % 2 ? -1 : 1) * step * Math.ceil((k + 1) / 2), p.y);
    this.balls[i] = { ...this.balls[i], pos: p, state: 0, pocket: null };
  },

  _cueToD() {
    const i = this.indexOf(0);
    const m = this.markings;
    if (i >= 0 && !isOnTable(this.balls[i])) this.balls[i] = { ...this.balls[i], state: 0, pocket: null, pos: v2(m.baulkLineX - m.dRadius * 0.5, 0) };
    this.ballInHand = 'inD';
    const c = this.balls[this.indexOf(0)];
    if (!this.isValidCuePlacement(c.pos)) this.balls[this.indexOf(0)] = { ...c, pos: this.findFreeSpot(v2(m.baulkLineX - m.dRadius * 0.5, 0)) };
  },

  _sinucaFoul(rep, reason, potted) {
    for (const id of potted) this.respotSinuca(id);
    const me = this.current, opp = 1 - me;
    rep.foul = true; rep.foulReason = reason; rep.foulPoints = SINUCA_FOUL;
    this.players[opp].score += SINUCA_FOUL;
    this.players[me].consecutiveFouls += 1;
    rep.messages.push(`Falta: ${reason}. ${SINUCA_FOUL} puntos y bola en mano para ${this.players[opp].name}`);
    this._endBreak();
    this.switchTurn();
    this.sinucaState = 'start';
    this._cueToD();
    return rep;
  },

  applySinuca(r, before) {
    const rep = newReport();
    const first = r.firstContactBallID;
    const potted = r.pocketedIDs.filter((id) => id !== 0);
    const cuePotted = r.pocketedIDs.includes(0);
    const onId = this.sinucaOnBall(before);
    const state = this.sinucaState || 'start';
    const firstBall = first != null ? before.find((b) => b.id === first) : null;
    const me = this.current;

    if (first == null) return this._sinucaFoul(rep, 'la blanca no tocó ninguna bola', potted);
    if (cuePotted) return this._sinucaFoul(rep, 'blanca a tronera', potted);
    const isOn = first === onId;
    if (state === 'mustOn' && !isOn) return this._sinucaFoul(rep, 'tras meter una numerada toca la bola de la vez', potted);
    if (potted.some((id) => id !== first)) return this._sinucaFoul(rep, 'entró otra bola además de la jugada', potted);
    const risky = state === 'start' && !isOn;
    const made = potted.includes(first);
    if (risky && !made) return this._sinucaFoul(rep, `castigo, no entró la ${sinucaName(firstBall)}`, potted);

    this.ballInHand = 'none';
    this.players[me].consecutiveFouls = 0;
    if (!made) {
      rep.messages.push(state === 'free' ? 'Tiro libre sin bola: cambio de turno' : 'Sin bola: cambio de turno');
      this._endBreak();
      this.switchTurn();
      this.sinucaState = 'start';
      return rep;
    }
    const val = snookerValue(firstBall);
    this.players[me].score += val;
    this.currentBreak += val;
    rep.pointsScored = val;
    rep.turnContinues = true;
    if (isOn) {
      this.sinucaState = 'free';
      rep.messages.push(`+${val}. Tiro libre: puedes ir a cualquier bola sin castigo`);
    } else {
      this.respotSinuca(first);
      this.sinucaState = risky ? 'mustOn' : 'start';
      rep.messages.push(`+${val}${risky ? '. Ahora a la bola de la vez' : ''}`);
    }
    if (!this.objectBallsOnTable.length) {
      const s0 = this.players[0].score, s1 = this.players[1].score;
      if (s0 === s1) {
        this.respotSinuca(BLACK);
        this.sinucaState = 'start';
        this._endBreak();
        this.switchTurn();
        this._cueToD();
        rep.turnContinues = false;
        rep.messages.push(`Empate: se recoloca la negra. Sale ${this.players[this.current].name} desde la D`);
      } else {
        rep.frameOver = true;
        rep.winner = s0 > s1 ? 0 : 1;
        this._endBreak();
        rep.messages.push(`${this.players[rep.winner].name} gana ${Math.max(s0, s1)}–${Math.min(s0, s1)}`);
      }
    }
    return rep;
  },

  applyPoints8(r, before) {
    const rep = newReport();
    const first = r.firstContactBallID;
    const potted = r.pocketedIDs.filter((id) => id !== 0);
    const cuePotted = r.pocketedIDs.includes(0);
    const ru = this.ruleset;
    const me = this.current, opp = 1 - me;
    let reason = null;
    if (first == null) reason = 'La blanca no tocó ninguna bola';
    else if (cuePotted) reason = 'Blanca a tronera';
    else if (this.isBreakShot && ru.breakFour && !potted.length && r.objectBallsThatHitCushion.size < 4) reason = 'Saque ilegal: menos de 4 bolas a banda';
    else if (!this.isBreakShot && ru.railFoul && !potted.length && !r.railAfterFirstContact) reason = 'Ninguna bola tocó banda tras el contacto';
    if (reason) {
      for (const id of potted) this.respotPoolBall(id);
      this.players[opp].score += POINTS8_FOUL;
      rep.foulPoints = POINTS8_FOUL;
      this._endBreak();
      this._foulPool(rep, `${reason} (+${POINTS8_FOUL} para el rival)`, cuePotted ? 'behindHeadString' : 'anywhere');
      return rep;
    }
    this.ballInHand = 'none';
    this.players[me].consecutiveFouls = 0;
    const pts = potted.reduce((a, b) => a + b, 0);
    this.players[me].score += pts;
    this.currentBreak += pts;
    rep.pointsScored = pts;
    if (pts) {
      rep.turnContinues = true;
      rep.messages.push(`+${pts}`);
    } else {
      this._endBreak();
      this.switchTurn();
    }
    if (!this.objectBallsOnTable.length) {
      const s0 = this.players[0].score, s1 = this.players[1].score;
      rep.frameOver = true;
      // Empate: gana quien metió la última bola.
      rep.winner = s0 === s1 ? me : s0 > s1 ? 0 : 1;
      this._endBreak();
      rep.messages.push(`${this.players[rep.winner].name} gana ${Math.max(s0, s1)}–${Math.min(s0, s1)}${s0 === s1 ? ' (metió la última)' : ''}`);
    }
    return rep;
  },

  /** Puntos que quedan en la mesa (bola 8 a puntos). */
  points8Remaining() { return this.objectBallsOnTable.reduce((a, b) => a + b.id, 0); },
};

// ---------- Sinuquinha (bola 8 de bar brasileña), bolinho y pirámide rusa ----------
// Sinuquinha: mesa pequeña, troneras muy ajustadas, lisas y rayadas como el 8 bolas, pero sin bola
// en mano: tras cualquier falta el rival retira de la mesa su bola más baja (una menos que meter).
// Bolinho: tres bolas; vale tocar cualquiera y gana quien mete la última.
// Pirámide rusa (libre): 15 bolas blancas y una roja; se puede tirar con cualquier bola. Cada bola
// metida vale 1 (también la bola con la que tiras, si entra tras tocar otra); gana quien llega a 8.
// Falta: 1 punto para el rival (retira una bola de la mesa) y las bolas mal metidas vuelven.
export const SINUQUINHA_RULES = {
  callPocket: false, foulBallInHand: 'none', railFoul: false, wrongBallFoul: true,
  breakFour: false, eightOnBreak: 'respot', threeFouls: false,
};
export const PYRAMID_TARGET = 8;

Object.assign(extraMethods, {
  applySinuquinha(r, calledPocket, before) {
    const rep = this.applyEightBall(r, calledPocket, before);
    if (rep.foul && !rep.frameOver) this._sinuquinhaPenalty(rep);
    return rep;
  },

  _sinuquinhaPenalty(rep) {
    {
      // El rival (ya es su turno) retira su bola más baja.
      const opp = this.players[this.current];
      if (opp.group && !this.tableOpen) {
        const mine = this.objectBallsOnTable.filter((b) => b.id !== 8 && (opp.group === 'solids' ? b.id < 8 : b.id > 8)).sort((a, b) => a.id - b.id);
        if (mine.length) {
          const i = this.indexOf(mine[0].id);
          this.balls[i] = { ...this.balls[i], state: 4, pocket: null };
          rep.removedID = mine[0].id;
          rep.messages.push(`${opp.name} retira la ${mine[0].id}: una menos que meter`);
        }
      }
    }
  },

  _cueBackToHead() {
    const i = this.indexOf(0);
    if (i < 0 || isOnTable(this.balls[i])) return;
    const m = this.markings;
    const p = v2(m.headStringX - 0.1, 0);
    this.balls[i] = { ...this.balls[i], state: 0, pocket: null, pos: p };
    if (!this.isFree(p, 0)) this.balls[i] = { ...this.balls[i], pos: this.findFreeSpot(p) };
  },

  applyBolinho(r) {
    const rep = newReport();
    const first = r.firstContactBallID;
    const potted = r.pocketedIDs.filter((id) => id !== 0);
    const cuePotted = r.pocketedIDs.includes(0);
    const me = this.current;
    const reason = first == null ? 'la blanca no tocó ninguna bola' : cuePotted ? 'blanca a tronera' : null;
    this.ballInHand = 'none';
    if (reason) {
      for (const id of potted) this.respotPoolBall(id);
      this._cueBackToHead();
      rep.foul = true; rep.foulReason = reason;
      this.players[me].consecutiveFouls += 1;
      this.switchTurn();
      rep.messages.push(`Falta: ${reason}${potted.length ? ' (las bolas vuelven)' : ''}. Turno de ${this.players[this.current].name}`);
      return rep;
    }
    this.players[me].consecutiveFouls = 0;
    if (potted.length) {
      if (!this.objectBallsOnTable.length) {
        rep.frameOver = true; rep.winner = me;
        rep.messages.push(`${this.players[me].name} mete la última y gana`);
        return rep;
      }
      rep.turnContinues = true;
    } else this.switchTurn();
    return rep;
  },

  /** Pirámide: elige la bola con la que tirar (pasa a ser la bola 0; su aspecto viaja con ella). */
  selectStriker(id) {
    if (this.mode !== 'pyramid' || id === 0) return false;
    const a = this.indexOf(0), b = this.indexOf(id);
    if (a < 0 || b < 0 || !isOnTable(this.balls[b])) return false;
    this.balls[a] = { ...this.balls[a], id };
    this.balls[b] = { ...this.balls[b], id: 0 };
    return true;
  },

  _pyramidPenalty(rep, reason, potted, cuePotted) {
    for (const id of potted) this.respotPoolBall(id);
    const me = this.current, opp = 1 - me;
    rep.foul = true; rep.foulReason = reason; rep.foulPoints = 1;
    this.players[opp].score += 1;
    this.players[me].consecutiveFouls += 1;
    // Bola de castigo: el rival se lleva una bola de la mesa (la más cercana a una tronera).
    const pockets = this.table.pockets;
    const near = (b) => Math.min(...pockets.map((p) => Math.hypot(p.center.x - b.pos.x, p.center.y - b.pos.y)));
    const left = this.objectBallsOnTable.sort((x, y) => near(x) - near(y));
    if (left.length > 1) { const i = this.indexOf(left[0].id); this.balls[i] = { ...this.balls[i], state: 4, pocket: null }; }
    this._endBreak();
    this.switchTurn();
    rep.messages.push(`Falta: ${reason}. +1 para ${this.players[opp].name}`);
    if (cuePotted) this._pyramidInHand(); else this.ballInHand = 'none';
    this._pyramidWin(rep);
    return rep;
  },

  _pyramidInHand() {
    const i = this.indexOf(0);
    const m = this.markings;
    if (i >= 0 && !isOnTable(this.balls[i])) {
      const p = v2(m.headStringX - 0.15, 0);
      this.balls[i] = { ...this.balls[i], state: 0, pocket: null, pos: p };
    }
    this.ballInHand = 'behindHeadString';
    const c = this.balls[this.indexOf(0)];
    if (!this.isValidCuePlacement(c.pos)) this.balls[this.indexOf(0)] = { ...c, pos: this.findFreeSpot(v2(m.headStringX - 0.15, 0)) };
  },

  _pyramidWin(rep) {
    for (let k = 0; k < 2; k++) {
      if (this.players[k].score >= PYRAMID_TARGET) {
        rep.frameOver = true; rep.winner = k;
        rep.messages.push(`${this.players[k].name} llega a ${PYRAMID_TARGET} y gana ${this.players[k].score}–${this.players[1 - k].score}`);
        return;
      }
    }
    if (!this.objectBallsOnTable.length) {
      const s0 = this.players[0].score, s1 = this.players[1].score;
      rep.frameOver = true; rep.winner = s0 >= s1 ? 0 : 1;
    }
  },

  applyPyramid(r) {
    const rep = newReport();
    const first = r.firstContactBallID;
    const potted = r.pocketedIDs.filter((id) => id !== 0);
    const cuePotted = r.pocketedIDs.includes(0);
    const me = this.current;
    let reason = null;
    if (first == null) reason = 'la bola no tocó ninguna otra';
    else if (!potted.length && !cuePotted && !r.railAfterFirstContact) reason = 'ninguna bola llegó a banda';
    if (reason) return this._pyramidPenalty(rep, reason, potted, cuePotted);
    const pts = potted.length + (cuePotted ? 1 : 0);
    this.players[me].consecutiveFouls = 0;
    this.players[me].score += pts;
    this.currentBreak += pts;
    rep.pointsScored = pts;
    if (pts) {
      rep.turnContinues = true;
      rep.messages.push(cuePotted ? `+${pts} (entra también la bola que tiras: sigues con bola en mano)` : `+${pts}`);
      if (cuePotted) this._pyramidInHand(); else this.ballInHand = 'none';
    } else {
      this.ballInHand = 'none';
      this._endBreak();
      this.switchTurn();
    }
    this._pyramidWin(rep);
    if (rep.frameOver) this._endBreak();
    return rep;
  },
});
