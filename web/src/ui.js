// Interfaz DOM: menú, ajustes, selector de efecto, HUD, diálogos y avisos.
import { MODES, MODE_IDS, groupContains, DEFAULT_RULES, BAR_RULES } from './game-state.js';
import { PRESETS } from './ai.js';
import { data, rosterFor, LEVEL_NAMES } from './data.js';
import { poolBallColor, snookerBallColor } from './renderer.js';
import { audioState } from './audio.js';
import { TRACKS, MUSIC_SOURCE } from './music.js';
import { loadUnlocks } from './career.js';
import { isCrateUnlock } from './crates.js';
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
  guide: 'basic', cueBounces: 2, objBounces: 2, squirt: true, ghost: true, sound: true, music: true, skin: 'classic-green', timer: 30,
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
    // La guía por defecto pasa a ser la básica (solo la primera trayectoria de la blanca).
    if (!settings.guideV3) { settings.guide = 'basic'; settings.guideV3 = true; saveSettings(settings); }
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

export function seg(container, options, value, onPick) {
  container.textContent = '';
  for (const [v, label] of options) {
    const b = el('button', v === value ? 'sel' : '', label);
    b.type = 'button';
    b.onclick = () => { onPick(v); seg(container, options, v, onPick); };
    container.appendChild(b);
  }
}

// ---------- Menú ----------
export function initMenu(onPlay, onSettings, onBack) {
  const MODE_ICON = {
    snooker15: ['#c8102e', '#c8102e', '#c8102e', '#111'],
    snooker6: ['#c8102e', '#f2d21b', '#1d4fd1', '#f28bab'],
    eightBall: ['#f2c400', '#111', '#c8102e', '#1d4fd1'],
    nineBall: ['#f2c400', '#1d4fd1', '#e8661e', '#f2c400'],
    heyball: ['#7a2ab8', '#111', '#0f8a3f', '#e8661e'],
    points8: ['#e8661e', '#0f8a3f', '#7a2ab8', '#111'],
    sinuca: ['#c8102e', '#f2d21b', '#0f8a3f', '#111'],
    sinuquinha: ['#f2c400', '#c8102e', '#111', '#1d4fd1'],
    bolinho: ['#f2c400', '#1d4fd1', '#c8102e'],
    pyramid: ['#c4161c', '#f4eedc', '#f4eedc', '#f4eedc'],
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
    const showRules = st.opp === 'human';
    $('rules-h').hidden = !showRules; $('quick-rules').hidden = !showRules;
    if (showRules) renderRules($('quick-rules'), st.mode, () => st.rules, (r) => { st.rules = r; save(); });
  };
  $('name0').oninput = () => { st.name0 = $('name0').value; save(); };
  $('name1').oninput = () => { st.name1 = $('name1').value; save(); };
  renderModes(); renderOpp();
  $('go-quick').onclick = () => { $('menu').hidden = true; $('quick').hidden = false; };
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { b.closest('.screen').hidden = true; $('menu').hidden = false; onBack?.(); };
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
      rules: st.opp === 'human' && !MODES[st.mode].isSnooker && !MODES[st.mode].fixedRules && st.mode !== 'pyramid' ? st.rules : null,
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
  box.appendChild(el('h3', '', 'Música del menú'));
  for (const t of TRACKS) {
    const mp = el('p', 'cred');
    mp.append(el('b', '', `"${t.title}": `), document.createTextNode(`${t.author} (Pixabay, n.º ${t.id})`));
    box.appendChild(mp);
  }
  const ml = el('p', 'cred', 'Licencia de contenido de Pixabay. ');
  ml.appendChild(link(MUSIC_SOURCE, 'Ver en Pixabay'));
  box.appendChild(ml);
  box.appendChild(el('h3', '', 'Tipografías de los tacos'));
  box.appendChild(el('p', 'cred', 'Archivo Narrow y Archivo Black (Omnibus-Type), Playfair Display (Claus Eggers Sørensen) y Jost (indestructible type*), licencia SIL Open Font License 1.1; Special Elite (Astigmatic), licencia Apache 2.0.'));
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
const GUIDE_HINT = {
  none: 'Sin ayuda: apuntas a ojo',
  basic: 'Primera trayectoria de la blanca, como en 8 Ball Pool',
  extended: 'Rebotes y salida de ambas bolas',
  physical: 'Trayectoria simulada con potencia y efecto',
};
function toggle(container, value, onPick) {
  container.textContent = '';
  const b = el('button', 'switch' + (value ? ' on' : ''));
  b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!value));
  b.appendChild(el('span', 'knob'));
  b.onclick = () => onPick(!value);
  container.appendChild(b);
}
/**
 * Editor de reglas de pool para partidas entre personas.
 * `get()` devuelve las reglas actuales (o null = oficiales); `set(r)` las guarda.
 */
