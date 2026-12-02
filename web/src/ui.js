// Interfaz DOM: menú, ajustes, selector de efecto, HUD, diálogos y avisos.
import { MODES, MODE_IDS, groupContains } from './game-state.js';
import { PRESETS } from './ai.js';
import { data, rosterFor, LEVEL_NAMES } from './data.js';
import { poolBallColor, snookerBallColor } from './renderer.js';
import { audioState } from './audio.js';
import { BALL_SKINS, CUE_SKINS, ballSkinFor, cueSkinFor, drawEquipmentPreview } from './equipment-art.js';

const $ = (id) => document.getElementById(id);
export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// ---------- Ajustes persistentes ----------
const KEY = 'cuestar.settings.v2';
export const defaultSettings = () => ({
  guide: 'extended', cueBounces: 2, objBounces: 2, squirt: true, ghost: true, sound: true, skin: 'classic-green', timer: 30,
  ballSkin: 'classic', cueSkin: 'ash',
});
export function loadSettings() {
  try {
    let saved = localStorage.getItem(KEY);
    if (!saved) {
      // Migración desde v1: conservar preferencias pero activar los rebotes en la guía.
      const old = JSON.parse(localStorage.getItem('cuestar.settings.v1') || '{}');
      if (old.guide === 'basic') old.guide = 'extended';
      if (!old.cueBounces) old.cueBounces = 2;
      if (!old.objBounces) old.objBounces = 2;
      saved = JSON.stringify(old);
    }
    const settings = { ...defaultSettings(), ...JSON.parse(saved) };
    settings.ballSkin = ballSkinFor(settings.ballSkin).id;
    settings.cueSkin = cueSkinFor(settings.cueSkin).id;
    return settings;
  } catch { return defaultSettings(); }
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignorar */ } }
const MKEY = 'cuestar.menu.v1';
export function loadMenuState() {
  const d = { mode: 'eightBall', opp: 'cpu', cpuKind: 'preset', cpuId: 'media', name0: 'Jugador 1', name1: 'Jugador 2' };
  try { return { ...d, ...JSON.parse(localStorage.getItem(MKEY) || '{}') }; } catch { return d; }
}

function seg(container, options, value, onPick) {
  container.textContent = '';
  for (const [v, label] of options) {
    const b = el('button', v === value ? 'sel' : '', label);
    b.type = 'button';
    b.onclick = () => { onPick(v); seg(container, options, v, onPick); };
    container.appendChild(b);
  }
}

