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
    case 'peer-unavailable': return 'No hay ninguna sala con ese código.';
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
        p.on('open', () => resolve());
        p.on('error', (err) => {
          if (peer !== p) return;
          if (!p.open) { p.destroy(); reject(err); } else if (!conn) handlers.close(errorText(err));
        });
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

/** Entra en la sala de otro jugador. */
export async function join(code) {
  await loadLib();
  close();
  const id = PREFIX + code.trim().toUpperCase();
  await new Promise((resolve, reject) => {
    const p = new window.Peer(peerOptions());
    peer = p;
    let done = false;
    const fail = (e) => { if (!done) { done = true; p.destroy(); reject(e); } };
    const timer = setTimeout(() => fail(new Error('El anfitrión no responde.')), 15000);
    p.on('error', (err) => { clearTimeout(timer); fail(new Error(errorText(err))); });
    p.on('open', () => {
      const c = p.connect(id, { reliable: true });
      c.on('open', () => { clearTimeout(timer); done = true; attach(c); resolve(); });
    });
  });
}

export function close() {
  const c = conn, p = peer;
  conn = null; peer = null;
  try { if (c) c.close(); } catch { /* */ }
  try { if (p) p.destroy(); } catch { /* */ }
}
