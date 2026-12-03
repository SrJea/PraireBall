// 8 bolas / Heyball / 9 bolas (portado de PoolRules.swift).
import { v2, vadd, vscale, v2angle } from './vector.js';
import { isOnTable } from './ball.js';
import { newReport } from './snooker-rules.js';

const groupContains = (g, n) => (g === 'solids' ? n >= 1 && n <= 7 : n >= 9 && n <= 15);

export const poolMethods = {
  applyEightBall(r, calledPocket, before) {
    const rep = newReport();
    const first = r.firstContactBallID;
    const potted = r.pocketedIDs.filter((id) => id !== 0);
    const cuePotted = r.pocketedIDs.includes(0);
    const eightPotted = potted.includes(8);
    const me = this.current;
    const shootingEight = this._isShootingEightBefore(before);
    const ru = this.ruleset;

    let foul = false, reason = null;
    const addFoul = (m) => { if (!foul) reason = m; foul = true; };

    if (this.isBreakShot) {
      const legalBreak = !ru.breakFour || potted.length > 0 || r.objectBallsThatHitCushion.size >= 4;
      if (!legalBreak) addFoul('Saque ilegal: menos de 4 bolas a banda');
      if (cuePotted) addFoul('Blanca a tronera en el saque');
      if (first == null) addFoul('La blanca no tocó ninguna bola');
      if (eightPotted) {
        if (ru.eightOnBreak !== 'respot') {
          // Regla de bar: la 8 en el saque gana (si no hay blanca dentro) o pierde.
          const wins = ru.eightOnBreak === 'win' && !cuePotted;
          rep.frameOver = true;
          rep.winner = wins ? me : 1 - me;
          rep.messages.push(wins ? `${this.players[me].name} mete la 8 en el saque y gana` : `${this.players[me].name} mete la 8 en el saque${cuePotted ? ' con la blanca' : ''}. Gana ${this.players[1 - me].name}`);
          return rep;
        }
        this.respotPoolBall(8);
        rep.messages.push('La 8 entró en el saque: se recoloca');
      }
      if (foul) return this._foulPool(rep, reason, cuePotted ? 'behindHeadString' : 'anywhere');
      this.players[me].consecutiveFouls = 0;
      this.ballInHand = 'none';
      rep.turnContinues = potted.some((n) => n !== 8);
      if (!rep.turnContinues) this.switchTurn();
      rep.messages.push(rep.turnContinues ? 'Buen saque, mesa abierta' : 'Mesa abierta');
      return rep;
    }

    if (first != null && !ru.wrongBallFoul) {
      // Sin falta por bola equivocada: vale cualquier primer contacto.
    } else if (first != null) {
      if (this.tableOpen) {
        if (first === 8) addFoul('Con la mesa abierta no se puede tocar la 8 primero');
      } else if (this.players[me].group) {
        const g = this.players[me].group;
        if (shootingEight) {
          if (first !== 8) addFoul('Debía tocar primero la 8');
        } else if (!groupContains(g, first)) {
          addFoul(`Primera bola de ${g === 'solids' ? 'las rayadas' : 'las lisas'} o la 8`);
        }
      }
    } else {
      addFoul('La blanca no tocó ninguna bola');
    }
    if (cuePotted) addFoul('Blanca a tronera');
    if (ru.railFoul && first != null && potted.length === 0 && !r.railAfterFirstContact) {
      addFoul('Ninguna bola tocó banda tras el contacto');
    }

    if (eightPotted) {
      const pocket = r.pocketOf(8);
      const callOK = this.mode !== 'eightBall' || !ru.callPocket || calledPocket == null || calledPocket === pocket;
      if (shootingEight && !foul && callOK) {
        rep.frameOver = true;
        rep.winner = me;
        rep.messages.push(`${this.players[me].name} mete la 8 y gana`);
      } else {
        rep.frameOver = true;
        rep.winner = 1 - me;
        let why;
        if (!shootingEight) why = 'metió la 8 antes de tiempo';
        else if (!callOK) why = 'metió la 8 en una tronera no cantada';
        else why = 'metió la 8 con falta';
        rep.messages.push(`${this.players[me].name} ${why}. Gana ${this.players[1 - me].name}`);
        rep.foul = foul;
        rep.foulReason = reason;
      }
      return rep;
    }

    if (foul) return this._foulPool(rep, reason, 'anywhere');

    this.players[me].consecutiveFouls = 0;
    this.ballInHand = 'none';

    if (this.tableOpen) {
      const fp = potted.find((n) => n !== 8);
      if (fp != null) {
        const g = groupContains('solids', fp) ? 'solids' : 'stripes';
        this.players[me].group = g;
        this.players[1 - me].group = g === 'solids' ? 'stripes' : 'solids';
        this.tableOpen = false;
        rep.messages.push(`${this.players[me].name} juega con ${g === 'solids' ? 'lisas' : 'rayadas'}`);
      }
    }
    const g = this.players[me].group;
    rep.turnContinues = g ? potted.some((n) => groupContains(g, n)) : false;
    if (!rep.turnContinues) this.switchTurn();
    return rep;
  },

  _isShootingEightBefore(before) {
    const g = this.players[this.current].group;
    if (this.tableOpen || !g) return false;
    return !before.some((b) => b.id !== 0 && isOnTable(b) && groupContains(g, b.id));
  },

  _foulPool(rep, reason, zone) {
    const bih = this.ruleset.foulBallInHand;
    if (bih === 'kitchen') zone = 'behindHeadString';
    else if (bih === 'none') zone = 'none';
    rep.foul = true;
    rep.foulReason = reason;
    this.players[this.current].consecutiveFouls += 1;
    const opp = this.players[1 - this.current].name;
    rep.messages.push(zone === 'none' ? `Falta: ${reason}. Turno de ${opp}`
      : `Falta: ${reason}. Bola en mano para ${opp}${zone === 'behindHeadString' ? ' detrás de la línea' : ''}`);
    this.switchTurn();
    this.ballInHand = zone;
    const i = this.indexOf(0);
    if (i >= 0 && !isOnTable(this.balls[i])) {
      const m = this.markings;
      let pos = zone === 'anywhere' ? v2(m.headStringX, 0) : v2(m.headStringX - 0.1, 0);
      this.balls[i] = { ...this.balls[i], state: 0, pocket: null, pos };
      if (!this.isValidCuePlacement(pos)) this.balls[i] = { ...this.balls[i], pos: this.findFreeSpot(pos) };
    }
    return rep;
  },

  findFreeSpot(p) {
    if (this.isValidCuePlacement(p)) return p;
    for (let ring = 1; ring <= 60; ring++) {
      const rad = ring * this.R;
      for (let k = 0; k < 24; k++) {
        const q = vadd(p, vscale(v2angle(k * Math.PI / 12), rad));
        if (this.isValidCuePlacement(q)) return q;
      }
    }
    return p;
  },

  applyNineBall(r, before) {
    const rep = newReport();
    const ru = this.ruleset;
    const first = r.firstContactBallID;
    const potted = r.pocketedIDs.filter((id) => id !== 0);
    const cuePotted = r.pocketedIDs.includes(0);
    const ids = before.filter((b) => b.id !== 0 && isOnTable(b)).map((b) => b.id);
    const lowest = ids.length ? Math.min(...ids) : 9;
    const me = this.current;

    let foul = false, reason = null;
    const addFoul = (m) => { if (!foul) reason = m; foul = true; };

    if (first == null) addFoul('La blanca no tocó ninguna bola');
    else if (first !== lowest && ru.wrongBallFoul) addFoul(`Debía tocar primero la ${lowest}`);
    if (cuePotted) addFoul('Blanca a tronera');
    if (this.isBreakShot) {
      if (ru.breakFour && potted.length === 0 && r.objectBallsThatHitCushion.size < 4) addFoul('Saque ilegal: menos de 4 bolas a banda');
    } else if (ru.railFoul && first != null && potted.length === 0 && !r.railAfterFirstContact) {
      addFoul('Ninguna bola tocó banda tras el contacto');
    }

    if (potted.includes(9)) {
      if (!foul) {
        rep.frameOver = true;
        rep.winner = me;
        rep.messages.push(`${this.players[me].name} mete la 9 y gana`);
        return rep;
      }
      this.respotPoolBall(9);
      rep.messages.push('La 9 entró con falta: se recoloca');
    }

    if (foul) {
      if (ru.threeFouls && this.players[me].consecutiveFouls + 1 >= 3) {
        rep.foul = true;
        rep.foulReason = reason;
        rep.frameOver = true;
        rep.winner = 1 - me;
        rep.messages.push(`Tres faltas seguidas: gana ${this.players[1 - me].name}`);
        return rep;
      }
      if (ru.threeFouls && this.players[me].consecutiveFouls + 1 === 2) {
        rep.messages.push(`Aviso: ${this.players[me].name} lleva dos faltas seguidas`);
      }
      return this._foulPool(rep, reason, 'anywhere');
    }

    this.players[me].consecutiveFouls = 0;
    this.ballInHand = 'none';
    rep.turnContinues = potted.length > 0;
    if (!rep.turnContinues) this.switchTurn();
    return rep;
  },
};