export function renderRules(box, mode, get, set) {
  box.textContent = '';
  if (MODES[mode].fixedRules) { box.appendChild(el('p', 'rules-note', mode === 'bolinho' ? 'Bolinho: vale cualquier bola, sin bola en mano, gana quien mete la última.' : 'Sinuquinha: sin bola en mano; tras una falta el rival retira su bola más baja.')); return; }
  if (mode === 'pyramid') { box.appendChild(el('p', 'rules-note', 'Pirámide libre: tira con cualquier bola, 1 punto por bola, gana quien llega a 8. Falta: +1 para el rival.')); return; }
  if (mode === 'sinuca') { box.appendChild(el('p', 'rules-note', 'La sinuca se juega con las reglas de la CBBS: bola de la vez, castigo de 7 y bola en mano en la D.')); return; }
  if (MODES[mode].isSnooker) { box.appendChild(el('p', 'rules-note', 'El snooker se juega siempre con reglas oficiales.')); return; }
  const cur = { ...DEFAULT_RULES, ...(get() || {}) };
  const same = (a, b) => Object.keys(DEFAULT_RULES).every((k) => a[k] === b[k]);
  const preset = cur._custom ? 'custom' : same(cur, DEFAULT_RULES) ? 'official' : same(cur, BAR_RULES) ? 'bar' : 'custom';
  const top = el('div', 'seg');
  box.appendChild(top);
  seg(top, [['official', 'Oficiales'], ['bar', 'De bar'], ['custom', 'Personalizadas']], preset, (v) => {
    if (v === 'official') set({ ...DEFAULT_RULES });
    else if (v === 'bar') set({ ...BAR_RULES });
    else set({ ...cur, _custom: true });
    renderRules(box, mode, get, set);
  });
  if (preset !== 'custom') {
    box.appendChild(el('p', 'rules-note', preset === 'bar'
      ? 'Sin cantar la 8, falta = blanca detrás de la línea, sin regla de banda, la 8 en el saque gana.'
      : 'Reglas de competición: cantar la 8, bola en mano en toda la mesa tras falta.'));
    return;
  }
  const card = el('div', 'set-card rules-card');
  box.appendChild(card);
  const put = (k, v) => { set({ ...cur, [k]: v, _custom: true }); renderRules(box, mode, get, set); };
  const row = (label, small, build) => {
    const r = el('div', 'row');
    const l = el('label', '', label);
    if (small) l.appendChild(el('small', '', small));
    const c = el('div');
    build(c);
    r.append(l, c);
    card.appendChild(r);
  };
  const sw = (k) => (c) => toggle(c, cur[k], (v) => put(k, v));
  const sg = (k, opts) => (c) => { c.className = 'seg'; seg(c, opts, cur[k], (v) => put(k, v)); };
  if (mode === 'eightBall') row('Cantar la tronera de la 8', null, sw('callPocket'));
  row('Tras una falta', null, sg('foulBallInHand', [['anywhere', 'Bola en mano'], ['kitchen', 'Detrás de la línea'], ['none', 'Solo turno']]));
  if (mode !== 'points8') row('Falta por bola equivocada', mode === 'nineBall' ? 'Tocar primero otra que no sea la más baja' : 'Tocar primero una bola del rival', sw('wrongBallFoul'));
  row('Falta si nadie toca banda', 'Tras el contacto, sin meter bola', sw('railFoul'));
  row('Saque con 4 bolas a banda', null, sw('breakFour'));
  if (mode === 'points8') { /* sin regla de la 8 ni tres faltas */ } else if (mode !== 'nineBall') row('La 8 en el saque', null, sg('eightOnBreak', [['respot', 'Se recoloca'], ['win', 'Gana'], ['lose', 'Pierde']]));
  else row('Tres faltas seguidas pierden', null, sw('threeFouls'));
}