// ---------- Menú ----------
export function initMenu(onPlay, onSettings) {
  const MODE_ICON = {
    snooker15: ['#c8102e', '#c8102e', '#c8102e', '#111'],
    snooker6: ['#c8102e', '#f2d21b', '#1d4fd1', '#f28bab'],
    eightBall: ['#f2c400', '#111', '#c8102e', '#1d4fd1'],
    nineBall: ['#f2c400', '#1d4fd1', '#e8661e', '#f2c400'],
    heyball: ['#7a2ab8', '#111', '#0f8a3f', '#e8661e'],
  };
  const st = loadMenuState();
  const save = () => { try { localStorage.setItem(MKEY, JSON.stringify(st)); } catch { /* */ } };
  const modeList = $('mode-list');
  const renderModes = () => {
    modeList.textContent = '';
    for (const id of MODE_IDS) {
      const b = el('button', 'mode' + (st.mode === id ? ' sel' : ''));
      b.type = 'button';
      const icon = el('div', 'micon');
      for (const c of MODE_ICON[id] || []) { const d = el('i'); d.style.setProperty('--c', c); icon.appendChild(d); }
      const txt = el('div', 'mtxt');
      txt.append(el('b', '', MODES[id].title), el('span', '', MODES[id].subtitle));
      b.append(icon, txt);
      b.onclick = () => { st.mode = id; save(); renderModes(); renderOpp(); };
      modeList.appendChild(b);
    }
  };
  const opp = $('opp-list');
  const renderOpp = () => {
    opp.textContent = '';
    opp.className = 'opp';
    const top = el('div', 'seg');
    seg(top, [['cpu', 'Contra la CPU'], ['human', '2 jugadores']], st.opp, (v) => { st.opp = v; save(); renderOpp(); });
    opp.appendChild(top);
    if (st.opp === 'cpu') {
      const pre = el('div', 'opp-sub', 'Personalizado');
      opp.appendChild(pre);
      const ps = el('div', 'seg');
      opp.appendChild(ps);
      const presetOpts = Object.entries(PRESETS).map(([k, p]) => [k, p.name]);
      const draw = () => seg(ps, presetOpts, st.cpuKind === 'preset' ? st.cpuId : null, (v) => { st.cpuKind = 'preset'; st.cpuId = v; save(); renderOpp(); });
      draw();
      const list = rosterFor(st.mode);
      if (list.length) {
        opp.appendChild(el('div', 'opp-sub', 'Jugadores (ficticios)'));
        const box = el('div', 'roster');
        for (const p of list) {
          const b = el('button', 'rp' + (st.cpuKind === 'roster' && st.cpuId === p.id ? ' sel' : ''));
          b.type = 'button';
          const flag = el('span', 'flag', p.country);
          const mid = el('span', 'rmid');
          mid.append(el('b', '', p.name), el('i', '', p.nickname));
          b.append(flag, mid, el('span', 'lv lv-' + p.level, LEVEL_NAMES[p.level] || p.level));
          b.onclick = () => { st.cpuKind = 'roster'; st.cpuId = p.id; save(); renderOpp(); };
          box.appendChild(b);
        }
        opp.appendChild(box);
      }
    }
    $('name0').value = st.name0;
    $('name1').value = st.name1;
    $('name1').style.display = st.opp === 'human' ? '' : 'none';
    $('name0').parentElement.style.gridTemplateColumns = st.opp === 'human' ? '1fr 1fr' : '1fr';
  };
  $('name0').oninput = () => { st.name0 = $('name0').value; save(); };
  $('name1').oninput = () => { st.name1 = $('name1').value; save(); };
  renderModes(); renderOpp();
  $('btn-menu-settings').onclick = onSettings;
  $('btn-credits').onclick = openCredits;
  $('btn-play').onclick = () => {
    let profile = null;
    if (st.opp === 'cpu') {
      if (st.cpuKind === 'roster') {
        const p = data.roster.find((x) => x.id === st.cpuId) || data.roster[0];
        profile = p ? { ...p, name: p.name } : PRESETS.media;
      } else {
        const p = PRESETS[st.cpuId] || PRESETS.media;
        profile = { ...p, name: 'CPU ' + p.name };
      }
    }
    onPlay({
      mode: st.mode,
      names: [(st.name0 || 'Jugador 1').trim() || 'Jugador 1', profile ? profile.name : ((st.name1 || 'Jugador 2').trim() || 'Jugador 2')],
      cpu: profile,
    });
  };
  return { rerender: renderOpp };
}

function openCredits() {
  const box = $('credits-body');
  box.textContent = '';
  box.appendChild(el('h3', '', 'Fotografías de las mesas'));
  for (const s of data.skins.filter((k) => k.credit)) {
    const p = el('p', 'cred');
    p.append(el('b', '', s.name + ': '), document.createTextNode(`${s.credit.author} · ${s.credit.license} · `));
    p.appendChild(link(s.credit.source, 'fuente'));
    box.appendChild(p);
  }
  box.appendChild(el('h3', '', 'Jugadores de la CPU'));
  box.appendChild(el('p', 'cred', data.disclaimer));
  $('credits').hidden = false;
}
export const link = (href, text) => {
  const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
};
export function initCredits() { $('credits-close').onclick = () => { $('credits').hidden = true; }; }

