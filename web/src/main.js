// Controlador del juego: estados, entrada, reproducción de tiros, CPU y bucle de dibujo.
import { v2, vsub, vadd, vscale, vangle, vdist, vnorm, clamp, v2angle } from './vector.js';
import { GameState, makePlayer, MODES, modePhysics, isWPBSA } from './game-state.js';
import { Simulator, SimulationResult } from './engine.js';
import { defaultOptions } from './physics-params.js';
import * as AimGuide from './aim-guide.js';
import * as Career from './career-ui.js';
import { isOnTable } from './ball.js';
import { POCKET_NAMES } from './table.js';
import { Renderer, clipPolyline } from './renderer.js';
import { snookerValue } from './ball.js';
import { loadData, resolveSkin } from './data.js';
import { resolveProfile } from './ai.js';
import * as UI from './ui.js';
import * as Sound from './audio.js';
import * as Net from './net.js';
import * as Online from './online-ui.js';
import * as Music from './music.js';
import * as Crates from './crates-ui.js';

const $ = (id) => document.getElementById(id);
const canvas = $('table');
const renderer = new Renderer(canvas);

const app = {
  settings: UI.loadSettings(),
  gs: null, phase: 'menu', cpu: null,
  aim: { angle: 0, power: 0, side: 0, vertical: 0, elevation: 0 },
  calledPocket: null,
  playback: null, cpuAnim: null, reqId: 0, lastPlayer: -1,
  placing: false, dragCue: null, dragAim: false,
  guide: null, guideKey: '', lastGuideCalc: 0,
  time: 0,
  fx: [], clock: null, potStreak: 0,
};
window.__cuestar = app; window.__renderer = renderer; // depuración y pruebas

const HUD_H = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 46;
// En online manda el ajuste de squirt del anfitrión: los dos simulan exactamente lo mismo.
const options = () => ({ ...defaultOptions(), squirtThrottle: (app.net ? app.net.squirt : app.settings.squirt) ? 1 : 0 });
const simFor = (gs) => new Simulator(gs.table, gs.physics, gs.cueSpecs, options());

// ---------- Worker de IA ----------
let worker = null, workerBroken = false;
function getWorker() {
  if (worker || workerBroken) return worker;
  try {
    worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
    worker.onerror = () => { workerBroken = true; worker = null; };
  } catch { workerBroken = true; worker = null; }
  return worker;
}
function requestPlan(gs, profile) {
  const id = ++app.reqId;
  return new Promise((resolve, reject) => {
    const w = getWorker();
    const fallback = async () => {
      const { chooseShot } = await import('./ai.js');
      setTimeout(() => { try { resolve({ id, plan: chooseShot(gs.clone(), profile, { options: options(), timeBudgetMs: 2500 }) }); } catch (e) { reject(e); } }, 30);
    };
    if (!w) { fallback(); return; }
    const onMsg = (e) => {
      if (e.data.id !== id) return;
      w.removeEventListener('message', onMsg);
      if (e.data.error) { console.warn(e.data.error); fallback(); } else resolve({ id, plan: e.data.plan });
    };
    w.addEventListener('message', onMsg);
    w.postMessage({ id, state: JSON.parse(JSON.stringify(gs)), profile, options: options() });
  });
}

// ---------- Inicio / fin ----------
function applySkin() {
  const { skin, img } = resolveSkin(app.settings.skin);
  renderer.configure({ skin, skinImg: img, ballSkin: app.settings.ballSkin, cueSkin: app.settings.cueSkin });
}
function layoutConfig() {
  const sideM = clamp(Math.round(window.innerWidth * 0.075), 58, 84);
  return { hudH: HUD_H(), sideM };
}

function startGame(cfg) {
  Sound.unlockAudio();
  Music.setLobby(false);
  app.reqId++; app.playback = null; app.cpuAnim = null; app.fx = []; app.clock = null; app.potStreak = 0; app.phaseKey = '';
  UI.thinking(false); UI.closeDialog();
  const players = [makePlayer(cfg.names[0]), makePlayer(cfg.names[1], !!cfg.cpu)];
  app.net = cfg.online ? { me: cfg.online.me, squirt: cfg.online.squirt, seq: 0, pendingSync: null, queue: [], aimKey: '', aimSent: 0 } : null;
  app.career = cfg.career || null;
  app.mods = cfg.career ? cfg.career.mods : null;
  if (app.career) { players[0].framesWon = app.career.live.me; players[1].framesWon = app.career.live.them; }
  app.gs = cfg.online && cfg.online.state ? GameState.restore(cfg.online.state) : new GameState(cfg.mode, players, undefined, cfg.rules);
  app.cpu = cfg.cpu ? resolveProfile(cfg.cpu) : null;
  app.lastPlayer = -1;
  for (const id of ['menu', 'quick', 'arcade', 'career', 'online']) $(id).hidden = true;
  $('toasts').textContent = '';
  renderer.configure({ mode: cfg.mode, ...layoutConfig() });
  applySkin();
  app.aim = { angle: 0, power: 0, side: 0, vertical: 0, elevation: 0 };
  beginTurn();
}

function toMenu(netMsg) {
  app.clock = null; app.fx = [];
  Music.setLobby(true);
  app.reqId++; app.phase = 'menu'; app.playback = null; app.cpuAnim = null;
  UI.thinking(false); UI.hint(''); UI.ffHint(false); UI.closeDialog();
  setControls(false);
  $('hud').hidden = true;
  if (app.career) { app.career = null; app.mods = null; Career.backToCareer(); return; }
  if (app.net) {
    clearTimeout(app.net.syncTimer);
    netSend({ t: 'bye' });
    app.net = null;
    Net.close();
    Online.backToOnline(typeof netMsg === 'string' ? netMsg : '');
    return;
  }
  $('menu').hidden = false; Career.refreshHome(); Crates.refreshBadge();
}

function setControls(on) {
  for (const id of ['power', 'wheel', 'spin-btn']) $(id).hidden = !on;
  if (!on) $('spin-modal').hidden = true;
}

function defaultAim() {
  const gs = app.gs;
  const cue = gs.cueBall.pos;
  const ts = gs.legalTargets.map((id) => gs.ball(id)).filter((b) => b && isOnTable(b))
    .sort((a, b) => vdist(a.pos, cue) - vdist(b.pos, cue));
  const t = ts[0];
  return t ? vangle(vsub(t.pos, cue)) : 0;
}