let settingsTab = 'game';
export function initSettings(getS, onChange) {
  const tabs = [...document.querySelectorAll('.set-tabs [data-tab]')];
  const pages = [...document.querySelectorAll('.set-page')];
  const showTab = (t) => {
    settingsTab = t;
    for (const b of tabs) { const on = b.dataset.tab === t; b.classList.toggle('sel', on); b.setAttribute('aria-selected', String(on)); }
    for (const pg of pages) pg.hidden = pg.dataset.page !== t;
    $('settings').querySelector('.set-body').scrollTop = 0;
    if (t === 'table') drawSkinPreview(getS());
  };
  for (const b of tabs) b.onclick = () => showTab(b.dataset.tab);
  const render = () => {
    const s = getS();
    const set = (k) => (v) => { s[k] = v; saveSettings(s); onChange(k); render(); };
    seg($('set-guide'), [['none', 'Ninguna'], ['basic', 'Básica'], ['extended', 'Extendida'], ['physical', 'Física']], s.guide, set('guide'));
    $('guide-hint').textContent = GUIDE_HINT[s.guide] || '';
    const nb = [[0, '0'], [1, '1'], [2, '2'], [3, '3']];
    seg($('set-cuebounce'), nb, s.cueBounces, set('cueBounces'));
    seg($('set-objbounce'), nb, s.objBounces, set('objBounces'));
    $('row-bounces').hidden = s.guide !== 'extended';
    $('row-bounces2').hidden = s.guide !== 'extended';
    toggle($('set-squirt'), s.squirt, set('squirt'));
    toggle($('set-ghost'), s.ghost, set('ghost'));
    seg($('set-timer'), [[0, 'No'], [20, '20 s'], [30, '30 s'], [45, '45 s'], [60, '60 s']], s.timer, set('timer'));
    toggle($('set-sound'), s.sound, (v) => { audioState.enabled = v; set('sound')(v); });
    toggle($('set-music'), s.music !== false, set('music'));
    renderSkins(s, set('skin'));
    renderEquipment('set-balls', 'ball', BALL_SKINS, s.ballSkin, set('ballSkin'));
    renderEquipment('set-cues', 'cue', CUE_SKINS, s.cueSkin, set('cueSkin'));
    if (settingsTab === 'table') drawSkinPreview(s);
  };
  const close = () => { $('settings').hidden = true; };
  $('set-close').onclick = close;
  $('settings').addEventListener('click', (e) => { if (e.target.id === 'settings') close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('settings').hidden) close(); });
  return { open() { $('settings').hidden = false; render(); showTab(settingsTab); } };
}

