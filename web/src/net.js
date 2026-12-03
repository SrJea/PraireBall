// Multijugador online entre dos navegadores: WebRTC con PeerJS (web/vendor/peerjs.min.js, MIT).
// El servidor público de PeerJS solo presenta a los dos jugadores; la partida va directa entre ellos.
// Para pruebas locales: ?peerhost=localhost&peerport=9000 usa un servidor `peer` propio.

const PREFIX = 'praireball-v1-';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let peer = null, conn = null;
const handlers = { message: () => {}, close: () => {} };

function loadLib() {
  if (window.Peer) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/peerjs.min.js', import.meta.url).href;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('No se pudo cargar el módulo de red'));
    document.head.appendChild(s);
  });
}

function peerOptions() {
  const q = new URLSearchParams(location.search);
  const host = q.get('peerhost');
  const o = { debug: 0 };
  if (host) Object.assign(o, { host, port: Number(q.get('peerport')) || 9000, path: '/', secure: q.get('peersecure') === '1' });
  return o;
}

const errorText = (err) => {
  switch (err && err.type) {
    case 'peer-unavailable': return 'No hay ninguna sala con ese código (o el anfitrión ha cerrado o bloqueado la pantalla).';
    case 'timeout': return 'El servidor de salas no responde. Prueba otra vez en unos segundos.';
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed': return 'No se pudo conectar con el servidor de salas. Revisa la conexión.';
    case 'browser-incompatible': return 'Este navegador no permite partidas online.';
    default: return 'Error de conexión' + (err && err.type ? ` (${err.type})` : '') + '.';
  }
};

function attach(c) {
  conn = c;
  c.on('data', (d) => { try { handlers.message(typeof d === 'string' ? JSON.parse(d) : d); } catch (e) { console.warn(e); } });
  c.on('close', () => { if (conn === c) { conn = null; handlers.close(); } });
  c.on('error', () => { if (conn === c) { conn = null; handlers.close(); } });
}

/** Solo para pruebas. */
export const _peer = () => peer;
export function onMessage(fn) { handlers.message = fn; }
export function onClose(fn) { handlers.close = fn; }
export const connected = () => !!(conn && conn.open);

export function send(msg) {
  if (conn && conn.open) conn.send(JSON.stringify(msg));
}

/** Crea una sala. Devuelve el código; `onGuest` se llama cuando entra el rival. */
export async function host(onGuest) {
  await loadLib();
  close();
  for (let attempt = 0; attempt < 4; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    try {
      await new Promise((resolve, reject) => {
        const p = new window.Peer(PREFIX + code, peerOptions());
        peer = p;
        const timer = setTimeout(() => { if (!p.open) { p.destroy(); reject({ type: 'timeout' }); } }, 12000);
        p.on('open', () => { clearTimeout(timer); resolve(); });
        p.on('error', (err) => {
          if (peer !== p) return;
          clearTimeout(timer);
          if (!p.open && !p.disconnected) { p.destroy(); reject(err); return; }
          // Errores de red con la sala ya creada: se reintenta al volver (ver keepAlive).
          if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err && err.type)) return;
          if (!conn) handlers.close(errorText(err));
        });
        // En el móvil, al cambiar de app para pasar el código se corta la conexión con el
        // servidor de salas: se recupera sola con el mismo código.
        p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => keepAlive(), 800); });
        p.on('connection', (c) => {
          if (conn) { c.on('open', () => c.close()); return; }
          c.on('open', () => { attach(c); onGuest(); });
        });
      });
      return code;
    } catch (err) {
      if (err && err.type === 'unavailable-id') continue;
      throw new Error(errorText(err));
    }
  }
  throw new Error('No se pudo crear la sala. Prueba otra vez.');
}

function keepAlive() {
  const p = peer;
  if (p && !p.destroyed && p.disconnected) { try { p.reconnect(); } catch { /* */ } }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAlive(); });
window.addEventListener('online', keepAlive);

/** Entra en la sala de otro jugador. Reintenta un par de veces por si el anfitrión se está reconectando. */
export async function join(code, onRetry) {
  await loadLib();
  close();
  const id = PREFIX + code.trim().toUpperCase();
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) { onRetry?.(attempt); await new Promise((r) => setTimeout(r, 2500)); }
    try {
      await joinOnce(id);
      return;
    } catch (e) {
      lastErr = e;
      if (e.type !== 'peer-unavailable') break;
    }
  }
  throw new Error(lastErr && lastErr.type ? errorText(lastErr) : (lastErr && lastErr.message) || 'No se pudo conectar.');
}

function joinOnce(id) {
  return new Promise((resolve, reject) => {
    const p = new window.Peer(peerOptions());
    peer = p;
    let done = false, opened = false;
    const fail = (e) => { if (!done) { done = true; clearTimeout(timer); p.destroy(); if (peer === p) peer = null; reject(e); } };
    // Sin respuesta: o el servidor de salas no contesta o la conexión directa no se puede establecer.
    const timer = setTimeout(() => fail(opened
      ? new Error('No se pudo conectar con el anfitrión. Si estáis en redes distintas (datos móviles, wifi de empresa), probad los dos en la misma wifi.')
      : { type: 'timeout' }), 20000);
    p.on('error', (err) => fail(err));
    p.on('open', () => {
      opened = true;
      const c = p.connect(id, { reliable: true });
      c.on('open', () => { if (done) return; done = true; clearTimeout(timer); attach(c); resolve(); });
      c.on('error', (err) => fail(err));
    });
  });
}

export function close() {
  const c = conn, p = peer;
  conn = null; peer = null;
  try { if (c) c.close(); } catch { /* */ }
  try { if (p) p.destroy(); } catch { /* */ }
}