function beginTurn() {
  const gs = app.gs;
  app.turnSerial = (app.turnSerial || 0) + 1;
  UI.updateHUD(gs);
  if (gs.frameOver) return showGameOver();
  const cur = gs.players[gs.current];
  if (app.net && gs.current !== app.net.me) {
    // Turno del rival online: miramos su taco y esperamos su tiro.
    app.clock = null; app.phase = 'remote'; setControls(false);
    if (app.lastPlayer !== gs.current) {
      app.aim.side = 0; app.aim.vertical = 0; app.aim.elevation = 0;
      if (app.lastPlayer !== -1) UI.toast(`Turno de ${cur.name}`);
      app.lastPlayer = gs.current;
    }
    announceSnookerPhase(gs);
    app.aim.power = 0; app.calledPocket = null;
    app.aim.angle = defaultAim();
    UI.hint(gs.pendingDecision.kind === 'snookerFoul' ? `${cur.name} decide cómo seguir tras la falta…` : `Turno de ${cur.name}`);
    return undefined;
  }
  if (gs.pendingDecision.kind === 'snookerFoul') {
    const fb = gs.pendingDecision.freeBallAvailable;
    if (cur.isCPU) {
      gs.resolveSnookerFoulDecision(true, fb);
      UI.toast(`${cur.name} juega${fb ? ' con bola libre' : ''}`);
      return beginTurn();
    }
    app.phase = 'decision'; setControls(false); UI.hint('');
    const decide = (playOn, free) => { netSend({ t: 'decision', p: playOn, f: free }); gs.resolveSnookerFoulDecision(playOn, free); beginTurn(); };
    const buttons = [
      { label: 'Jugar', primary: true, onClick: () => decide(true, false) },
    ];
    if (fb) buttons.push({ label: 'Bola libre', primary: true, onClick: () => decide(true, true) });
    buttons.push({ label: 'Que repita', onClick: () => decide(false, false) });
    UI.dialog('Falta del rival', `${cur.name}, ¿cómo continúas?${fb ? '\nLa blanca está snookerada: puedes pedir bola libre.' : ''}`, buttons);
    return undefined;
  }
  if (app.lastPlayer !== gs.current) {
    app.aim.side = 0; app.aim.vertical = 0; app.aim.elevation = 0;
    if (app.lastPlayer !== -1) UI.toast(`Turno de ${cur.name}`);
    app.lastPlayer = gs.current;
  }
  announceSnookerPhase(gs);
  app.aim.power = 0;
  app.calledPocket = null;
  app.guideKey = '';
  if (cur.isCPU) {
    app.clock = null;
    app.phase = 'cpu'; setControls(false); startCPU();
  } else {
    const lim = app.settings.timer | 0 ? Math.max(8, (app.settings.timer | 0) + (app.mods ? app.mods.clockBonus : 0)) : 0;
    app.clock = lim > 0 ? { limit: lim + (gs.ballInHand !== 'none' ? 10 : 0), used: 0, lastSec: null } : null;
    app.phase = 'aim'; setControls(true);
    app.aim.angle = defaultAim();
    updatePowerUI(); updateWheelUI(); spinUI.redrawMini();
    UI.hint(turnHint());
  }
  return undefined;
}

function turnHint() {
  const gs = app.gs;
  if (gs.requiresCalledPocket) return app.calledPocket == null ? 'Toca la tronera donde cantas la 8 (no se puede cambiar)' : 'Tronera cantada: ' + POCKET_NAMES[app.calledPocket];
  switch (gs.ballInHand) {
    case 'anywhere': return 'Bola en mano: arrastra la blanca a cualquier punto';
    case 'behindHeadString': return 'Bola en mano: colócala detrás de la línea de cabecera';
    case 'inD': return 'Coloca la blanca dentro de la D';
    default: {
      if (gs.freeBall) return 'Bola libre: puedes tocar cualquier bola';
      if (gs.mode === 'sinuca') {
        const on = gs.ball(gs.sinucaOnBall());
        const n = on ? (on.id > 100 ? 'roja' : COLOUR_NAMES[on.id].toLowerCase()) : '';
        if (gs.sinucaState === 'mustOn') return `Ahora toca la bola de la vez: la ${n}`;
        if (gs.sinucaState === 'free') return 'Tiro libre: cualquier bola sin castigo';
        return `Bola de la vez: la ${n}. Otra bola: castigo de 7 si no entra`;
      }
      if (gs.mode === 'points8') return 'Cada bola suma su número';
      if (gs.mode === 'pyramid') return 'Doble toque en una bola para tirar con ella';
      if (gs.mode === 'bolinho') return 'Vale cualquier bola: gana quien mete la última';
      if (!gs.isSnooker) return '';
      const ph = gs.snookerPhase;
      if (ph.kind === 'colour') return 'Toca un color (el que elijas)';
      if (ph.kind === 'clearance') return `Toca la ${COLOUR_NAMES[ph.colour]} (${ph.colour})`;
      return '';
    }
  }
}

function showGameOver() {
  const gs = app.gs;
  app.phase = 'over'; setControls(false); UI.hint('');
  if (app.career) return careerGameOver(gs);
  if (app.net) return onlineGameOver(gs);
  const w = gs.players[gs.winner ?? 0];
  if (app.cpu && (gs.winner ?? 0) === 0) Crates.quickWin();
  const l = gs.lastReport;
  const text = (l && l.messages.length ? l.messages[l.messages.length - 1] + '\n' : '')
    + (gs.isScored ? `Marcador: ${gs.players[0].score} - ${gs.players[1].score}\n` : '')
    + `Partidas ganadas: ${gs.players[0].name} ${gs.players[0].framesWon} - ${gs.players[1].framesWon} ${gs.players[1].name}`;
  UI.dialog(`${w.name} gana`, text, [
    { label: 'Otra partida', primary: true, onClick: () => { gs.nextFrame(); app.lastPlayer = -1; beginTurn(); } },
    { label: 'Menú', onClick: toMenu },
  ]);
}

function onlineGameOver(gs) {
  const w = gs.players[gs.winner ?? 0];
  if ((gs.winner ?? 0) === app.net.me) Crates.quickWin({ online: true });
  const l = gs.lastReport;
  const text = (l && l.messages.length ? l.messages[l.messages.length - 1] + '\n' : '')
    + (gs.isScored ? `Marcador: ${gs.players[0].score} - ${gs.players[1].score}\n` : '')
    + `Partidas: ${gs.players[0].name} ${gs.players[0].framesWon} - ${gs.players[1].framesWon} ${gs.players[1].name}`;
  if (app.net.me === 0) {
    UI.dialog(`${w.name} gana`, text, [
      { label: 'Otra partida', primary: true, onClick: () => { gs.nextFrame(); app.lastPlayer = -1; netSend({ t: 'state', state: gs }); beginTurn(); } },
      { label: 'Salir', onClick: toMenu },
    ]);
  } else {
    UI.dialog(`${w.name} gana`, text + `\nEsperando a que ${gs.players[0].name} empiece otra partida…`, [{ label: 'Salir', onClick: toMenu }]);
  }
}

function careerGameOver(gs) {
  const iWon = (gs.winner ?? 0) === 0;
  const r = Career.careerFrame(iWon, gs.players[0].highestBreak || 0);
  const l = gs.lastReport;
  const last = l && l.messages.length ? l.messages[l.messages.length - 1] + '\n' : '';
  if (iWon) Sound.soundApplause?.();
  if (!r.done) {
    UI.dialog(iWon ? 'Partida para ti' : `Partida para ${gs.players[1].name}`, `${last}Marcador: ${r.me} - ${r.them} (al mejor de ${app.career.live.race * 2 - 1})`, [
      { label: 'Siguiente partida', primary: true, onClick: () => { gs.nextFrame(); app.lastPlayer = -1; beginTurn(); } },
      { label: 'Pausa (al panel)', onClick: toMenu },
    ]);
    return;
  }
  const res = Career.careerMatchEnd();
  UI.dialog(res.won ? '¡Partido ganado!' : 'Partido perdido', `${last}Resultado final: ${res.me} - ${res.them}`, [
    { label: 'Continuar', primary: true, onClick: toMenu },
  ]);
}

