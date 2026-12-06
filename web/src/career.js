// Modo carrera: circuito, calendario, cuadros, ranking, premios, patrocinadores y noticias.
// Lógica pura y serializable (JSON): sin DOM, para poder probarla en node.

import { addCrate, crateForResult, CRATES } from './crates.js';

export const CAREER_KEY = 'praireball.career.v1';
export const UNLOCKS_KEY = 'praireball.unlocks.v1';

export const TIERS = {
  challenger: { name: 'Challenger', mult: 1 },
  open: { name: 'Open', mult: 2 },
  major: { name: 'Major', mult: 4 },
  world: { name: 'Mundial', mult: 8 },
  finals: { name: 'Finales del Tour', mult: 3 },
};
const BASE_POINTS = { W: 1000, F: 600, SF: 360, QF: 180, R16: 90, Q: 0, RET: 0 };
const BASE_PRIZE = { W: 5000, F: 2500, SF: 1200, QF: 600, R16: 300, Q: 0, RET: 0 };
export const REACHED_NAMES = { W: 'Campeón', F: 'Finalista', SF: 'Semifinal', QF: 'Cuartos', R16: 'Octavos', Q: 'Previa', RET: 'Retirado' };

export const CALENDARS = {
  pool: [
    { id: 'pradera', name: 'Abierto de la Pradera', mode: 'eightBall', tier: 'challenger', size: 16, city: 'Valladolid' },
    { id: 'primavera9', name: 'Copa 9 Bolas de Primavera', mode: 'nineBall', tier: 'open', size: 16, city: 'Lisboa' },
    { id: 'heymasters', name: 'Masters de Heyball', mode: 'heyball', tier: 'open', size: 16, city: 'Qingdao' },
    { id: 'clasico8', name: 'Clásico del 8', mode: 'eightBall', tier: 'major', size: 16, city: 'Las Vegas' },
    { id: 'desafio9', name: 'Desafío Nueve', mode: 'nineBall', tier: 'challenger', size: 16, city: 'Manila' },
    { id: 'otono', name: 'Gran Premio de Otoño', mode: 'eightBall', tier: 'open', size: 16, city: 'Viena' },
    { id: 'heycopa', name: 'Gran Copa de Heyball', mode: 'heyball', tier: 'major', size: 16, city: 'Shanghái' },
    { id: 'mundial9', name: 'Campeonato del Mundo', mode: 'nineBall', tier: 'world', size: 16, city: 'Doha' },
    { id: 'finales', name: 'Finales del Tour', mode: 'eightBall', tier: 'finals', size: 8, city: 'Londres' },
  ],
  snooker: [
    { id: 'madriguera', name: 'Clásico de la Madriguera', mode: 'snooker6', tier: 'challenger', size: 16, city: 'Sheffield' },
    { id: 'altas', name: 'Open de las Tierras Altas', mode: 'snooker6', tier: 'open', size: 16, city: 'Glasgow' },
    { id: 'norte', name: 'Trofeo del Norte', mode: 'snooker6', tier: 'open', size: 16, city: 'Leeds' },
    { id: 'masters', name: 'Masters de Invierno', mode: 'snooker15', tier: 'major', size: 16, city: 'Londres' },
    { id: 'seisrojas', name: 'Copa de las Seis Rojas', mode: 'snooker6', tier: 'challenger', size: 16, city: 'Bangkok' },
    { id: 'dorado', name: 'Gran Premio Dorado', mode: 'snooker6', tier: 'open', size: 16, city: 'Berlín' },
    { id: 'internacional', name: 'Campeonato Internacional', mode: 'snooker15', tier: 'major', size: 16, city: 'Pekín' },
    { id: 'mundial', name: 'Campeonato del Mundo', mode: 'snooker15', tier: 'world', size: 16, city: 'Sheffield' },
    { id: 'finales', name: 'Finales del Tour', mode: 'snooker6', tier: 'finals', size: 8, city: 'Manchester' },
  ],
};

export const LENGTHS = { short: 'Corta', normal: 'Normal', long: 'Larga' };
const RACE = { short: [1, 1, 1, 2], normal: [1, 2, 2, 3], long: [2, 3, 3, 4] };