export const showMenu = (v) => { $('menu').hidden = !v; };

// ---------- Ajustes ----------
export function initSettings(getS, onChange) {
  const render = () => {
    const s = getS();
    const set = (k) => (v) => { s[k] = v; saveSettings(s); onChange(k); render(); };
    seg($('set-guide'), [['basic', 'Básica'], ['extended', 'Extendida'], ['physical', 'Física']], s.guide, set('guide'));
    const nb = [[0, '0'], [1, '1'], [2, '2'], [3, '3']];
    seg($('set-cuebounce'), nb, s.cueBounces, set('cueBounces'));
    seg($('set-objbounce'), nb, s.objBounces, set('objBounces'));
    $('row-bounces').style.display = s.guide === 'extended' ? '' : 'none';
    $('row-bounces2').style.display = s.guide === 'extended' ? '' : 'none';
    const onoff = [[true, 'Sí'], [false, 'No']];
    seg($('set-squirt'), onoff, s.squirt, set('squirt'));
    seg($('set-ghost'), onoff, s.ghost, set('ghost'));
    seg($('set-timer'), [[0, 'No'], [20, '20 s'], [30, '30 s'], [45, '45 s'], [60, '60 s']], s.timer, set('timer'));
    seg($('set-sound'), onoff, s.sound, (v) => { audioState.enabled = v; set('sound')(v); });
    renderSkins(s, set('skin'));
    renderEquipment('set-balls', 'ball', BALL_SKINS, s.ballSkin, set('ballSkin'));
    renderEquipment('set-cues', 'cue', CUE_SKINS, s.cueSkin, set('cueSkin'));
  };
  $('set-close').onclick = () => { $('settings').hidden = true; };
  return { open() { $('settings').hidden = false; render(); } };
}