// ---------- Efectos y ambiente ----------
function addFx(e) { app.fx.push({ age: 0, ...e }); }
function burst(pos, color, n = 14, dur = 0.6) {
  const parts = [];
  for (let i = 0; i < n; i++) parts.push({ ang: Math.random() * Math.PI * 2, v: 0.4 + Math.random(), r: 1 + Math.random() * 2.2, a: 0.5 + Math.random() * 0.5 });
  addFx({ kind: 'burst', pos, color, parts, dur });
}
function floatText(pos, text, color, size, dur = 1.3) { addFx({ kind: 'text', pos, text, color, size, dur }); }
const BALL_FX_COLOR = { 1: '#ff5252', 2: '#ffe14d', 3: '#3ccf6e', 4: '#c98b4c', 5: '#5b8cff', 6: '#ff9ec4', 7: '#cfcfcf' };
function stepFx(dt) {
  for (const e of app.fx) e.age += dt;
  app.fx = app.fx.filter((e) => e.age < e.dur);
}
function dialogOpen() {
  return !!document.querySelector('.screen.modal:not([hidden]), #dialog:not([hidden])');
}
function stepClock(dt) {
  const c = app.clock;
  if (!c || app.phase !== 'aim' || dialogOpen()) return;
  if (app.dragCue) return; // colocar la blanca no consume tiempo extra de forma injusta
  c.used += dt;
  const left = c.limit - c.used;
  const sec = Math.ceil(left);
  if (left <= 5 && sec !== c.lastSec && sec > 0) Sound.soundTick(sec <= 1);
  c.lastSec = sec;
  if (left <= 0) timeOut();
}
function timeOut() {
  const gs = app.gs;
  app.clock = null;
  netSend({ t: 'timeout' });
  app.aim.power = 0; updatePowerUI();
  Sound.soundBuzzer();
  const rep = gs.applyTimeFoul();
  for (const m of rep.messages) UI.toast(m, true);
  app.potStreak = 0;
  beginTurn();
}
function clockScene() {
  const c = app.clock;
  if (!c || app.phase !== 'aim') return null;
  const left = Math.max(0, c.limit - c.used);
  return { frac: left / c.limit, secs: Math.ceil(left) };
}
const PRAISE = ['¡Bien metida!', '¡Limpia!', '¡Qué precisión!', '¡Al fondo!', '¡Perfecta!'];
function commentary(gs, report, res, shooter, prevBreak) {
  const pots = res.pocketedIDs.filter((i) => i !== 0);
  const me = gs.players[shooter];
  if (report.foul) { app.potStreak = 0; return; }
  if (pots.length >= 2) UI.toast(pots.length === 2 ? '¡Doblete!' : `¡${pots.length} bolas de una!`);
  if (pots.length && res.paths) {
    // tiro largo: la bola metida recorrió más de media mesa
    const id = pots[0], idx = res.finalBalls.findIndex((b) => b.id === id);
    const path = idx >= 0 ? res.paths[idx] : null;
    if (path && path.length > 1) {
      let L = 0; for (let i = 1; i < path.length; i++) L += vdist(path[i - 1], path[i]);
      if (L > gs.table.spec.length * 0.6) UI.toast('¡Tiro largo!');
    }
  }
  if (pots.length) {
    app.potStreak += pots.length;
    if (app.potStreak >= 3 && Math.random() < 0.35) UI.toast(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
  } else app.potStreak = 0;
  if (gs.isSnooker) {
    const br = gs.currentBreak, cross = (n) => prevBreak < n && br >= n;
    if (cross(100)) { UI.toast(`¡Tacada centenaria de ${me.name}!`); Sound.soundApplause(1); }
    else if (cross(50)) { UI.toast(`¡Tacada de ${br}!`); Sound.soundApplause(0.6); }
    else if (cross(30)) Sound.soundApplause(0.3);
    if (!pots.length && report.turnContinues === false && gs.current !== shooter && isWPBSA(gs.mode) && gs.isSnookered()) {
      UI.toast('¡Snooker!'); Sound.soundApplause(0.4);
    }
  }
}


// ---------- Snooker: qué bola toca ----------
const COLOUR_NAMES = { 2: 'Amarilla', 3: 'Verde', 4: 'Marrón', 5: 'Azul', 6: 'Rosa', 7: 'Negra' };
function announceSnookerPhase(gs) {
  if (!isWPBSA(gs.mode)) { app.phaseKey = ''; return; }
  const ph = gs.snookerPhase;
  const key = ph.kind === 'clearance' ? 'c' + ph.colour : ph.kind;
  if (key === app.phaseKey) return;
  const prev = app.phaseKey;
  app.phaseKey = key;
  if (ph.kind === 'clearance') {
    const n = COLOUR_NAMES[ph.colour];
    if (!prev.startsWith('c')) UI.toast(`Fase de colores: en orden de amarilla a negra. Ahora la ${n} (${ph.colour})`);
    else UI.toast(`Ahora la ${n} (${ph.colour})`);
  }
}
/** Bolas en juego resaltadas en snooker (fase de colores, color tras roja o bola libre). */
function highlightedTargets(gs) {
  if (!gs.isSnooker || app.phase !== 'aim') return null;
  if (gs.mode === 'sinuca') return new Set([gs.sinucaOnBall()]);
  const ph = gs.snookerPhase;
  if (ph.kind === 'red' && !gs.freeBall) return null;
  return new Set(gs.legalTargets);
}


// ---------- Simulación de la guía en segundo plano ----------
let guideWorker = null, guideWorkerBroken = false, guideBusy = false, guidePending = null, guideReq = 0;
function getGuideWorker() {
  if (guideWorker || guideWorkerBroken) return guideWorker;
  try {
    guideWorker = new Worker(new URL('./guide-worker.js', import.meta.url), { type: 'module' });
    guideWorker.onerror = () => { guideWorkerBroken = true; guideWorker = null; guideBusy = false; };
    guideWorker.onmessage = (e) => {
      guideBusy = false;
      const d = e.data;
      if (!d.error && d.id === guideReq) {
        app.phys = { key: app.physReqKey, turn: app.physReqTurn, cue: d.cue, object: d.object, objectID: d.objectID };
        app.guideKey = ''; // redibujar con el resultado nuevo
      }
      if (guidePending) { const job = guidePending; guidePending = null; postGuideJob(job); }
    };
  } catch { guideWorkerBroken = true; guideWorker = null; }
  return guideWorker;
}
function postGuideJob(job) {
  const w = getGuideWorker();
  if (!w) return;
  guideBusy = true;
  guideReq++;
  app.physReqKey = job.key; app.physReqTurn = job.turn;
  w.postMessage({ id: guideReq, state: JSON.parse(JSON.stringify(app.gs)), shot: job.shot, options: options() });
}
/**
 * Trayectorias simuladas para la guía. Devuelve el último resultado disponible del mismo turno
 * (puede ir uno o dos fotogramas por detrás) y pide el nuevo sin bloquear el dibujo.
 */
function physFor(shot) {
  const gs = app.gs, c = gs.cueBall.pos;
  const key = [shot.angle.toFixed(5), shot.power.toFixed(3), shot.side.toFixed(3), shot.vertical.toFixed(3), shot.elevation, c.x.toFixed(4), c.y.toFixed(4), app.settings.squirt].join('|');
  if (app.phys && app.phys.key === key && app.phys.turn === app.turnSerial) return app.phys;
  if (!getGuideWorker()) {
    const p = AimGuide.physical(gs, shot, options(), 4);
    app.phys = { key, turn: app.turnSerial, cue: p.cue, object: p.object, objectID: p.objectID };
    return app.phys;
  }
  const job = { key, turn: app.turnSerial, shot };
  if (guideBusy) guidePending = job; else if (app.physReqKey !== key || app.physReqTurn !== app.turnSerial) postGuideJob(job);
  return app.phys && app.phys.turn === app.turnSerial ? app.phys : null;
}

// ---------- CPU ----------
function startCPU() {
  const gs = app.gs, prof = app.cpu || resolveProfile('media');
  UI.thinking(true); UI.hint('');
  const t0 = performance.now();
  const myReq = app.reqId + 1;
  requestPlan(gs, prof).then(({ id, plan }) => {
    if (id !== app.reqId || app.phase !== 'cpu') return;
    const wait = Math.max(0, 900 / prof.speed - (performance.now() - t0));
    setTimeout(() => {
      if (id !== app.reqId || app.phase !== 'cpu') return;
      UI.thinking(false);
      beginCPUAnim(plan, prof);
    }, wait);
  }).catch((e) => { console.error(e); UI.thinking(false); });
  void myReq;
}

function beginCPUAnim(plan, prof) {
  const gs = app.gs;
  if (plan.striker) { gs.selectStriker(plan.striker); app.guideKey = ''; }
  if (plan.cuePos) {
    const i = gs.cueIndex;
    gs.balls[i] = { ...gs.balls[i], pos: plan.cuePos };
  }
  let to = plan.shot.angle;
  let from = defaultAim();
  while (to - from > Math.PI) to -= 2 * Math.PI;
  while (to - from < -Math.PI) to += 2 * Math.PI;
  app.aim.side = plan.shot.side; app.aim.vertical = plan.shot.vertical; app.aim.elevation = plan.shot.elevation;
  app.aim.angle = from; app.aim.power = 0;
  const k = 1 / prof.speed;
  app.cpuAnim = { t0: app.time, from, to, aimDur: 0.8 * k, pullDur: 0.6 * k, plan, stage: 'aim' };
  app.phase = 'cpuAim';
}

function updateCPUAnim() {
  const a = app.cpuAnim;
  if (!a) return;
  const t = app.time - a.t0;
  if (a.stage === 'aim') {
    const u = clamp(t / a.aimDur, 0, 1);
    const e = u * u * (3 - 2 * u);
    app.aim.angle = a.from + (a.to - a.from) * e;
    if (u >= 1) { a.stage = 'pull'; a.t0 = app.time; }
  } else if (a.stage === 'pull') {
    const u = clamp(t / a.pullDur, 0, 1);
    app.aim.power = a.plan.shot.power * u;
    if (u >= 1) {
      a.stage = 'hold'; a.t0 = app.time;
    }
  } else if (a.stage === 'hold' && t > 0.15) {
    app.cpuAnim = null;
    shoot({ ...a.plan.shot }, a.plan.calledPocket);
  }
}

// ---------- Tiro ----------
// La simulación del tiro va en un Web Worker: mientras el taco avanza se calcula sin congelar la pantalla.
let shotWorker = null, shotWorkerBroken = false, shotReq = 0;
function getShotWorker() {
  if (shotWorker || shotWorkerBroken) return shotWorker;
  try {
    shotWorker = new Worker(new URL('./shot-worker.js', import.meta.url), { type: 'module' });
    shotWorker.onerror = () => { shotWorkerBroken = true; shotWorker = null; };
  } catch { shotWorkerBroken = true; shotWorker = null; }
  return shotWorker;
}
function simulateShot(gs, shot) {
  const w = getShotWorker();
  if (!w) return Promise.resolve(simFor(gs).simulate(gs.balls, shot, gs.cueIndex, { recordFrames: true }));
  const id = ++shotReq;
  return new Promise((resolve) => {
    const onMsg = (e) => {
      if (e.data.id !== id) return;
      w.removeEventListener('message', onMsg);
      const d = e.data;
      if (d.error) { console.warn(d.error); resolve(simFor(gs).simulate(gs.balls, shot, gs.cueIndex, { recordFrames: true })); return; }
      resolve(new SimulationResult(d.events, d.frames, d.finalBalls, d.paths, d.duration));
    };
    w.addEventListener('message', onMsg);
    w.postMessage({ id, state: JSON.parse(JSON.stringify(gs)), shot, options: options() });
  });
}

function shoot(shot, calledPocket, local = true) {
  const gs = app.gs;
  const pb = {
    res: null, shot, calledPocket, local, balls: gs.balls, stroke: { t0: app.time, pull: app.aim.power }, simT: 0, speed: 1,
    started: false, ev: 0, fi: 0, lastTime: app.time,
  };
  app.playback = pb;
  const req = app.reqId;
  simulateShot(gs, shot).then((res) => { if (app.playback === pb && app.reqId === req) pb.res = res; });
  app.phase = 'playing'; app.clock = null; $('spin-modal').hidden = true;
  setControls(false); UI.hint(''); UI.ffHint(true);
}

function tryShoot() {
  const gs = app.gs;
  const a = app.aim;
  if (gs.ballInHand !== 'none' && !gs.isValidCuePlacement(gs.cueBall.pos)) {
    UI.toast('Posición de la blanca no válida', true); a.power = 0; updatePowerUI(); return;
  }
  if (gs.requiresCalledPocket && app.calledPocket == null) {
    UI.toast('Toca una tronera para cantar la 8', true); a.power = 0; updatePowerUI(); return;
  }
  const shot = { angle: a.angle, power: a.power, side: a.side, vertical: a.vertical, elevation: a.elevation };
  if (app.mods) {
    const m = app.mods;
    shot.power *= m.powerMax;
    const r = Math.hypot(shot.side, shot.vertical);
    if (r > m.spinMax) { shot.side *= m.spinMax / r; shot.vertical *= m.spinMax / r; }
    // temblor gaussiano, mayor con potencia alta
    const g = Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
    shot.angle += g * m.aimSigma * (0.6 + 0.8 * a.power);
  }
  if (app.net) netSend({ t: 'shot', seq: ++app.net.seq, shot, called: app.calledPocket, cue: gs.cueBall.pos, pull: a.power });
  shoot(shot, app.calledPocket);
}

function stepPlayback(dtReal) {
  const pb = app.playback;
  if (!pb) return;
  if (!pb.started) {
    const u = (app.time - pb.stroke.t0) / 0.09;
    if (u < 1) { app.aim.power = pb.stroke.pull * (1 - u * u); return; }
    app.aim.power = 0;
    if (!pb.res) return; // el taco ya llegó: esperar al resultado (normalmente ya está)
    pb.started = true;
    Sound.soundCue(pb.shot.power);
    if (pb.shot.power > 0.6) burst(app.gs.cueBall.pos, 'rgba(120,170,255,0.8)', 10, 0.45);
  }
  pb.simT += dtReal * pb.speed;
  const evs = pb.res.events;
  // Varios choques en el mismo fotograma (saque): limitar sonidos y efectos para no saturar.
  let ballSounds = 0, cushionSounds = 0, rings = 0, extraHits = 0, extraSpeed = 0;
  while (pb.ev < evs.length && evs[pb.ev].time <= pb.simT) {
    const e = evs[pb.ev++];
    if (e.type === 'ballBall') {
      if (ballSounds < 3) { Sound.soundBall(e.speed); ballSounds++; } else { extraHits++; extraSpeed = Math.max(extraSpeed, e.speed); }
      if (e.speed > 2.2 && rings++ < 3) {
        const bi = pb.balls.findIndex((b) => b.id === e.b);
        const f = pb.res.frames[pb.fi];
        if (bi >= 0 && f) addFx({ kind: 'ring', pos: f.positions[bi], color: 'rgba(255,255,255,0.9)', dur: 0.35 });
      }
    } else if (e.type === 'cushion') { if (cushionSounds++ < 2) Sound.soundCushion(e.speed); }
    else {
      Sound.soundPocket();
      const pk = app.gs.table.pockets.find((p) => p.id === e.pocket);
      const bi = pb.balls.findIndex((b) => b.id === e.ball);
      if (pk && bi >= 0) {
        const b = pb.balls[bi];
        const f = pb.res.frames[pb.fi];
        addFx({ kind: 'sink', pos: pk.center, ballKind: b.kind, q: f ? f.orientations[bi] : b.orientation, dur: 0.3 });
        if (e.ball !== 0) {
          pb.pots = (pb.pots || 0) + 1;
          Sound.soundChime(pb.pots + app.potStreak);
          const col = app.gs.isSnooker ? (BALL_FX_COLOR[snookerValue(b) || 1]) : '#ffd75e';
          burst(pk.center, col, 18, 0.7);
          if (app.gs.isScored) {
            const v = app.gs.isSnooker ? snookerValue(b) : app.gs.mode === 'pyramid' ? 1 : b.id;
            if (v) floatText(pk.center, '+' + v, col, 26);
          }
        } else {
          burst(pk.center, 'rgba(255,255,255,0.8)', 10, 0.5);
        }
      }
    }
  }
  if (extraHits) Sound.soundCluster(extraSpeed, extraHits);
  if (pb.simT >= pb.res.duration + 0.15) finishPlayback();
}

function finishPlayback() {
  const pb = app.playback;
  app.playback = null;
  UI.ffHint(false);
  const gs = app.gs;
  const shooter = gs.current, prevBreak = gs.currentBreak || 0;
  const report = gs.apply(pb.res, pb.calledPocket);
  for (const m of report.messages) UI.toast(m, report.foul);
  commentary(gs, report, pb.res, shooter, prevBreak);
  if (gs.frameOver) Sound.soundApplause(0.9);
  if (report.foul && !report.messages.length) UI.toast('Falta', true);
  app.aim.power = 0;
  if (app.net) {
    // Quien tira manda el estado final; el otro lo adopta (corrige cualquier diferencia mínima de cálculo).
    if (pb.local) netSend({ t: 'sync', seq: app.net.seq, state: gs });
    else if (app.net.pendingSync) { adoptSync(); }
    else {
      app.phase = 'waitSync';
      app.net.syncTimer = setTimeout(() => { if (app.phase === 'waitSync') { beginTurn(); flushNet(); } }, 4000);
      return;
    }
  }
  beginTurn();
  flushNet();
}

// ---------- Online ----------
function netSend(msg) { if (app.net) Net.send(msg); }
function adoptSync() {
  const n = app.net;
  if (!n || !n.pendingSync) return;
  clearTimeout(n.syncTimer);
  app.gs = GameState.restore(n.pendingSync.state);
  n.pendingSync = null;
}
function onNetMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  // Antes de la partida
  if (msg.t === 'hello' && app.pendingHost) {
    const h = app.pendingHost;
    app.pendingHost = null;
    const names = [h.name, String(msg.name || 'Rival').slice(0, 14)];
    startGame({ mode: h.mode, names, rules: h.rules, online: { me: 0, squirt: app.settings.squirt } });
    Net.send({ t: 'start', mode: h.mode, names, squirt: app.settings.squirt, state: app.gs });
    return;
  }
  if (msg.t === 'start' && app.awaitingStart) {
    app.awaitingStart = false;
    startGame({ mode: msg.mode, names: msg.names, online: { me: 1, squirt: !!msg.squirt, state: msg.state } });
    return;
  }
  const n = app.net, gs = app.gs;
  if (!n || !gs) return;
  // Mientras se anima un tiro, lo siguiente del rival espera su turno.
  if ((app.phase === 'playing' || app.phase === 'waitSync') && ['shot', 'decision', 'timeout', 'state'].includes(msg.t)) {
    n.queue.push(msg);
    return;
  }
  switch (msg.t) {
    case 'aim':
      if (app.phase !== 'remote') return;
      Object.assign(app.aim, { angle: msg.a, power: msg.p, side: msg.s, vertical: msg.v, elevation: msg.e });
      if (msg.cue && gs.ballInHand !== 'none') { const i = gs.cueIndex; gs.balls[i] = { ...gs.balls[i], pos: msg.cue }; }
      break;
    case 'striker':
      if (app.phase !== 'remote') return;
      gs.selectStriker(msg.id);
      app.guideKey = '';
      break;
    case 'shot': {
      if (app.phase === 'waitSync') adoptSync();
      const g = app.gs;
      if (msg.cue) { const i = g.cueIndex; g.balls[i] = { ...g.balls[i], pos: msg.cue }; }
      Object.assign(app.aim, { angle: msg.shot.angle, power: msg.pull ?? msg.shot.power, side: msg.shot.side, vertical: msg.shot.vertical, elevation: msg.shot.elevation });
      n.seq = msg.seq;
      UI.hint('');
      shoot(msg.shot, msg.called, false);
      break;
    }
    case 'sync':
      n.pendingSync = msg;
      if (app.phase === 'playing') return; // se adopta al terminar la animación
      adoptSync();
      if (app.phase === 'waitSync' || app.phase === 'remote' || app.phase === 'aim') { beginTurn(); flushNet(); }
      break;
    case 'decision':
      if (gs.pendingDecision.kind !== 'snookerFoul') return;
      gs.resolveSnookerFoulDecision(!!msg.p, !!msg.f);
      beginTurn();
      break;
    case 'timeout': {
      Sound.soundBuzzer();
      const rep = gs.applyTimeFoul();
      for (const m of rep.messages) UI.toast(m, true);
      beginTurn();
      break;
    }
    case 'state':
      UI.closeDialog();
      app.gs = GameState.restore(msg.state);
      app.lastPlayer = -1;
      beginTurn();
      break;
    case 'bye':
      onNetLost(`${gs.players[1 - n.me].name} ha salido de la partida.`);
      break;
    default: break;
  }
}
function flushNet() {
  const n = app.net;
  while (n && n.queue.length && app.phase !== 'playing' && app.phase !== 'waitSync') onNetMessage(n.queue.shift());
}
function onNetLost(text) {
  if (app.net) {
    const msg = text || `Se ha perdido la conexión con ${app.gs ? app.gs.players[1 - app.net.me].name : 'el rival'}.`;
    app.net.closed = true;
    UI.closeDialog();
    toMenu(msg);
  } else if (app.pendingHost || app.awaitingStart) {
    app.pendingHost = null; app.awaitingStart = false;
    Online.backToOnline(text || 'Se ha perdido la conexión.');
  }
}
/** Manda la puntería al rival unas 10 veces por segundo para que vea el taco moverse. */
function streamAim(now) {
  const n = app.net;
  if (!n || app.phase !== 'aim' || now - n.aimSent < 90) return;
  const a = app.aim, gs = app.gs, c = gs.cueBall.pos;
  const key = [a.angle.toFixed(4), a.power.toFixed(2), a.side.toFixed(2), a.vertical.toFixed(2), a.elevation, c.x.toFixed(3), c.y.toFixed(3)].join('|');
  if (key === n.aimKey) return;
  n.aimKey = key; n.aimSent = now;
  Net.send({ t: 'aim', a: a.angle, p: a.power, s: a.side, v: a.vertical, e: a.elevation, cue: gs.ballInHand !== 'none' ? c : null });
}