export const SPONSORS = [
  { id: 'tiza', name: 'Tizas Pradera', perWin: 400, goal: { type: 'semis', n: 2 }, bonus: 8000 },
  { id: 'topo', name: 'Bebidas Topo', perWin: 250, goal: { type: 'rank', n: 16 }, bonus: 15000 },
  { id: 'madriguera', name: 'Seguros Madriguera', perWin: 150, goal: { type: 'title', n: 1 }, bonus: 25000 },
];
export function goalText(g) {
  if (g.type === 'semis') return `Llegar a ${g.n} semifinales`;
  if (g.type === 'rank') return `Acabar la temporada entre los ${g.n} primeros`;
  return g.n === 1 ? 'Ganar un torneo' : `Ganar ${g.n} torneos`;
}

// Tienda: objetos exclusivos que se desbloquean para todo el juego.
export const SHOP = [
  { id: 'cue:cobra', kind: 'cue', skin: 'cobra', name: 'Taco Cobra', price: 15000 },
  { id: 'ball:galaxy', kind: 'ball', skin: 'galaxy', name: 'Bolas Galaxia', price: 25000 },
  { id: 'table:terciopelo-real', kind: 'table', skin: 'terciopelo-real', name: 'Mesa Terciopelo real', price: 40000 },
];
// Trofeos que desbloquean equipo.
export const TROPHY_UNLOCKS = { world: 'ball:gold', finals: 'cue:champion' };

const FIRST = ['Tomás', 'Iker', 'Lars', 'Mateo', 'Yusuf', 'Kenji', 'Rafa', 'Oliver', 'Bruno', 'Nico', 'Hugo', 'Andrés', 'Samir', 'Piotr', 'Dario', 'Callum', 'Jonas', 'Felipe', 'Ruan', 'Aleks', 'Luca', 'Marco', 'Ivo', 'Tariq', 'Wen', 'Diego', 'Elias', 'Joel'];
const LAST = ['Ribera', 'Varga', 'Lindqvist', 'Okafor', 'Takeda', 'Moreau', 'Kowalczyk', 'Brennan', 'Castell', 'Duarte', 'Haugen', 'Petrov', 'Salgado', 'Novak', 'Ferreira', 'McAllan', 'Vos', 'Quintero', 'Aydin', 'Larsen', 'Bianchi', 'Esposito', 'Zhou', 'Mbeki', 'Navarro', 'Olsen', 'Pacheco', 'Roux'];
const FLAGS = ['🇪🇸', '🇬🇧', '🇺🇸', '🇩🇪', '🇫🇷', '🇮🇹', '🇵🇱', '🇳🇱', '🇧🇪', '🇳🇴', '🇸🇪', '🇵🇹', '🇲🇽', '🇦🇷', '🇨🇳', '🇯🇵', '🇵🇭', '🇹🇭', '🇮🇪', '🇦🇺', '🇹🇷', '🇿🇦'];
const NICKS = ['El Metódico', 'Mano de Seda', 'El Relámpago', 'La Muralla', 'El Calculador', 'Tiza Fina', 'El Zurdo', 'El Silencioso', null, null, null, null];

// ---------- Azar reproducible ----------
function rng(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}
const pick = (state, arr) => arr[Math.floor(rng(state) * arr.length)];

// ---------- Fuerza de juego ----------
const LEVEL_RATING = { easy: 1300, medium: 1500, hard: 1700, pro: 1880 };
const NOISE_CURVE = [[1250, 1.8], [1300, 1.6], [1500, 0.7], [1700, 0.32], [1900, 0.18], [2000, 0.15]];
export function noiseFor(rating) {
  for (let i = 1; i < NOISE_CURVE.length; i++) {
    const [r0, n0] = NOISE_CURVE[i - 1], [r1, n1] = NOISE_CURVE[i];
    if (rating <= r1) return n0 + (n1 - n0) * Math.max(0, (rating - r0) / (r1 - r0));
  }
  return NOISE_CURVE[NOISE_CURVE.length - 1][1];
}
const levelFor = (r) => (r < 1400 ? 'easy' : r < 1600 ? 'medium' : r < 1790 ? 'hard' : 'pro');
/** Perfil de IA de un jugador del circuito (los del plantel conservan su estilo). */
export function aiProfile(p) {
  if (p.ai) return { ...p.ai, name: p.name };
  return { name: p.name, level: levelFor(p.rating), noise: noiseFor(p.rating), aggression: 0.55 + ((p.rating % 37) / 37) * 0.4, power: 1, speed: 1 };
}