function renderEquipment(hostId, kind, skins, selected, pick) {
  const host = $(hostId);
  host.textContent = '';
  const owned = loadUnlocks();
  for (const skin of skins) {
    const locked = skin.unlock && !owned.includes(skin.unlock);
    const button = el('button', 'equipment-card' + (locked ? ' locked' : ''));
    button.type = 'button';
    button.setAttribute('aria-label', `${kind === 'ball' ? 'Bolas' : 'Taco'}: ${skin.name}`);
    button.setAttribute('aria-pressed', String(skin.id === selected));
    const preview = el('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    preview.width = Math.round(140 * dpr); preview.height = Math.round(50 * dpr);
    preview.setAttribute('aria-hidden', 'true');
    drawEquipmentPreview(preview, kind, skin.id);
    button.append(preview, el('b', '', (locked ? '🔒 ' : '') + skin.name), el('span', '', skin.description));
    if (locked) { button.disabled = true; button.title = isCrateUnlock(skin.unlock) ? 'Sale en las cajas de premio' : 'Se consigue en el modo carrera'; } else button.onclick = () => pick(skin.id);
    host.appendChild(button);
  }
}

const TAU = Math.PI * 2;
const shadeHex = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const previewImgs = new Map();
/** Mesa en miniatura con la skin, las bolas y el taco elegidos. */
function drawSkinPreview(s) {
  const cv = $('set-preview'), k = data.skins.find((x) => x.id === s.skin) || data.skins[0];
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5), W = cv.clientWidth || 480, H = cv.clientHeight || 240;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const rail = k.rail || '#5a3418', tw = Math.min(W - 16, (H - 16) * 2), th = tw / 2;
  const x0 = (W - tw) / 2, y0 = (H - th) / 2, b = th * 0.085;
  const wood = c.createLinearGradient(0, y0, 0, y0 + th);
  wood.addColorStop(0, shadeHex(rail, 1.45)); wood.addColorStop(.5, rail); wood.addColorStop(1, shadeHex(rail, .7));
  c.fillStyle = wood; c.beginPath(); c.roundRect(x0, y0, tw, th, b * .9); c.fill();
  const cx = x0 + b, cy = y0 + b, cw = tw - 2 * b, ch = th - 2 * b;
  const finish = () => {
    const cloth = k.cloth || '#1c4a32', cu = b * .45;
    c.save(); c.beginPath(); c.rect(cx, cy, cw, ch); c.clip();
    const lamp = c.createRadialGradient(cx + cw / 2, cy + ch / 2, 0, cx + cw / 2, cy + ch / 2, cw * .6);
    lamp.addColorStop(0, 'rgba(255,255,220,.10)'); lamp.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = lamp; c.fillRect(cx, cy, cw, ch);
    c.fillStyle = k.image ? '#1d3a2a' : shadeHex(cloth, .8);
    c.fillRect(cx, cy, cw, cu); c.fillRect(cx, cy + ch - cu, cw, cu); c.fillRect(cx, cy, cu, ch); c.fillRect(cx + cw - cu, cy, cu, ch);
    c.restore();
    const pr = b * .62;
    c.fillStyle = '#050505';
    for (const [px, py] of [[cx, cy], [cx + cw / 2, cy - pr * .25], [cx + cw, cy], [cx, cy + ch], [cx + cw / 2, cy + ch + pr * .25], [cx + cw, cy + ch]]) {
      c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill();
    }
    const balls = el('canvas'); balls.width = 280; balls.height = 100;
    drawEquipmentPreview(balls, 'ball', s.ballSkin);
    const bw = cw * .34; c.drawImage(balls, cx + cw * .56, cy + ch * .3, bw, bw * 50 / 140);
    const cue = el('canvas'); cue.width = 280; cue.height = 100;
    drawEquipmentPreview(cue, 'cue', s.cueSkin);
    c.save(); c.translate(cx + cw * .06, cy + ch * .66); c.rotate(-.12);
    c.drawImage(cue, 0, 0, cw * .5, cw * .5 * 50 / 140); c.restore();
  };
  if (k.image) {
    let img = previewImgs.get(k.image);
    const paint = () => {
      const r = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      c.save(); c.beginPath(); c.rect(cx, cy, cw, ch); c.clip();
      c.drawImage(img, cx + (cw - img.naturalWidth * r) / 2, cy + (ch - img.naturalHeight * r) / 2, img.naturalWidth * r, img.naturalHeight * r);
      c.fillStyle = `rgba(8,40,22,${k.overlay ?? .2})`; c.fillRect(cx, cy, cw, ch); c.restore();
      finish();
    };
    if (!img) { img = new Image(); img.src = k.image; previewImgs.set(k.image, img); }
    if (img.complete && img.naturalWidth) paint();
    else { c.fillStyle = '#1c4a32'; c.fillRect(cx, cy, cw, ch); finish(); img.onload = () => { if (s.skin === k.id) drawSkinPreview(s); }; }
  } else {
    c.fillStyle = k.cloth; c.fillRect(cx, cy, cw, ch); finish();
  }
  $('skin-name').textContent = k.name;
  const cr = $('skin-credit'); cr.textContent = '';
  if (k.credit) cr.append(`Foto: ${k.credit.author} · ${k.credit.license} · `, link(k.credit.source, 'fuente'));
}