function renderEquipment(hostId, kind, skins, selected, pick) {
  const host = $(hostId);
  host.textContent = '';
  for (const skin of skins) {
    const button = el('button', 'equipment-card');
    button.type = 'button';
    button.setAttribute('aria-label', `${kind === 'ball' ? 'Bolas' : 'Taco'}: ${skin.name}`);
    button.setAttribute('aria-pressed', String(skin.id === selected));
    const preview = el('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    preview.width = Math.round(140 * dpr); preview.height = Math.round(50 * dpr);
    preview.setAttribute('aria-hidden', 'true');
    drawEquipmentPreview(preview, kind, skin.id);
    button.append(preview, el('b', '', skin.name), el('span', '', skin.description));
    button.onclick = () => pick(skin.id);
    host.appendChild(button);
  }
}

function renderSkins(s, pick) {
  const host = $('set-skins');
  host.textContent = '';
  const groups = new Map();
  for (const k of data.skins) {
    const g = k.category ? k.category.charAt(0).toUpperCase() + k.category.slice(1) : 'Clásicas';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(k);
  }
  for (const [g, list] of groups) {
    host.appendChild(el('div', 'skin-group', g));
    const row = el('div', 'skin-row');
    for (const k of list) {
      const b = el('button', 'skin' + (s.skin === k.id ? ' sel' : ''));
      b.type = 'button';
      b.title = k.name;
      const th = el('span', 'thumb');
      if (k.image) th.style.backgroundImage = `url("${k.image}")`;
      else { th.style.background = k.cloth; th.style.boxShadow = `inset 0 0 0 4px ${k.rail}`; }
      b.append(th, el('span', 'sn', k.name));
      b.onclick = () => pick(k.id);
      row.appendChild(b);
    }
    host.appendChild(row);
  }
  const cur = data.skins.find((k) => k.id === s.skin);
  const cr = $('skin-credit');
  cr.textContent = '';
  if (cur && cur.credit) {
    cr.append(`Foto: ${cur.credit.author} · ${cur.credit.license} · `, link(cur.credit.source, 'fuente'));
  }
}

// ---------- Selector de efecto ----------
export function drawSpinBall(canvas, side, vertical, big) {
  const c = canvas.getContext('2d');
  const w = canvas.width, r = w / 2 - 3;
  c.clearRect(0, 0, w, w);
  c.save(); c.translate(w / 2, w / 2);
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e7e2d2'); g.addColorStop(1, '#a9a28d');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = 'rgba(40,40,40,0.5)'; c.lineWidth = big ? 2 : 1.5;
  c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
  if (big) {
    c.beginPath(); c.arc(0, 0, r * 0.5, 0, 7); c.stroke();
    c.fillStyle = 'rgba(40,40,40,0.7)'; c.font = `${w * 0.045}px system-ui`; c.textAlign = 'center';
    c.fillText('arriba (follow)', 0, -r * 0.86); c.fillText('abajo (draw)', 0, r * 0.93);
  }
  c.fillStyle = '#d6281c'; c.strokeStyle = '#fff'; c.lineWidth = big ? 3 : 2;
  c.beginPath(); c.arc(side * r * 0.92, -vertical * r * 0.92, r * (big ? 0.1 : 0.16), 0, 7); c.fill(); c.stroke();
  c.restore();
}

export function initSpinModal(getAim, onChange) {
  const cv = $('spin-big');
  const redraw = () => {
    const a = getAim();
    drawSpinBall(cv, a.side, a.vertical, true);
    $('spin-readout').textContent = `Lateral ${a.side.toFixed(2)} · Vertical ${a.vertical.toFixed(2)}`;
    $('elev').value = a.elevation; $('elev-val').textContent = Math.round(a.elevation);
  };
  const setFrom = (e) => {
    const r = cv.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    x /= 0.92; y /= 0.92;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    const a = getAim(); a.side = x; a.vertical = y;
    onChange(); redraw();
  };
  let drag = false;
  cv.onpointerdown = (e) => { drag = true; cv.setPointerCapture(e.pointerId); setFrom(e); };
  cv.onpointermove = (e) => { if (drag) setFrom(e); };
  cv.onpointerup = cv.onpointercancel = () => { drag = false; };
  $('elev').oninput = () => { getAim().elevation = +$('elev').value; onChange(); redraw(); };
  $('spin-reset').onclick = () => { const a = getAim(); a.side = 0; a.vertical = 0; a.elevation = 0; onChange(); redraw(); };
  $('spin-ok').onclick = () => { $('spin-modal').hidden = true; };
  return { open() { const m = $('spin-modal'); m.hidden = !m.hidden; redraw(); }, redrawMini() { drawSpinBall($('spin-mini'), getAim().side, getAim().vertical, false); } };
}

// ---------- Avisos y diálogos ----------
export function toast(msg, bad = false) {
  const t = el('div', 'toast' + (bad ? ' bad' : ''), msg);
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 3500);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}
export function hint(text) {
  const h = $('hint');
  h.hidden = !text;
  if (text) h.textContent = text;
}
export function thinking(on) { $('thinking').hidden = !on; }
export function ffHint(on) { $('ff-hint').hidden = !on; }

export function dialog(title, text, buttons) {
  $('dlg-title').textContent = title;
  $('dlg-text').textContent = text || '';
  const a = $('dlg-actions');
  a.textContent = '';
  for (const b of buttons) {
    const e = el('button', b.primary ? 'primary' : 'secondary', b.label);
    e.type = 'button';
    e.onclick = () => { $('dialog').hidden = true; b.onClick && b.onClick(); };
    a.appendChild(e);
  }
  $('dialog').hidden = false;
}
export const closeDialog = () => { $('dialog').hidden = true; };