// ---------- Tu jugador: atributos y progresión ----------
export const ATTRS = {
  precision: { name: 'Precisión', hint: 'Menos temblor al apuntar' },
  power: { name: 'Potencia', hint: 'Golpe máximo más fuerte' },
  spin: { name: 'Efecto', hint: 'Más margen para golpear fuera del centro' },
  vision: { name: 'Visión', hint: 'Guía más larga y con más rebotes' },
  nerve: { name: 'Temple', hint: 'Más segundos en el reloj de tiro' },
};
const START_ATTRS = { precision: 52, power: 58, spin: 48, vision: 50, nerve: 50 };
export const XP_PER_LEVEL = 300;
const ratingFromOvr = (o) => Math.round(1250 + (o - 40) * 12.4);
/** Media 0-99 de cualquier jugador del circuito. */
export const ovrOf = (p) => Math.max(1, Math.min(99, Math.round(40 + (p.rating - 1250) / 12.4)));
export const overall = (me) => Math.round(Object.values(me.attrs).reduce((a, b) => a + b, 0) / Object.keys(me.attrs).length);
export function gainXP(st, xp) {
  const me = st.me;
  me.xp += xp;
  let ups = 0;
  while (me.xp >= me.level * XP_PER_LEVEL) { me.xp -= me.level * XP_PER_LEVEL; me.level++; me.points += 3; ups++; }
  if (ups) addNews(st, `${me.name} sube a nivel ${me.level}: tiene ${me.points} puntos de mejora.`, 'level');
  if (ups && !st.arcade) for (let i = 0; i < ups; i++) addCrate('bronze', `Nivel ${me.level}`);
  playerById(st, 'me').rating = ratingFromOvr(overall(me));
  return ups;
}
export function spendPoint(st, attr) {
  const me = st.me;
  if (!me.points || !(attr in me.attrs) || me.attrs[attr] >= 99) return false;
  me.attrs[attr]++; me.points--;
  playerById(st, 'me').rating = ratingFromOvr(overall(me));
  return true;
}
/** Cómo afectan los atributos a la partida (solo en la carrera). */
export function playerMods(me) {
  const a = me.attrs;
  const vision = a.vision;
  return {
    powerMax: 0.72 + 0.28 * (a.power / 99),
    spinMax: 0.45 + 0.55 * (a.spin / 99),
    aimSigma: ((99 - a.precision) / 49) ** 1.6 * 0.0045, // rad
    clockBonus: Math.round((a.nerve - 50) / 5),
    guideCap: vision < 56 ? { guide: 'basic', bounces: 0 } : vision < 70 ? { guide: 'extended', bounces: 1 }
      : vision < 84 ? { guide: 'extended', bounces: 2 } : vision < 94 ? { guide: 'extended', bounces: 3 } : { guide: 'physical', bounces: 3 },
  };
}

// ---------- Creación ----------
export function newCareer({ name, country = '🇪🇸', avatar = 'perrito', tour = 'pool', length = 'normal', roster = [], seed }) {
  const st = {
    version: 1, seed: (seed ?? Date.now()) >>> 0, tour, length,
    me: { id: 'me', name: (name || 'Jugador').slice(0, 16), country, avatar,
      attrs: { ...START_ATTRS }, xp: 0, level: 1, points: 0 },
    season: 1, eventIdx: 0, money: 0, sponsor: null,
    players: [], event: null, news: [], trophies: [], history: [], live: null,
    stats: { played: 0, won: 0, framesFor: 0, framesAgainst: 0, bestRank: null, highestBreak: 0, titles: 0, h2h: {} },
    sponsorProgress: { semis: 0, titles: 0 },
  };
  const ok = tour === 'snooker' ? ['snooker', 'all'] : ['pool', 'heyball', 'all'];
  for (const r of roster.filter((p) => ok.includes(p.discipline))) {
    const rating = Math.round(LEVEL_RATING[r.level] ?? 1500 + (rng(st) - 0.5) * 60);
    st.players.push({ id: r.id, name: r.name, nickname: r.nickname || '', country: r.country, rating,
      ai: { level: r.level, noise: r.noise, aggression: r.aggression, power: r.power, speed: r.speed }, pts: [0, 0] });
  }
  const used = new Set(st.players.map((p) => p.name));
  while (st.players.length < 31) {
    const nm = `${pick(st, FIRST)} ${pick(st, LAST)}`;
    if (used.has(nm)) continue;
    used.add(nm);
    st.players.push({ id: 'g' + st.players.length, name: nm, nickname: pick(st, NICKS) || '', country: pick(st, FLAGS),
      rating: Math.round(1340 + rng(st) * 400), pts: [0, 0] });
  }
  // Puntos de la temporada anterior según su nivel: el jugador empieza el último.
  for (const p of st.players) {
    const k = Math.max(0, (p.rating - 1250) / 650);
    p.pts[0] = Math.round((k * k * 9000 + rng(st) * 600) / 10) * 10;
  }
  st.players.push({ id: 'me', name: st.me.name, nickname: '', country, rating: ratingFromOvr(overall(st.me)), pts: [0, 0] });
  // Rival: alguien de nivel parecido al de un debutante
  const pool = st.players.filter((p) => p.id !== 'me' && p.rating > 1420 && p.rating < 1620);
  st.rival = (pool.length ? pick(st, pool) : st.players[0]).id;
  addNews(st, `${st.me.country} ${st.me.name} debuta en el circuito profesional de ${tour === 'snooker' ? 'snooker' : 'pool'}. Su gran rival: ${playerById(st, st.rival).name}.`, 'story');
  st.stats.bestRank = rankOf(st, 'me');
  return st;
}