// ---------- Escena ----------
function sceneBalls() {
  const pb = app.playback;
  const gs = app.gs;
  if (pb && pb.started) {
    const fr = pb.res.frames;
    while (pb.fi < fr.length - 2 && fr[pb.fi + 1].time <= pb.simT) pb.fi++;
    const f0 = fr[pb.fi], f1 = fr[Math.min(pb.fi + 1, fr.length - 1)];
    const span = f1.time - f0.time;
    const u = span > 1e-9 ? clamp((pb.simT - f0.time) / span, 0, 1) : 0;
    return pb.balls.map((b, i) => {
      const a = f0.positions[i], c = f1.positions[i];
      const o0 = f0.orientations[i], o1 = f1.orientations[i];
      let w = o0.w * o1.w + o0.x * o1.x + o0.y * o1.y + o0.z * o1.z;
      const sg = w < 0 ? -1 : 1;
      let q = { w: o0.w + (sg * o1.w - o0.w) * u, x: o0.x + (sg * o1.x - o0.x) * u, y: o0.y + (sg * o1.y - o0.y) * u, z: o0.z + (sg * o1.z - o0.z) * u };
      const l = Math.hypot(q.w, q.x, q.y, q.z) || 1;
      q = { w: q.w / l, x: q.x / l, y: q.y / l, z: q.z / l };
      return {
        id: b.id, kind: b.kind, visible: f0.onTable[i] && (pb.simT < pb.res.duration + 1),
        pos: v2(a.x + (c.x - a.x) * u, a.y + (c.y - a.y) * u), orientation: q,
      };
    });
  }
  return gs.balls.map((b) => ({ id: b.id, kind: b.kind, visible: isOnTable(b), pos: b.pos, orientation: b.orientation }));
}

