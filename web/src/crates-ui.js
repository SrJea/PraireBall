// Pantalla de cajas de premio: contador por tipo, apertura con animación y colección.
import * as K from './crates.js';
import { loadCareer, saveCareer, fmtMoney } from './career.js';
import { el, loadSettings, saveSettings } from './ui.js';
import { drawEquipmentPreview } from './equipment-art.js';
import { data } from './data.js';
import * as Sound from './audio.js';

const $ = (id) => document.getElementById(id);
let hooks = {};

function tableSkin(id) { return data.skins.find((k) => k.id === id); }

/** Miniatura del objeto: canvas para bolas y taco, círculo de tapete para mesas. */
function preview(item, big = false) {
  if (item.kind === 'table') {
    const k = tableSkin(item.skin) || { cloth: '#555', rail: '#222' };
    const th = el('span', 'crate-cloth' + (big ? ' big' : ''));
    th.style.background = `radial-gradient(circle at 50% 40%, ${k.cloth}cc, ${k.cloth} 60%)`;
    th.style.borderColor = k.rail;
    return th;
  }
  const c = el('canvas', big ? 'big' : '');
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  c.width = Math.round((big ? 210 : 112) * dpr); c.height = Math.round((big ? 75 : 40) * dpr);
  drawEquipmentPreview(c, item.kind, item.skin);
  return c;
}

export function refreshBadge() {
  const n = K.crateCount();
  const b = $('crate-badge');
  b.textContent = n ? String(n) : '';
  b.hidden = !n;
}

function render() {
  const c = K.loadCrates();
  const row = $('crate-row');
  row.textContent = '';
  for (const t of K.CRATE_TYPES) {
    const card = el('div', 'crate-card' + (c[t] ? '' : ' empty'));
    card.style.setProperty('--cc', K.CRATES[t].color);
    const box = el('span', 'crate-box', '🎁');
    const btn = el('button', 'primary', 'Abrir');
    btn.type = 'button';
    btn.disabled = !c[t];
    btn.onclick = () => openOne(t);
    card.append(box, el('b', '', K.CRATES[t].name), el('span', 'crate-n', `× ${c[t]}`), btn);
    row.appendChild(card);
  }
  const owned = K.ownedCrateItems().map((i) => i.id);
  $('crate-progress').textContent = `Colección: ${owned.length} de ${K.CRATE_ITEMS.length}`;
  const grid = $('crate-items');
  grid.textContent = '';
  for (const it of K.CRATE_ITEMS) {
    const has = owned.includes(it.id);
    const cell = el('div', 'crate-item' + (has ? '' : ' locked'));
    cell.style.setProperty('--rc', K.RARITIES[it.rarity].color);
    cell.append(preview(it), el('b', '', has ? it.name : '???'), el('span', '', K.RARITIES[it.rarity].name));
    grid.appendChild(cell);
  }
  refreshBadge();
}

function equip(item) {
  const s = loadSettings();
  if (item.kind === 'ball') s.ballSkin = item.skin;
  else if (item.kind === 'cue') s.cueSkin = item.skin;
  else s.skin = item.skin;
  saveSettings(s);
  hooks.onEquip?.(s);
}

function openOne(type) {
  const res = K.openCrate(type);
  if (!res) return;
  const ov = $('crate-open');
  const stage = $('crate-stage');
  stage.textContent = '';
  stage.style.setProperty('--cc', K.CRATES[type].color);
  const box = el('div', 'crate-big shaking', '🎁');
  stage.appendChild(box);
  $('crate-actions').hidden = true;
  ov.hidden = false;
  Sound.soundChime?.(0);
  setTimeout(() => {
    stage.textContent = '';
    const card = el('div', 'crate-reveal');
    if (res.item) {
      const r = K.RARITIES[res.item.rarity];
      card.style.setProperty('--rc', r.color);
      card.append(el('span', 'crate-rar', r.name), preview(res.item, true), el('b', '', res.item.name));
      $('crate-equip').hidden = false;
      $('crate-equip').onclick = () => { equip(res.item); close(); };
      if (res.item.rarity === 'epic' || res.item.rarity === 'legendary') Sound.soundApplause?.();
    } else {
      // Colección completa: se convierte en dinero para la carrera.
      const st = loadCareer();
      if (st) { st.money += res.refund; saveCareer(st); }
      card.style.setProperty('--rc', K.CRATES[type].color);
      card.append(el('span', 'crate-rar', 'Colección completa'),
        el('b', '', st ? `+${fmtMoney(res.refund)} para la carrera` : 'Ya tienes todos los objetos'));
      $('crate-equip').hidden = true;
    }
    stage.appendChild(card);
    $('crate-actions').hidden = false;
    render();
  }, 1300);
  const close = () => { ov.hidden = true; };
  $('crate-ok').onclick = close;
}

let toastTimer = null;
function crateToast(type, reason) {
  const t = $('crate-toast');
  t.textContent = '';
  t.style.setProperty('--cc', K.CRATES[type].color);
  t.append(el('span', '', '🎁'), el('b', '', K.CRATES[type].name), el('span', 'why', reason));
  t.hidden = false;
  t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
  if (!$('crates').hidden) render(); else refreshBadge();
}

export function initCrates(h = {}) {
  hooks = h;
  K.onCrate(crateToast);
  $('btn-crates').onclick = () => { render(); $('crates').hidden = false; };
  $('crates-close').onclick = () => { $('crates').hidden = true; };
  $('crates').addEventListener('click', (e) => { if (e.target.id === 'crates') $('crates').hidden = true; });
  refreshBadge();
}

/** Premio de partida suelta: rápida contra la CPU (a veces) u online (siempre bronce). */
export function quickWin({ online = false } = {}) {
  if (online) K.addCrate('bronze', 'Victoria online');
  else if (Math.random() < 0.3) K.addCrate('bronze', 'Victoria contra la CPU');
}