export const calendar = (st) => st.customCalendar || CALENDARS[st.tour];
export const currentEventDef = (st) => calendar(st)[st.eventIdx];
export const playerById = (st, id) => st.players.find((p) => p.id === id);
const totalPts = (p) => p.pts[0] + p.pts[1];

/** Ranking: puntos de la temporada pasada y la actual. */
export function standings(st) {
  return [...st.players].sort((a, b) => totalPts(b) - totalPts(a) || b.rating - a.rating)
    .map((p, i) => ({ rank: i + 1, id: p.id, name: p.name, country: p.country, points: totalPts(p), rating: p.rating, isMe: p.id === 'me' }));
}
export const rankOf = (st, id) => standings(st).find((r) => r.id === id).rank;

function addNews(st, text, kind = 'info') {
  st.news.unshift({ season: st.season, event: currentEventDef(st)?.name || '', text, kind });
  if (st.news.length > 60) st.news.length = 60;
}

// ---------- Cuadro ----------
const SEEDS = { 16: [1, 16, 8, 9, 5, 12, 4, 13, 3, 14, 6, 11, 7, 10, 2, 15], 8: [1, 8, 4, 5, 3, 6, 2, 7] };
export function roundNames(size) { return size === 16 ? ['Octavos', 'Cuartos', 'Semifinal', 'Final'] : ['Cuartos', 'Semifinal', 'Final']; }
const reachedKey = (size, roundIdx) => (size === 16 ? ['R16', 'QF', 'SF', 'F'] : ['QF', 'SF', 'F'])[roundIdx];

export function raceTo(st, def, roundIdx, qualifier = false) {
  if (qualifier) return 1;
  const total = def.size === 16 ? 4 : 3;
  const base = RACE[st.length][roundIdx + (4 - total)];
  let r = base;
  if (def.tier === 'world' && roundIdx >= total - 2) r += 1;
  if (def.mode === 'snooker15') r = Math.max(1, r - 1);
  return r;
}