function renderSkins(s, pick) {
  const host = $('set-skins');
  host.textContent = '';
  const groups = new Map();
  for (const k of data.skins) {
    const g = k.category ? k.category.charAt(0).toUpperCase() + k.category.slice(1) : 'Colores';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(k);
  }
  for (const [g, list] of groups) {
    host.appendChild(el('h3', 'set-h', g));
    const row = el('div', 'skin-grid');
    const owned = loadUnlocks();
    for (const k of list) {
      const locked = k.unlock && !owned.includes(k.unlock);
      const b = el('button', 'skin' + (s.skin === k.id ? ' sel' : '') + (locked ? ' locked' : ''));
      b.type = 'button';
      b.title = k.name;
      b.setAttribute('aria-pressed', String(s.skin === k.id));
      const th = el('span', 'thumb');
      if (k.image) th.style.backgroundImage = `url("${k.image}")`;
      else th.style.background = `radial-gradient(circle at 50% 40%, ${shadeHex(k.cloth, 1.25)}, ${k.cloth} 55%, ${shadeHex(k.cloth, .7)})`;
      th.style.borderColor = k.rail || '#5a3418';
      b.append(th, el('span', 'sn', (locked ? '🔒 ' : '') + k.name));
      if (locked) { b.disabled = true; b.title = isCrateUnlock(k.unlock) ? 'Sale en las cajas de premio' : 'Tienda del modo carrera'; } else b.onclick = () => pick(k.id);
      row.appendChild(b);
    }
    host.appendChild(row);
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
let hudCache = { raw: null, pal: null };
const hudPal = () => {
  const raw = localStorage.getItem(KEY);
  if (raw !== hudCache.raw) hudCache = { raw, pal: ballSkinFor(loadSettings().ballSkin).palette };
  return hudCache.pal;
};
function miniBall(mode, b, next) {
  const pal = hudPal();
  const m = el('span', 'mini');
  if (b.kind.t === 'pool') {
    const n = b.kind.n;
    m.style.setProperty('--c', pal ? pal.pool[n > 8 ? n - 8 : n] : poolBallColor(n));
    if (n > 8) m.classList.add('stripe');
    if (n === 8) m.classList.add('dark');
    m.textContent = String(n);
  } else {
    m.classList.add('sn');
    m.style.setProperty('--c', b.kind.t === 'red' ? (pal?.red || '#c8141c') : (pal?.snooker[b.kind.c] || snookerBallColor(b.kind.c)));
  }
  if (next) m.classList.add('next');
  return m;
}

export function updateHUD(gs) {
  $('hud').hidden = false;
  const isS = gs.isScored;
  for (let i = 0; i < 2; i++) {
    const p = gs.players[i];
    const c = $('p' + i);
    c.textContent = '';
    c.classList.toggle('active', gs.current === i && !gs.frameOver);
    c.appendChild(el('div', 'nm', p.name + (p.isCPU ? '' : '')));
    if (isS) {
      c.appendChild(el('div', 'sc', String(p.score)));
      c.appendChild(el('div', 'sub', `${gs.isSnooker ? 'Frames' : 'Partidas'}: ${p.framesWon} · Mejor tacada: ${p.highestBreak}`));
    } else {
      c.appendChild(el('div', 'sc', String(p.framesWon)));
      if (gs.mode !== 'nineBall' && gs.mode !== 'bolinho') {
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
  if (gs.mode === 'sinuca') {
    const on = gs.ball(gs.sinucaOnBall());
    const row = el('div', 'balls');
    line([document.createTextNode('Turno: '), el('b', '', cur.name), document.createTextNode(gs.sinucaState === 'free' ? ' · tiro libre' : gs.sinucaState === 'mustOn' ? ' · a la bola de la vez' : ' · bola de la vez:')]);
    if (on) row.appendChild(miniBall(gs.mode, on, true));
    row.appendChild(el('span', 'sub', ` Tacada ${gs.currentBreak}`));
    mid.appendChild(row);
  } else if (gs.mode === 'pyramid') {
    line([document.createTextNode('Turno: '), el('b', '', cur.name)]);
    line([document.createTextNode(`A 8 bolas · Tacada ${gs.currentBreak}`)]);
  } else if (gs.mode === 'points8') {
    line([document.createTextNode('Turno: '), el('b', '', cur.name)]);
    line([document.createTextNode(`Tacada ${gs.currentBreak} · Quedan ${gs.points8Remaining()} pts`)]);
  } else if (isS) {
    const on = gs.freeBall ? 'Bola libre'
      : gs.snookerPhase.kind === 'red' ? 'Roja' : gs.snookerPhase.kind === 'colour' ? 'Color'
        : ['', '', 'Amarilla', 'Verde', 'Marrón', 'Azul', 'Rosa', 'Negra'][gs.snookerPhase.colour];
    line([document.createTextNode('Turno: '), el('b', '', cur.name), document.createTextNode(` · en juego: ${on}`)]);
    line([document.createTextNode(`Tacada ${gs.currentBreak} · Quedan ${gs.snookerPointsRemaining} pts`)]);
  } else {
    line([document.createTextNode('Turno: '), el('b', '', cur.name)]);
    if (gs.mode === 'nineBall' || gs.mode === 'bolinho') {
      const row = el('div', 'balls');
      const low = Math.min(...gs.objectBallsOnTable.map((b) => b.id), 99);
      for (const b of gs.objectBallsOnTable) row.appendChild(miniBall(gs.mode, b, gs.mode === 'nineBall' && b.id === low));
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