/** Ajustes de guía efectivos: en la carrera, la Visión del jugador limita la ayuda. */
function guideSettings() {
  const s = app.settings;
  if (!app.mods) return s;
  const cap = app.mods.guideCap, rank = { none: -1, basic: 0, extended: 1, physical: 2 };
  const guide = rank[s.guide] <= rank[cap.guide] ? s.guide : cap.guide;
  return { ...s, guide, cueBounces: Math.min(s.cueBounces, cap.bounces), objBounces: Math.min(s.objBounces, cap.bounces) };
}
function guideFor() {
  const gs = app.gs, s = guideSettings(), a = app.aim;
  if (app.phase !== 'aim' || app.dragCue) return null;
  const cue = gs.cueBall;
  const key = [a.angle.toFixed(5), a.power.toFixed(3), a.side.toFixed(3), a.vertical.toFixed(3), a.elevation, cue.pos.x.toFixed(4), cue.pos.y.toFixed(4),
    s.guide, s.cueBounces, s.objBounces, s.squirt, gs.balls.length, gs.snookerPhase.kind].join('|');
  const now = performance.now();
  if (key === app.guideKey && app.guide) return app.guide;
  const physical = s.guide === 'physical';
  if (s.guide === 'none') { app.guideKey = key; app.guide = { lines: [], ghost: null }; return app.guide; }
  app.guideKey = key; app.lastGuideCalc = now; app.guideMode = s.guide;
  const lines = [];
  let ghost = null;
  const basic = s.guide === 'basic';
  const cb = s.guide === 'extended' ? s.cueBounces : 0;
  const ob = s.guide === 'extended' ? s.objBounces : 0;
  const g = AimGuide.geometric(gs, a.angle, cb, ob, cb);
  if (s.ghost) ghost = g.ghost;
  if (physical) {
    const shot = { angle: a.angle, power: a.power > 0.03 ? a.power : 0.5, side: a.side, vertical: a.vertical, elevation: a.elevation };
    const p = physFor(shot);
    if (!p) { app.guide = { lines: [{ pts: g.cueRay.points, color: 'rgba(255,255,255,0.85)', width: 1.7 }], ghost }; return app.guide; }
    lines.push({ pts: p.cue, color: 'rgba(255,255,255,0.85)', width: 1.7, bounces: true });
    if (p.object.length > 1) lines.push({ pts: p.object, color: 'rgba(255,214,102,0.95)', width: 1.7, bounces: true });
  } else if (!basic && (Math.abs(a.side) > 0.02 || a.elevation > 0.5)) {
    // Extendida con efecto lateral o massé: la blanca curva antes del choque, así que toda la guía
    // sale de la simulación (curvas, desvío real de la bola objetivo y de la blanca).
    const shot = { angle: a.angle, power: a.power > 0.03 ? a.power : 0.5, side: a.side, vertical: a.vertical, elevation: a.elevation };
    const p = physFor(shot) || { cue: [], object: [], objectID: null };
    const obj = p.objectID != null ? gs.ball(p.objectID) : null;
    let idx = -1;
    if (obj) idx = p.cue.findIndex((q) => vdist(q, obj.pos) <= 2 * gs.R * 1.03);
    if (idx > 0) {
      const contact = p.cue[idx];
      lines.push({ pts: AimGuide.postContactPath(p.cue.slice(0, idx + 1), null, 99, 99), color: 'rgba(255,255,255,0.85)', width: 1.7, bounces: true });
      const objPts = AimGuide.postContactPath(p.object, null, ob, 3.5);
      if (objPts.length > 1) lines.push({ pts: objPts, color: 'rgba(255,214,102,0.95)', width: 1.7, bounces: true });
      const defl = AimGuide.postContactPath(p.cue.slice(idx), null, cb, 2.6);
      if (defl.length > 1) lines.push({ pts: defl, color: 'rgba(255,255,255,0.6)', width: 1.4, dash: [5, 4], bounces: true });
      ghost = s.ghost ? contact : null;
    } else if (p.cue.length > 1) {
      lines.push({ pts: AimGuide.postContactPath(p.cue, null, cb, 6), color: 'rgba(255,255,255,0.85)', width: 1.7, bounces: true });
      ghost = null;
    } else {
      lines.push({ pts: g.cueRay.points, color: 'rgba(255,255,255,0.85)', width: 1.7, vertices: true });
    }
  } else {
    lines.push({ pts: g.cueRay.points, color: 'rgba(255,255,255,0.85)', width: 1.7, vertices: !basic });
    if (basic) {
      // Básica (como en 8 Ball Pool): la primera trayectoria entera de la blanca hasta la bola o la banda.
      const pts = g.cueRay.points.slice(0, 2);
      lines.length = 0;
      lines.push({ pts, color: 'rgba(255,255,255,0.85)', width: 1.7 });
      if (g.cueRay.points.length !== 2) ghost = null;
      app.guide = { lines, ghost };
      return app.guide;
    }
    if (g.objectRay) lines.push({ pts: g.objectRay.points, color: 'rgba(255,214,102,0.95)', width: 1.7, vertices: true });
    let defl = g.cueDeflection;
    // Con efecto (o potencia elegida) la blanca no sigue la regla de los 90º: usar la simulación real.
    const spun = Math.abs(a.side) > 0.02 || Math.abs(a.vertical) > 0.02 || a.elevation > 0.5;
    if (g.ghost && (spun || a.power > 0.03)) {
      const shot = { angle: a.angle, power: a.power > 0.03 ? a.power : 0.5, side: a.side, vertical: a.vertical, elevation: a.elevation };
      const p = physFor(shot) || { cue: [] };
      const real = AimGuide.postContactPath(p.cue, g.ghost, basic ? 0 : cb, basic ? 0.35 : 2.6);
      if (real.length > 1) defl = real;
    }
    if (defl.length) {
      const sim = defl !== g.cueDeflection;
      lines.push({ pts: basic && !sim ? clipPolyline(defl, 0.22) : defl, color: 'rgba(255,255,255,0.6)', width: 1.4, dash: [5, 4], vertices: !basic && !sim, bounces: !basic && sim });
    }
  }
  app.guide = { lines, ghost };
  return app.guide;
}