/** Prepara el torneo actual: participantes, previa si hace falta y cuadro. */
export function prepareEvent(st) {
  if (st.event && st.event.idx === st.eventIdx && st.event.season === st.season) return st.event;
  const def = currentEventDef(st);
  const rk = standings(st).map((r) => r.id);
  const others = rk.filter((id) => id !== 'me');
  const myRank = rk.indexOf('me') + 1;
  let entrants, qualifier = null, invited = true;
  if (st.arcade) {
    entrants = st.players.map((p) => p.id);
  } else if (def.tier === 'finals') {
    entrants = rk.slice(0, 8);
    invited = entrants.includes('me');
  } else if (def.tier === 'major' || def.tier === 'world') {
    entrants = rk.slice(0, 16);
    if (!entrants.includes('me')) {
      const last = entrants[15];
      qualifier = { opp: last };
      entrants = entrants.slice(0, 15).concat('me');
    }
  } else {
    const shuffled = (arr) => arr.map((v) => [rng(st), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const top = def.tier === 'open' ? others.slice(0, 4) : [];
    const rest = shuffled(others.filter((id) => !top.includes(id) && (def.tier === 'open' || others.indexOf(id) >= 12)));
    entrants = ['me', ...top, ...rest.slice(0, def.size - 1 - top.length)];
  }
  let seeded = [...entrants].sort((a, b) => rk.indexOf(a) - rk.indexOf(b));
  if (st.arcade) {
    seeded = seeded.map((v) => [rng(st), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  } else if (def.tier === 'challenger' || def.tier === 'open') {
    const tail = seeded.slice(4).map((v) => [rng(st), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    seeded = seeded.slice(0, 4).concat(tail);
  }
  const order = SEEDS[def.size].map((s) => seeded[s - 1]);
  const first = [];
  for (let i = 0; i < order.length; i += 2) first.push({ a: order[i], b: order[i + 1], sa: 0, sb: 0, w: null });
  st.event = { idx: st.eventIdx, season: st.season, entrants, rounds: [first], round: 0, qualifier, invited, done: false, results: {}, myRankAtStart: myRank };
  if (qualifier) addNews(st, `${def.name}: ${st.me.name} (n.º ${myRank}) necesita ganar la previa para entrar en el cuadro.`);
  if (!invited) addNews(st, `${def.name}: solo los 8 mejores del ranking están invitados. ${st.me.name} lo verá desde casa.`);
  return st.event;
}

function frameProb(ra, rb) { return 1 / (1 + 10 ** (-(ra - rb) / 400)); }
function simMatch(st, m, race) {
  const pa = playerById(st, m.a), pb = playerById(st, m.b);
  const p = frameProb(pa.rating, pb.rating);
  while (m.sa < race && m.sb < race) { if (rng(st) < p) m.sa++; else m.sb++; }
  m.w = m.sa > m.sb ? m.a : m.b;
  const winner = m.w === m.a ? pa : pb, loser = m.w === m.a ? pb : pa;
  if (loser.rating - winner.rating > 150) addNews(st, `Sorpresa: ${winner.name} elimina a ${loser.name} (${Math.max(m.sa, m.sb)}-${Math.min(m.sa, m.sb)}).`, 'upset');
}

/** Lo que toca ahora en la carrera. */
export function nextAction(st) {
  if (!st.arcade && !st.sponsor && st.eventIdx === 0 && !st.event) return { kind: 'sponsor' };
  if (st.eventIdx >= calendar(st).length) return { kind: st.arcade ? 'arcadeDone' : 'seasonEnd' };
  const ev = prepareEvent(st), def = currentEventDef(st);
  if (!ev.invited) return { kind: 'notInvited', def };
  if (ev.qualifier && !ev.qualifier.done) {
    return { kind: 'match', def, qualifier: true, opp: ev.qualifier.opp, race: raceTo(st, def, 0, true), roundName: 'Previa' };
  }
  if (ev.done) return { kind: 'eventDone', def };
  const m = ev.rounds[ev.round].find((x) => (x.a === 'me' || x.b === 'me') && !x.w);
  if (m) return { kind: 'match', def, qualifier: false, opp: m.a === 'me' ? m.b : m.a, race: raceTo(st, def, ev.round), roundName: roundNames(def.size)[ev.round] };
  return { kind: 'simulate', def };
}

/** Empieza (o reanuda) el partido del jugador. */
export function startLive(st) {
  const a = nextAction(st);
  if (a.kind !== 'match') return null;
  if (!st.live || st.live.opp !== a.opp || st.live.qualifier !== a.qualifier) st.live = { opp: a.opp, qualifier: a.qualifier, me: 0, them: 0, race: a.race, highestBreak: 0 };
  return { ...a, live: st.live, profile: aiProfile(playerById(st, a.opp)) };
}

/** Anota una partida (frame) del partido en juego. Devuelve si el partido ha terminado. */
export function recordFrame(st, iWon, highestBreak = 0) {
  const L = st.live;
  if (!L) return { done: false };
  if (iWon) L.me++; else L.them++;
  L.highestBreak = Math.max(L.highestBreak, highestBreak | 0);
  st.stats.framesFor += iWon ? 1 : 0; st.stats.framesAgainst += iWon ? 0 : 1;
  st.stats.highestBreak = Math.max(st.stats.highestBreak, highestBreak | 0);
  gainXP(st, iWon ? 45 : 15);
  const done = L.me >= L.race || L.them >= L.race;
  return { done, won: L.me > L.them, me: L.me, them: L.them };
}

/** Cierra el partido del jugador y avanza el torneo lo necesario. */
export function finishLive(st) {
  const L = st.live, ev = st.event, def = currentEventDef(st);
  if (!L || !ev) return null;
  const won = L.me > L.them, opp = playerById(st, L.opp);
  st.live = null;
  st.stats.played++; if (won) st.stats.won++;
  const h = st.stats.h2h[L.opp] || (st.stats.h2h[L.opp] = { w: 0, l: 0 });
  if (won) h.w++; else h.l++;
  gainXP(st, won ? 90 : 20);
  if (won && st.sponsor && !st.arcade) st.money += SPONSORS.find((s) => s.id === st.sponsor)?.perWin || 0;
  const rivalTxt = L.opp === st.rival ? ' ante su gran rival' : '';
  if (L.qualifier) {
    ev.qualifier.done = true;
    if (won) {
      addNews(st, `${st.me.name} supera la previa${rivalTxt} (${L.me}-${L.them}) y entra en el ${def.name}.`);
    } else {
      addNews(st, `${opp.name} gana la previa a ${st.me.name}${rivalTxt} (${L.them}-${L.me}).`);
      // El rival de la previa ocupa la plaza
      for (const m of ev.rounds[0]) { if (m.a === 'me') m.a = L.opp; if (m.b === 'me') m.b = L.opp; }
      ev.entrants = ev.entrants.map((id) => (id === 'me' ? L.opp : id));
      ev.results.me = 'Q';
      simulateEvent(st);
    }
    return { won, me: L.me, them: L.them };
  }
  const m = ev.rounds[ev.round].find((x) => (x.a === 'me' || x.b === 'me') && !x.w);
  if (m.a === 'me') { m.sa = L.me; m.sb = L.them; } else { m.sb = L.me; m.sa = L.them; }
  m.w = won ? 'me' : L.opp;
  const rn = roundNames(def.size)[ev.round];
  addNews(st, won ? `${st.me.name} gana a ${opp.name}${rivalTxt} (${L.me}-${L.them}) en ${rn.toLowerCase()} del ${def.name}.`
    : `${opp.name} elimina a ${st.me.name}${rivalTxt} (${L.them}-${L.me}) en ${rn.toLowerCase()}.`, won ? 'win' : 'loss');
  advanceRound(st);
  if (!won) simulateEvent(st);
  return { won, me: L.me, them: L.them };
}

/** Juega los partidos CPU de la ronda y pasa a la siguiente si está completa. */
function advanceRound(st) {
  const ev = st.event, def = currentEventDef(st);
  const round = ev.rounds[ev.round];
  if (round.some((m) => !m.w && (m.a === 'me' || m.b === 'me'))) return;
  for (const m of round) if (!m.w) simMatch(st, m, raceTo(st, def, ev.round));
  for (const m of round) {
    const loser = m.w === m.a ? m.b : m.a;
    ev.results[loser] = reachedKey(def.size, ev.round);
  }
  if (round.length === 1) { ev.results[round[0].w] = 'W'; return closeEvent(st); }
  const next = [];
  for (let i = 0; i < round.length; i += 2) next.push({ a: round[i].w, b: round[i + 1].w, sa: 0, sb: 0, w: null });
  ev.rounds.push(next); ev.round++;
  return undefined;
}

/** Simula lo que queda del torneo (el jugador ya no está o no participa). */
export function simulateEvent(st) {
  const ev = prepareEvent(st);
  if (ev.qualifier && !ev.qualifier.done) {
    ev.qualifier.done = true; ev.results.me = 'Q';
    for (const m of ev.rounds[0]) { if (m.a === 'me') m.a = ev.qualifier.opp; if (m.b === 'me') m.b = ev.qualifier.opp; }
  }
  // Retirada: si el jugador sigue vivo pierde sus partidos pendientes por incomparecencia
  for (const m of ev.rounds[ev.round]) if (!m.w && (m.a === 'me' || m.b === 'me')) {
    ev.withdrew = true;
    const race = raceTo(st, currentEventDef(st), ev.round);
    if (m.a === 'me') { m.sb = race; m.w = m.b; } else { m.sa = race; m.w = m.a; }
  }
  let guard = 0;
  while (!ev.done && guard++ < 10) advanceRound(st);
}

export function simulateRound(st) { advanceRound(st); }

function closeEvent(st) {
  const ev = st.event, def = currentEventDef(st), mult = TIERS[def.tier].mult;
  ev.done = true;
  if (ev.withdrew) ev.results.me = 'RET';
  for (const [id, key] of Object.entries(ev.results)) {
    const p = playerById(st, id);
    if (p) p.pts[1] += BASE_POINTS[key] * mult;
  }
  const champ = playerById(st, ev.rounds[ev.rounds.length - 1][0].w);
  const mine = ev.results.me;
  if (mine) {
    const prize = BASE_PRIZE[mine] * mult;
    st.money += prize;
    if (mine === 'SF' || mine === 'F' || mine === 'W') st.sponsorProgress.semis++;
    st.history.push({ season: st.season, event: def.name, tier: def.tier, mode: def.mode, reached: mine, prize, points: BASE_POINTS[mine] * mult });
  } else {
    st.history.push({ season: st.season, event: def.name, tier: def.tier, mode: def.mode, reached: null, prize: 0, points: 0 });
  }
  if (mine === 'W') {
    st.trophies.push({ season: st.season, event: def.name, tier: def.tier, mode: def.mode });
    st.stats.titles++; st.sponsorProgress.titles++;
    gainXP(st, 150 * mult);
    addNews(st, `¡${st.me.name} campeón del ${def.name}! Se lleva ${fmtMoney(BASE_PRIZE.W * mult)}.`, 'title');
    if (TROPHY_UNLOCKS[def.tier] && !st.arcade) unlock(st, TROPHY_UNLOCKS[def.tier]);
  } else {
    addNews(st, `${champ.name} gana el ${def.name}.`, 'result');
  }
  // Los jugadores evolucionan un poco: forma y edad
  for (const p of st.players) if (p.id !== 'me') p.rating = Math.round(Math.min(1980, Math.max(1280, p.rating + (rng(st) - 0.5) * 16)));
  const crate = crateForResult(mine, { arcade: !!st.arcade, level: st.level });
  if (crate) {
    addCrate(crate, `${REACHED_NAMES[mine]} · ${def.name}`);
    addNews(st, `${CRATES[crate].name} por llegar a ${mine === 'W' ? 'campeón' : REACHED_NAMES[mine].toLowerCase()} en el ${def.name}.`, 'unlock');
  }
  const r = rankOf(st, 'me');
  st.stats.bestRank = Math.min(st.stats.bestRank ?? r, r);
  return undefined;
}

/** Tras ver el resultado, pasa al siguiente torneo del calendario. */
export function nextEvent(st) {
  if (!st.event || !st.event.done) simulateEvent(st);
  st.event = null; st.eventIdx++;
  return nextAction(st);
}

export function chooseSponsor(st, id) {
  st.sponsor = id;
  const s = SPONSORS.find((x) => x.id === id);
  addNews(st, `${st.me.name} firma con ${s.name} para la temporada ${st.season}.`, 'story');
}

/** Cierre de temporada: objetivo del patrocinador, rotación del ranking y nueva temporada. */
export function endSeason(st) {
  const rank = rankOf(st, 'me');
  const s = SPONSORS.find((x) => x.id === st.sponsor);
  let sponsorMet = false;
  if (s) {
    const g = s.goal;
    sponsorMet = g.type === 'semis' ? st.sponsorProgress.semis >= g.n : g.type === 'rank' ? rank <= g.n : st.sponsorProgress.titles >= g.n;
    if (sponsorMet) st.money += s.bonus;
  }
  if (rank <= 8) addCrate('silver', `Top 8 en la temporada ${st.season}`);
  const summary = { season: st.season, rank, money: st.money, sponsor: s?.name, sponsorMet, bonus: sponsorMet ? s.bonus : 0,
    titles: st.trophies.filter((t) => t.season === st.season).length };
  for (const p of st.players) p.pts = [p.pts[1], 0];
  st.season++; st.eventIdx = 0; st.event = null; st.sponsor = null; st.sponsorProgress = { semis: 0, titles: 0 };
  addNews(st, `Arranca la temporada ${st.season}. ${st.me.name} empieza como n.º ${rankOf(st, 'me')} del mundo.`, 'story');
  return summary;
}

// ---------- Tienda y desbloqueos ----------
export function loadUnlocks(storage = globalThis.localStorage) {
  try { return JSON.parse(storage?.getItem(UNLOCKS_KEY) || '[]'); } catch { return []; }
}
function saveUnlocks(list, storage = globalThis.localStorage) {
  try { storage?.setItem(UNLOCKS_KEY, JSON.stringify(list)); } catch { /* sin almacenamiento */ }
}
export function unlock(st, id) {
  const list = loadUnlocks();
  if (!list.includes(id)) { list.push(id); saveUnlocks(list); }
  const item = SHOP.find((x) => x.id === id);
  addNews(st, `Desbloqueado: ${item ? item.name : id === 'ball:gold' ? 'Bolas de Oro' : 'Taco del Campeón'}.`, 'unlock');
}
export function buy(st, id) {
  const item = SHOP.find((x) => x.id === id);
  if (!item || loadUnlocks().includes(id) || st.money < item.price) return false;
  st.money -= item.price;
  unlock(st, id);
  return true;
}

// ---------- Torneos arcade ----------
export const ARCADE_KEY = 'praireball.arcade.v1';
export const ARCADE_LEVELS = {
  easy: { name: 'Fácil', range: [1290, 1520] },
  normal: { name: 'Normal', range: [1440, 1720] },
  hard: { name: 'Difícil', range: [1600, 1880] },
  legend: { name: 'Leyenda', range: [1760, 1980] },
};
export const CUSTOM_EVENT = (mode, size) => ({ id: 'custom', name: 'Torneo personalizado', mode, tier: 'open', size, city: 'Tu club' });
const tourOfMode = (mode) => (mode === 'snooker15' || mode === 'snooker6' ? 'snooker' : 'pool');

/** Un solo torneo con rivales del nivel elegido, sin afectar a la carrera. */
export function newArcade({ def, level = 'normal', length = 'normal', name = 'Jugador', country = '🇪🇸', avatar = 'perrito', roster = [], seed }) {
  const st = {
    version: 1, arcade: true, seed: (seed ?? Date.now()) >>> 0, tour: tourOfMode(def.mode), length, level,
    customCalendar: [def],
    me: { id: 'me', name: (name || 'Jugador').slice(0, 16), country, avatar, attrs: { ...START_ATTRS }, xp: 0, level: 1, points: 0 },
    season: 1, eventIdx: 0, money: 0, sponsor: null, players: [], event: null, news: [], trophies: [], history: [], live: null,
    stats: { played: 0, won: 0, framesFor: 0, framesAgainst: 0, bestRank: null, highestBreak: 0, titles: 0, h2h: {} },
    sponsorProgress: { semis: 0, titles: 0 },
  };
  const [lo, hi] = ARCADE_LEVELS[level].range;
  const disc = def.mode === 'heyball' ? ['heyball', 'pool', 'all'] : st.tour === 'snooker' ? ['snooker', 'all'] : ['pool', 'all'];
  const fromRoster = roster.filter((p) => disc.includes(p.discipline))
    .map((r) => ({ r, rating: LEVEL_RATING[r.level] ?? 1500 }))
    .filter((x) => x.rating >= lo - 60 && x.rating <= hi + 60)
    .map((x) => [rng(st), x]).sort((a, b) => a[0] - b[0]).map((y) => y[1])
    .slice(0, Math.ceil((def.size - 1) / 2));
  for (const { r, rating } of fromRoster) {
    st.players.push({ id: r.id, name: r.name, nickname: r.nickname || '', country: r.country, rating,
      ai: { level: r.level, noise: r.noise, aggression: r.aggression, power: r.power, speed: r.speed }, pts: [0, 0] });
  }
  const used = new Set(st.players.map((p) => p.name));
  while (st.players.length < def.size - 1) {
    const nm = `${pick(st, FIRST)} ${pick(st, LAST)}`;
    if (used.has(nm)) continue;
    used.add(nm);
    st.players.push({ id: 'g' + st.players.length, name: nm, nickname: pick(st, NICKS) || '', country: pick(st, FLAGS), rating: Math.round(lo + rng(st) * (hi - lo)), pts: [0, 0] });
  }
  st.players.push({ id: 'me', name: st.me.name, nickname: '', country, rating: Math.round((lo + hi) / 2), pts: [0, 0] });
  st.rival = null;
  addNews(st, `${def.name}: ${def.size} jugadores, nivel ${ARCADE_LEVELS[level].name.toLowerCase()}.`, 'story');
  return st;
}
export function loadArcade(storage = globalThis.localStorage) {
  try { const s = JSON.parse(storage?.getItem(ARCADE_KEY) || 'null'); return s && s.arcade ? s : null; } catch { return null; }
}
export function saveArcade(st, storage = globalThis.localStorage) { try { storage?.setItem(ARCADE_KEY, JSON.stringify(st)); } catch { /* */ } }
export function deleteArcade(storage = globalThis.localStorage) { try { storage?.removeItem(ARCADE_KEY); } catch { /* */ } }

export const fmtMoney = (n) => `${Math.round(n).toLocaleString('es-ES')} €`;

export function loadCareer(storage = globalThis.localStorage) {
  try { const s = JSON.parse(storage?.getItem(CAREER_KEY) || 'null'); return s && s.version === 1 ? s : null; } catch { return null; }
}
export function saveCareer(st, storage = globalThis.localStorage) {
  try { storage?.setItem(CAREER_KEY, JSON.stringify(st)); } catch { /* sin almacenamiento */ }
}
export function deleteCareer(storage = globalThis.localStorage) { try { storage?.removeItem(CAREER_KEY); } catch { /* */ } }
