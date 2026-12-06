// Carga de skins y plantel de CPU (assets/*.json) con precarga de imágenes.
import { CLASSIC_SKIN } from './renderer.js';

export const data = { skins: [CLASSIC_SKIN], roster: [], disclaimer: '', images: new Map() };

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r.json();
}

export async function loadData() {
  try {
    const j = await getJSON('assets/skins.json');
    if (Array.isArray(j.skins) && j.skins.length) data.skins = j.skins;
  } catch (e) { console.warn('skins.json no disponible', e); }
  try {
    const j = await getJSON('assets/roster.json');
    data.roster = j.players || [];
    data.disclaimer = j.disclaimer || '';
  } catch (e) { console.warn('roster.json no disponible', e); }
  await Promise.all(data.skins.filter((s) => s.image).map((s) => new Promise((res) => {
    const img = new Image();
    img.onload = () => { data.images.set(s.id, img); res(); };
    img.onerror = () => { console.warn('no se pudo cargar', s.image); res(); };
    img.src = s.image;
  })));
}

/** Skin efectiva: si la imagen no cargó, vuelve al verde clásico. */
export function resolveSkin(id) {
  const s = data.skins.find((k) => k.id === id) || data.skins[0];
  if (s.image && !data.images.has(s.id)) return { skin: data.skins.find((k) => k.cloth) || CLASSIC_SKIN, img: null };
  return { skin: s, img: s.image ? data.images.get(s.id) : null };
}

export function rosterFor(mode) {
  const ok = mode === 'snooker15' || mode === 'snooker6' ? ['snooker', 'all']
    : mode === 'sinuca' || mode === 'pyramid' ? ['snooker', 'pool', 'all']
    : mode === 'heyball' ? ['heyball', 'pool', 'all'] : ['pool', 'all'];
  return data.roster.filter((p) => ok.includes(p.discipline));
}
export const LEVEL_NAMES = { easy: 'Fácil', medium: 'Media', hard: 'Difícil', pro: 'Pro' };