function buildScene() {
  const gs = app.gs;
  const cueB = gs.cueBall;
  const R = gs.R;
  const showCue = (app.phase === 'aim' || app.phase === 'cpuAim' || app.phase === 'remote' || (app.phase === 'playing' && app.playback && !app.playback.started)) && isOnTable(cueB);
  const humanAim = app.phase === 'aim';
  const placingActive = humanAim && gs.ballInHand !== 'none';
  return {
    time: app.time,
    balls: sceneBalls(),
    cue: showCue ? { pos: cueB.pos, angle: app.aim.angle, pull: app.aim.power * 0.2, lateral: app.aim.side * R * 0.5 } : null,
    guide: humanAim ? guideFor() : null,
    zone: placingActive ? gs.ballInHand : 'none',
    placing: placingActive && !!app.dragCue,
    placeValid: gs.isValidCuePlacement(cueB.pos),
    callPockets: humanAim && gs.requiresCalledPocket,
    calledPocket: app.calledPocket,
    clock: clockScene(),
    highlightIds: highlightedTargets(gs),
    fx: app.fx,
  };
}

// ---------- Bucle ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  app.time += dt;
  if (app.gs && app.phase !== 'menu') {
    if (app.phase === 'playing') stepPlayback(dt);
    else if (app.phase === 'cpuAim') updateCPUAnim();
    else if (app.phase === 'aim') { stepClock(dt); streamAim(now); }
    stepFx(dt);
    UI.setClockBar(app.gs.current, clockScene());
    if (app.phase === 'aim' || app.phase === 'cpuAim' || app.phase === 'playing') {
      if (app.phase !== 'playing') { /* sin pila */ }
    }
    if (app.gs) renderer.draw(buildScene());
  } else {
    renderer.draw({ time: app.time, balls: [], cue: null, guide: null, zone: 'none' });
  }
  requestAnimationFrame(frame);
}

