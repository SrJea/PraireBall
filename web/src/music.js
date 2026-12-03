// Música del menú: lista de temas de ascensor de Pixabay (licencia de contenido de Pixabay,
// uso libre en juegos y apps). Solo suena fuera de la partida; cada visita empieza por un tema al azar.
const BASE = new URL('../assets/music/', import.meta.url).href;
export const TRACKS = [
  { file: 'hitslab-lounge-jazz-elevator.mp3', title: 'Lounge Jazz Elevator Music', author: 'HitsLab', id: 324902 },
  { file: 'mondamusic-lounge-jazz-elevator.mp3', title: 'Lounge Jazz Elevator Music', author: 'MondaMusic', id: 542553 },
  { file: 'the-mountain-elevator.mp3', title: 'Elevator Music', author: 'The_Mountain', id: 628386 },
  { file: 'alex-morgan-elevator-on-hold.mp3', title: 'Elevator Music On Hold', author: 'Alex Morgan', id: 583285 },
];
export const MUSIC_SOURCE = 'https://pixabay.com/es/music/search/ascensor/';

const VOLUME = 0.32;
let audio = null, enabled = true, inLobby = true, fade = null;
let idx = Math.floor(Math.random() * TRACKS.length);

function el() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.volume = 0;
    audio.src = BASE + TRACKS[idx].file;
    // Al acabar un tema pasa al siguiente.
    audio.addEventListener('ended', () => {
      idx = (idx + 1) % TRACKS.length;
      audio.src = BASE + TRACKS[idx].file;
      if (enabled && inLobby) audio.play().catch(() => {});
    });
  }
  return audio;
}

function fadeTo(target, ms, then) {
  const a = el();
  clearInterval(fade);
  const from = a.volume, t0 = performance.now();
  fade = setInterval(() => {
    const u = Math.min(1, (performance.now() - t0) / ms);
    a.volume = from + (target - from) * u;
    if (u >= 1) { clearInterval(fade); fade = null; then?.(); }
  }, 40);
}

function update() {
  const want = enabled && inLobby && !document.hidden;
  const a = el();
  if (want) {
    if (a.paused) {
      const p = a.play();
      if (p && p.catch) p.catch(() => { /* el navegador espera a que el usuario toque la pantalla */ });
    }
    fadeTo(VOLUME, 900);
  } else if (!a.paused) {
    fadeTo(0, 500, () => a.pause());
  }
}

export function setMusicEnabled(on) { enabled = !!on; update(); }
export function setLobby(on) { inLobby = !!on; update(); }

// Los navegadores no dejan reproducir sonido hasta el primer toque.
const kick = () => { if (enabled && inLobby && (!audio || audio.paused)) update(); };
document.addEventListener('pointerdown', kick, { passive: true });
document.addEventListener('keydown', kick);
document.addEventListener('visibilitychange', update);