// ---------- HUD ----------
function miniBall(mode, b, next) {
  const m = el('span', 'mini');
  if (b.kind.t === 'pool') {
    const n = b.kind.n;
    m.style.setProperty('--c', poolBallColor(n));
    if (n > 8) m.classList.add('stripe');
    if (n === 8) m.classList.add('dark');
    m.textContent = String(n);
  } else {
    m.classList.add('sn');
    m.style.setProperty('--c', b.kind.t === 'red' ? '#c8141c' : snookerBallColor(b.kind.c));
  }
  if (next) m.classList.add('next');
  return m;
}

export function updateHUD(gs) {
  $('hud').hidden = false;
  const isS = gs.isSnooker;
  for (let i = 0; i < 2; i++) {
    const p = gs.players[i];
    const c = $('p' + i);
    c.textContent = '';
    c.classList.toggle('active', gs.current === i && !gs.frameOver);
    c.appendChild(el('div', 'nm', p.name + (p.isCPU ? '' : '')));
    if (isS) {
      c.appendChild(el('div', 'sc', String(p.score)));
      c.appendChild(el('div', 'sub', `Frames: ${p.framesWon} · Mejor tacada: ${p.highestBreak}`));
    } else {
      c.appendChild(el('div', 'sc', String(p.framesWon)));
      if (gs.mode !== 'nineBall') {
        const row = el('div', 'balls');
        if (p.group) {
          for (const b of gs.objectBallsOnTable.filter((b) => groupContains(p.group, b.id))) row.appendChild(miniBall(gs.mode, b));
          if (!row.children.length) row.appendChild(miniBall(gs.mode, gs.ball(8) || { kind: { t: 'pool', n: 8 } }));
        } else {
          row.appendChild(el('span', 'sub', 'Sin grupo'));
        }
        c.appendChild(row);
      } else {
        c.appendChild(el('div', 'sub', 'Partidas ganadas'));
      }
    }
  }
  const mid = $('hud-center');
  mid.textContent = '';
  const cur = gs.players[gs.current];
  const line = (html) => { const d = el('div'); d.append(...html); mid.appendChild(d); };
  if (isS) {
    const on = gs.freeBall ? 'Bola libre'
      : gs.snookerPhase.kind === 'red' ? 'Roja' : gs.snookerPhase.kind === 'colour' ? 'Color'
        : ['', '', 'Amarilla', 'Verde', 'Marrón', 'Azul', 'Rosa', 'Negra'][gs.snookerPhase.colour];
    line([document.createTextNode('Turno: '), el('b', '', cur.name), document.createTextNode(` · en juego: ${on}`)]);
    line([document.createTextNode(`Tacada ${gs.currentBreak} · Quedan ${gs.snookerPointsRemaining} pts`)]);
  } else {
    line([document.createTextNode('Turno: '), el('b', '', cur.name)]);
    if (gs.mode === 'nineBall') {
      const row = el('div', 'balls');
      const low = Math.min(...gs.objectBallsOnTable.map((b) => b.id), 99);
      for (const b of gs.objectBallsOnTable) row.appendChild(miniBall(gs.mode, b, b.id === low));
      mid.appendChild(row);
    } else {
      mid.appendChild(el('div', '', gs.tableOpen ? 'Mesa abierta' : gs.isShootingEight ? 'Tira a la 8' : `${cur.group === 'solids' ? 'Lisas' : 'Rayadas'}`));
    }
  }
}

/** Barra del reloj de tiro en la tarjeta del jugador activo. */
let _clockKey = '';
export function setClockBar(current, clock) {
  const key = clock ? current + ':' + clock.frac.toFixed(3) : 'off';
  if (key === _clockKey) return;
  _clockKey = key;
  for (let i = 0; i < 2; i++) {
    const c = document.getElementById('p' + i);
    if (!c) continue;
    const on = clock && i === current;
    c.classList.toggle('timed', !!on);
    c.style.setProperty('--clock', on ? clock.frac.toFixed(3) : '0');
    c.classList.toggle('hurry', !!(on && clock.frac < 0.25));
  }
}