// ---------- Entrada: mesa ----------
function localXY(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function clampToZone(p) {
  const gs = app.gs, R = gs.R, t = gs.table, m = gs.markings;
  let q = v2(clamp(p.x, -t.halfLength + R, t.halfLength - R), clamp(p.y, -t.halfWidth + R, t.halfWidth - R));
  if (gs.ballInHand === 'behindHeadString') q = v2(Math.min(q.x, m.headStringX), q.y);
  if (gs.ballInHand === 'inD') {
    q = v2(Math.min(q.x, m.baulkLineX), q.y);
    const c = m.brownSpot, d = vsub(q, c), l = Math.hypot(d.x, d.y);
    if (l > m.dRadius - 1e-4) q = vadd(c, vscale(d, (m.dRadius - 1e-4) / l));
  }
  return q;
}
function defaultAimFromStriker() {
  app.aim.angle = defaultAim();
  updateWheelUI();
}
function setAimToward(w) {
  const cue = app.gs.cueBall.pos;
  if (vdist(w, cue) < app.gs.R * 1.2) return;
  app.aim.angle = vangle(vsub(w, cue));
  updateWheelUI();
}

canvas.addEventListener('pointerdown', (e) => {
  Sound.unlockAudio();
  if (app.phase === 'playing' && app.playback) { app.playback.speed = app.playback.speed === 1 ? 4 : 1; return; }
  if (app.phase !== 'aim') return;
  const gs = app.gs;
  const sp = localXY(e), w = renderer.s2w(sp.x, sp.y);
  if (gs.requiresCalledPocket) {
    let best = null, bd = Infinity;
    for (const pk of gs.table.pockets) {
      const c = renderer.w2s(pk.center);
      const d = Math.hypot(c.x - sp.x, c.y - sp.y);
      if (d < bd) { bd = d; best = pk; }
    }
    if (best && bd < Math.max(36, 0.2 * renderer.s)) {
      // Una vez cantada, la tronera no se puede cambiar.
      if (app.calledPocket == null) { app.calledPocket = best.id; UI.toast('Cantada: ' + POCKET_NAMES[best.id] + '. Ya no se puede cambiar'); UI.hint(turnHint()); return; }
      if (best.id !== app.calledPocket) { UI.toast('Ya has cantado ' + POCKET_NAMES[app.calledPocket], true); return; }
    }
  }
  // Pirámide: doble toque en una bola para tirar con ella.
  if (gs.mode === 'pyramid' && gs.ballInHand === 'none') {
    const hit = gs.objectBallsOnTable.find((b) => vdist(b.pos, w) < Math.max(1.4 * gs.R, 18 / renderer.s));
    const now = performance.now();
    if (hit && app.lastTap && app.lastTap.id === hit.id && now - app.lastTap.t < 450) {
      app.lastTap = null;
      gs.selectStriker(hit.id);
      netSend({ t: 'striker', id: hit.id });
      app.guideKey = '';
      defaultAimFromStriker();
      return;
    }
    app.lastTap = hit ? { id: hit.id, t: now } : null;
  }
  canvas.setPointerCapture(e.pointerId);
  const cue = gs.cueBall;
  if (gs.ballInHand !== 'none' && vdist(w, cue.pos) < Math.max(2.4 * gs.R, 26 / renderer.s)) {
    app.dragCue = { off: vsub(cue.pos, w) };
    return;
  }
  app.dragAim = true;
  setAimToward(w);
});
canvas.addEventListener('pointermove', (e) => {
  const sp = localXY(e), w = renderer.s2w(sp.x, sp.y);
  if (app.dragCue && app.phase === 'aim') {
    const gs = app.gs, i = gs.cueIndex;
    gs.balls[i] = { ...gs.balls[i], pos: clampToZone(vadd(w, app.dragCue.off)) };
  } else if (app.dragAim && app.phase === 'aim') setAimToward(w);
});
const endDrag = () => { app.dragCue = null; app.dragAim = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  if (app.phase !== 'aim') return;
  e.preventDefault();
  app.aim.angle += -Math.sign(e.deltaY) * 0.0015; updateWheelUI();
}, { passive: false });
window.addEventListener('keydown', (e) => {
  if (app.phase !== 'aim') return;
  if (e.key === 'ArrowLeft') { app.aim.angle += 0.002; updateWheelUI(); }
  if (e.key === 'ArrowRight') { app.aim.angle -= 0.002; updateWheelUI(); }
});

