// Pantalla Online: crear sala (código de 5 letras) o unirse a una.
import * as Net from './net.js';
import { MODES } from './game-state.js';
import { seg, loadMenuState, renderRules } from './ui.js';

const $ = (id) => document.getElementById(id);
const KEY = 'praireball.online.v1';
const MODE_IDS = ['eightBall', 'nineBall', 'heyball', 'points8', 'sinuquinha', 'bolinho', 'sinuca', 'pyramid', 'snooker6', 'snooker15'];
let hooks = null;
let st = null;

function load() {
  try { return { mode: 'eightBall', name: loadMenuState().name0 || 'Jugador', ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { mode: 'eightBall', name: 'Jugador' }; }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* */ } };
const myName = () => (st.name || '').trim().slice(0, 14) || 'Jugador';

function status(text, err = false) {
  const s = $('ol-status');
  s.textContent = text || '';
  s.classList.toggle('err', !!err);
}
function busy(on) {
  for (const id of ['ol-host', 'ol-join']) $(id).disabled = on;
}

/**
 * hooks.onHostReady(mode, myName) → el anfitrión arranca la partida cuando entra el rival.
 * hooks.onGuestReady(myName) → el invitado espera el mensaje de inicio.
 */
export function initOnline(h) {
  hooks = h;
  st = load();
  $('go-online').onclick = () => openOnline();
  $('ol-back').onclick = () => { Net.close(); resetHost(); $('online').hidden = true; $('menu').hidden = false; hooks.onBack?.(); };
  $('ol-name').oninput = () => { st.name = $('ol-name').value; save(); };
  $('ol-join-code').oninput = (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); };
  $('ol-join-code').onkeydown = (e) => { if (e.key === 'Enter') joinRoom(); };
  $('ol-host').onclick = hostRoom;
  $('ol-join').onclick = joinRoom;
  $('ol-cancel').onclick = () => { Net.close(); resetHost(); status(''); };
  $('ol-copy').onclick = async () => {
    const url = `${location.origin}${location.pathname}?sala=${$('ol-code-val').textContent}`;
    try { await navigator.clipboard.writeText(url); status('Enlace copiado. Pásaselo a tu rival.'); }
    catch { status(url); }
  };
  // Enlace de invitación: ?sala=CODIGO abre la pantalla y entra directamente.
  const code = new URLSearchParams(location.search).get('sala');
  if (code) {
    openOnline();
    $('ol-join-code').value = code.toUpperCase().slice(0, 5);
    history.replaceState(null, '', location.pathname);
  }
}

export function openOnline() {
  $('menu').hidden = true;
  $('online').hidden = false;
  $('ol-name').value = st.name;
  const rules = () => renderRules($('ol-rules'), st.mode, () => st.rules, (r) => { st.rules = r; save(); });
  seg($('ol-mode'), MODE_IDS.map((m) => [m, MODES[m].title]), st.mode, (v) => { st.mode = v; save(); rules(); });
  rules();
  status('');
}

function resetHost() {
  $('ol-code').hidden = true;
  $('ol-host').hidden = false;
  busy(false);
}

async function hostRoom() {
  busy(true);
  status('Creando sala…');
  try {
    const code = await Net.host(() => {
      status('Rival conectado. Empezando…');
      hooks.onHostReady(st.mode, myName(), MODES[st.mode].isSnooker || MODES[st.mode].fixedRules || st.mode === 'pyramid' ? null : st.rules);
    });
    $('ol-code-val').textContent = code;
    $('ol-code').hidden = false;
    $('ol-host').hidden = true;
    status('');
  } catch (e) {
    busy(false);
    status(e.message, true);
  }
}

async function joinRoom() {
  const code = $('ol-join-code').value.trim();
  if (code.length !== 5) { status('El código tiene 5 caracteres.', true); return; }
  busy(true);
  status('Conectando…');
  try {
    await Net.join(code, (n) => status('La sala no responde, reintentando…'));
    status('Conectado. Esperando al anfitrión…');
    hooks.onGuestReady(myName());
  } catch (e) {
    status(e.message, true);
  } finally {
    busy(false);
  }
}

/** Al volver de una partida online. */
export function backToOnline(msg) {
  resetHost();
  $('online').hidden = false;
  status(msg || '');
}