// ---------- Entrada: barra de potencia ----------
const track = $('power-track');
function updatePowerUI() {
  const p = app.aim.power * 100;
  $('power-fill').style.height = p + '%';
  $('power-handle').style.top = p + '%';
}
let powerDrag = false;
function powerFrom(e) {
  const r = track.getBoundingClientRect();
  app.aim.power = clamp((e.clientY - r.top) / r.height, 0, 1);
  updatePowerUI();
}
track.addEventListener('pointerdown', (e) => {
  if (app.phase !== 'aim') return;
  Sound.unlockAudio();
  powerDrag = true; track.setPointerCapture(e.pointerId); powerFrom(e);
});
track.addEventListener('pointermove', (e) => { if (powerDrag) powerFrom(e); });
const powerEnd = () => {
  if (!powerDrag) return;
  powerDrag = false;
  if (app.phase !== 'aim') return;
  if (app.aim.power > 0.04) tryShoot(); else { app.aim.power = 0; updatePowerUI(); }
};
track.addEventListener('pointerup', powerEnd);
track.addEventListener('pointercancel', () => { powerDrag = false; app.aim.power = 0; updatePowerUI(); });

// ---------- Entrada: rueda de puntería fina ----------
const wheel = $('wheel-ticks');
let wheelY = null;
function updateWheelUI() { wheel.style.setProperty('--off', ((app.aim.angle * 9000) % 10).toFixed(1) + 'px'); }
wheel.addEventListener('pointerdown', (e) => { if (app.phase === 'aim') { wheelY = e.clientY; wheel.setPointerCapture(e.pointerId); } });
wheel.addEventListener('pointermove', (e) => {
  if (wheelY == null || app.phase !== 'aim') return;
  app.aim.angle += (wheelY - e.clientY) * 0.0004;
  wheelY = e.clientY; updateWheelUI();
});
wheel.addEventListener('pointerup', () => { wheelY = null; });
wheel.addEventListener('pointercancel', () => { wheelY = null; });

// ---------- UI global ----------
const settingsUI = UI.initSettings(() => app.settings, (k) => {
  if (['skin', 'ballSkin', 'cueSkin'].includes(k)) applySkin();
  if (k === 'sound') Sound.audioState.enabled = app.settings.sound;
  if (k === 'music') Music.setMusicEnabled(app.settings.music !== false);
  app.guideKey = '';
});
const spinUI = UI.initSpinModal(() => app.aim, () => { spinUI.redrawMini(); app.guideKey = ''; });
$('spin-btn').addEventListener('click', () => { if (app.phase === 'aim') spinUI.open(); });
$('btn-settings').onclick = () => settingsUI.open();
$('btn-menu').onclick = () => {
  if (app.net) {
    UI.dialog('¿Salir de la partida online?', 'Tu rival verá que has salido.', [
      { label: 'Cancelar' }, { label: 'Salir', primary: true, onClick: toMenu },
    ]);
    return;
  }
  if (app.career) {
    UI.dialog('¿Volver al panel de carrera?', 'El partido queda guardado con el marcador actual; la partida en curso se repetirá desde el principio.', [
      { label: 'Cancelar' }, { label: 'Al panel', primary: true, onClick: toMenu },
    ]);
    return;
  }
  UI.dialog('¿Volver al menú?', 'Se perderá la partida actual.', [
    { label: 'Cancelar' }, { label: 'Menú', primary: true, onClick: toMenu },
  ]);
};
UI.initCredits();

function onResize() {
  renderer.configure(layoutConfig());
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 150));
document.addEventListener('contextmenu', (e) => e.preventDefault());

(async function boot() {
  Sound.audioState.enabled = app.settings.sound;
  Music.setMusicEnabled(app.settings.music !== false);
  await loadData();
  if (!app.settings.skin || !resolveSkin(app.settings.skin).skin) app.settings.skin = 'classic-green';
  UI.initMenu(startGame, () => settingsUI.open(), () => Career.refreshHome());
  Career.initCareer({
    onPlay: ({ info, me, mods }) => startGame({ mode: info.def.mode, names: [me.name, info.profile.name], cpu: info.profile, career: { live: info.live, mods } }),
    onExit: () => { $('menu').hidden = false; Career.refreshHome(); },
    defaultName: () => UI.loadMenuState().name0,
    dialog: UI.dialog, toast: UI.toast, onUnlock: () => applySkin(),
  });
  Net.onMessage(onNetMessage);
  Net.onClose((text) => onNetLost(text));
  Online.initOnline({
    onHostReady: (mode, name, rules) => { app.pendingHost = { mode, name, rules }; },
    onGuestReady: (name) => { app.awaitingStart = true; Net.send({ t: 'hello', v: 1, name }); },
    onBack: () => { app.pendingHost = null; app.awaitingStart = false; Career.refreshHome(); },
  });
  Crates.initCrates({ onEquip: (s) => { Object.assign(app.settings, { skin: s.skin, ballSkin: s.ballSkin, cueSkin: s.cueSkin }); applySkin(); } });
  Career.refreshHome();
  renderer.configure({ mode: 'eightBall', ...layoutConfig() });
  applySkin();
  requestAnimationFrame(frame);
  // Calentar el JIT con un saque durante el menú
  setTimeout(() => {
    try {
      const g = new GameState('eightBall', [makePlayer('a'), makePlayer('b')], 3);
      const rack = g.balls.filter((b) => b.id !== 0).sort((a, b) => a.pos.x - b.pos.x)[0];
      simFor(g).simulate(g.balls, { angle: vangle(vsub(rack.pos, g.cueBall.pos)), power: 1, side: 0, vertical: 0, elevation: 0 }, g.cueIndex, { recordFrames: false });
    } catch (e) { console.warn(e); }
  }, 600);
})();
export { modePhysics, MODES, v2angle, vnorm };
