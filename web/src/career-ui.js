// Pantallas del modo carrera.
import * as C from './career.js';
import { el, seg } from './ui.js';
import { MODES } from './game-state.js';
import { data } from './data.js';
import { cupArt } from './cup-art.js';

const $ = (id) => document.getElementById(id);
const AVATARS = [
  { id: 'perrito', name: 'Perrito', img: 'assets/skins/perrito-vigia.jpg' },
  { id: 'gato', name: 'Gata', img: 'assets/skins/gata-calico.jpg' },
  { id: 'pinguino', name: 'Pingüino', img: 'assets/skins/pinguinos-rey.jpg' },
  { id: 'panda', name: 'Panda rojo', img: 'assets/skins/panda-rojo.jpg' },
  { id: 'corgi', name: 'Corgi', img: 'assets/skins/corgi-playa.jpg' },
];
const FLAGS = ['🇪🇸', '🇲🇽', '🇦🇷', '🇨🇴', '🇨🇱', '🇵🇪', '🇺🇸', '🇬🇧', '🇮🇪', '🇫🇷', '🇩🇪', '🇮🇹', '🇵🇹', '🇧🇷', '🇨🇳', '🇯🇵', '🇵🇭', '🇦🇺'];
const avatarOf = (id) => AVATARS.find((a) => a.id === id) || AVATARS[0];
const TIER_CLASS = { challenger: 't-ch', open: 't-op', major: 't-ma', world: 't-wo', finals: 't-fi' };

let st = null, tab = 'home', hooks = null;

const save = () => (st.arcade ? C.saveArcade(st) : C.saveCareer(st));
export const careerState = () => st;

export function initCareer(h) {
  hooks = h;
  $('btn-career').onclick = () => openCareer();
  $('go-arcade').onclick = () => openArcadePicker();
  $('cr-exit').onclick = () => {
    $('career').hidden = true;
    if (st && st.arcade) { openArcadePicker(); return; }
    hooks.onExit();
  };
  $('cr-cancel').onclick = () => { $('career').hidden = true; hooks.onExit(); };
  for (const b of document.querySelectorAll('[data-ctab]')) b.onclick = () => { tab = b.dataset.ctab; render(); };
}

/** Resumen de la carrera y del torneo en curso en las tarjetas del inicio. */
export function refreshHome() {
  const c = C.loadCareer(), ar = C.loadArcade();
  const av = $('hc-career-av');
  if (c) {
    av.style.backgroundImage = `url("${avatarOf(c.me.avatar).img}")`; av.classList.add('on');
    const rk = C.standings(c).find((r) => r.isMe).rank;
    $('hc-career-sub').textContent = `${c.me.name} · #${rk} · media ${C.overall(c.me)} · temporada ${c.season}`;
  } else { av.style.backgroundImage = ''; av.classList.remove('on'); $('hc-career-sub').textContent = 'Crea tu jugador y llega a número uno'; }
  $('hc-arcade-sub').textContent = ar && !ar.event?.done ? `En curso: ${ar.customCalendar[0].name}` : '7 copas temáticas y los grandes torneos';
}

export function openCareer() {
  st = C.loadCareer();
  $('menu').hidden = true; $('career').hidden = false;
  if (!st) return renderNew();
  $('career-new').hidden = true; $('career-hub').hidden = false;
  return render();
}

// ---------- Creación ----------
function renderNew() {
  $('career-new').hidden = false; $('career-hub').hidden = true;
  const f = { name: '', country: FLAGS[0], avatar: 'perrito', tour: 'pool', length: 'normal' };
  const draw = () => {
    const fl = $('cr-country'); fl.textContent = '';
    for (const c of FLAGS) { const b = el('button', 'cr-flag' + (f.country === c ? ' sel' : ''), c); b.type = 'button'; b.onclick = () => { f.country = c; draw(); }; fl.appendChild(b); }
    const av = $('cr-avatar'); av.textContent = '';
    for (const a of AVATARS) {
      const b = el('button', 'cr-av' + (f.avatar === a.id ? ' sel' : '')); b.type = 'button';
      const i = el('span', 'cr-avatar'); i.style.backgroundImage = `url("${a.img}")`;
      b.append(i, el('span', '', a.name)); b.onclick = () => { f.avatar = a.id; draw(); }; av.appendChild(b);
    }
    seg($('cr-tour'), [['pool', 'Pool (8, 9 y Heyball)'], ['snooker', 'Snooker']], f.tour, (v) => { f.tour = v; draw(); });
    seg($('cr-length'), Object.entries(C.LENGTHS), f.length, (v) => { f.length = v; draw(); });
  };
  $('cr-name').value = '';
  $('cr-name').oninput = () => { f.name = $('cr-name').value.trim(); };
  draw();
  $('cr-start').onclick = () => {
    if (!f.name) { $('cr-name').focus(); $('cr-name').classList.add('bad'); return; }
    st = C.newCareer({ ...f, roster: data.roster });
    save(); tab = 'home';
    $('career-new').hidden = true; $('career-hub').hidden = false;
    render();
  };
}

// ---------- Panel ----------
function render() {
  const me = st.me;
  $('career-hub').classList.toggle('is-arcade', !!st.arcade);
  if (st.arcade) tab = 'home';
  $('cr-me-avatar').style.backgroundImage = `url("${avatarOf(me.avatar).img}")`;
  $('cr-me-name').textContent = `${me.country} ${me.name}`;
  $('cr-me-sub').textContent = st.arcade ? `Torneo arcade · rivales nivel ${C.ARCADE_LEVELS[st.level].name.toLowerCase()} · partidos ${C.LENGTHS[st.length].toLowerCase()}`
    : `Temporada ${st.season} · Nivel ${me.level}${me.points ? ` · ${me.points} puntos para mejorar` : ''}`;
  $('cr-xp-fill').style.width = `${Math.min(100, (me.xp / (me.level * C.XP_PER_LEVEL)) * 100)}%`;
  $('cr-ovr').textContent = C.overall(me);
  $('cr-rank').textContent = `#${C.rankOf(st, 'me')}`;
  $('cr-money').textContent = C.fmtMoney(st.money);
  for (const b of document.querySelectorAll('[data-ctab]')) b.classList.toggle('sel', b.dataset.ctab === tab);
  const body = $('cr-body'); body.textContent = '';
  ({ home: renderHome, player: renderPlayer, calendar: renderCalendar, ranking: renderRanking, trophies: renderTrophies, shop: renderShop })[tab](body);
  const pb = document.querySelector('[data-ctab=player]');
  pb.classList.toggle('dot', me.points > 0);
}

function card(cls = '') { return el('div', 'cr-card ' + cls); }
function button(label, cls, onClick) { const b = el('button', cls, label); b.type = 'button'; b.onclick = onClick; return b; }
function tierBadge(def) { return el('span', 'cr-tier ' + TIER_CLASS[def.tier], C.TIERS[def.tier].name); }

function renderHome(body) {
  const a = C.nextAction(st);
  const main = card('cr-next');
  if (a.kind === 'sponsor') {
    main.append(el('h3', '', `Temporada ${st.season}: elige patrocinador`));
    const row = el('div', 'cr-sponsors');
    for (const s of C.SPONSORS) {
      const b = button('', 'cr-sponsor', () => { C.chooseSponsor(st, s.id); save(); render(); });
      b.append(el('b', '', s.name), el('span', '', `${C.fmtMoney(s.perWin)} por partido ganado`), el('span', '', `Objetivo: ${C.goalText(s.goal)}`), el('em', '', `Prima: ${C.fmtMoney(s.bonus)}`));
      row.appendChild(b);
    }
    main.appendChild(row);
  } else if (a.kind === 'arcadeDone') {
    const def = C.calendar(st)[0], ev = st.history[0];
    const won = ev && ev.reached === 'W';
    main.append(el('div', 'cr-evhead'));
    if (def.collab) { const art = el('div', 'collab-hero-art'); art.innerHTML = cupArt(def); main.firstChild.appendChild(art); }
    main.firstChild.append(tierBadge(def), el('h3', '', def.name));
    main.append(el('div', 'cr-big-result' + (won ? ' won' : ''), won ? '🏆 ¡Campeón!' : `Tu resultado: ${ev && ev.reached ? C.REACHED_NAMES[ev.reached] : '-'}`));
    const acts = el('div', 'menu-actions');
    acts.append(button('Otro torneo', 'primary big', () => { C.deleteArcade(); $('career').hidden = true; openArcadePicker(); }));
    acts.append(button('Repetir este', 'secondary', () => {
      const n = C.newArcade({ def, level: st.level, length: st.length, name: st.me.name, country: st.me.country, avatar: st.me.avatar, roster: data.roster });
      st = n; save(); render();
    }));
    main.appendChild(acts);
  } else if (a.kind === 'seasonEnd') {
    main.append(el('h3', '', `Fin de la temporada ${st.season}`));
    main.append(el('p', '', `Acabas n.º ${C.rankOf(st, 'me')} del ranking con ${st.trophies.filter((t) => t.season === st.season).length} títulos esta temporada.`));
    main.append(button('Cerrar temporada', 'primary big', () => {
      const s = C.endSeason(st); save();
      hooks.dialog(`Temporada ${s.season} terminada`, `Puesto final: n.º ${s.rank}\nTítulos: ${s.titles}\n${s.sponsor ? (s.sponsorMet ? `${s.sponsor}: objetivo cumplido, +${C.fmtMoney(s.bonus)}` : `${s.sponsor}: objetivo no cumplido`) : ''}`, [{ label: 'Continuar', primary: true, onClick: render }]);
    }));
  } else {
    const def = a.def, ev = st.event;
    const head = el('div', 'cr-evhead');
    if (def.collab) { const art = el('div', 'collab-hero-art'); art.innerHTML = cupArt(def); head.appendChild(art); }
    head.append(tierBadge(def), el('h3', '', def.name), el('span', 'cr-muted', `${MODES[def.mode].title} · ${def.city}${st.arcade ? '' : ` · Torneo ${st.eventIdx + 1} de ${C.calendar(st).length}`}`));
    main.appendChild(head);
    if (a.kind === 'match') {
      const opp = C.playerById(st, a.opp), h2h = st.stats.h2h[a.opp];
      const vs = el('div', 'cr-vs');
      const meBox = el('div', 'cr-side');
      const mav = el('span', 'cr-avatar big'); mav.style.backgroundImage = `url("${avatarOf(st.me.avatar).img}")`;
      meBox.append(mav, el('b', '', st.me.name), el('span', 'cr-muted', st.arcade ? 'Tú' : `#${C.rankOf(st, 'me')} · media ${C.overall(st.me)}`));
      const mid = el('div', 'cr-mid');
      const live = st.live && st.live.opp === a.opp ? st.live : null;
      mid.append(el('span', 'cr-round', a.roundName), el('b', 'cr-score', live ? `${live.me} - ${live.them}` : 'VS'), el('span', 'cr-muted', `Al mejor de ${a.race * 2 - 1}`));
      const oBox = el('div', 'cr-side');
      oBox.append(el('span', 'cr-flagbig', opp.country), el('b', '', opp.name), el('span', 'cr-muted', `${opp.nickname ? opp.nickname + ' · ' : ''}${st.arcade ? '' : `#${C.rankOf(st, a.opp)} · `}media ${C.ovrOf(opp)}`));
      vs.append(meBox, mid, oBox);
      main.appendChild(vs);
      const notes = [];
      if (a.opp === st.rival) notes.push('Tu gran rival');
      if (h2h) notes.push(`Cara a cara: ${h2h.w}-${h2h.l}`);
      if (notes.length) main.appendChild(el('p', 'cr-note', notes.join(' · ')));
      const acts = el('div', 'menu-actions');
      acts.append(button(live ? 'Reanudar partido' : 'Jugar partido', 'primary big', () => play()));
      acts.append(button('Retirarse del torneo', 'secondary', () => hooks.dialog('¿Retirarte?', st.arcade ? 'Quedarás eliminado y el resto del torneo se simulará.' : 'Perderás este partido y el resto del torneo se simulará.', [
        { label: 'Cancelar' }, { label: 'Retirarse', onClick: () => { st.live = null; C.simulateEvent(st); save(); render(); } },
      ])));
      main.appendChild(acts);
    } else if (a.kind === 'simulate') {
      main.append(button('Simular ronda', 'primary big', () => { C.simulateRound(st); save(); render(); }));
    } else {
      const mine = ev.results.me;
      main.appendChild(el('p', 'cr-result', !ev.invited ? 'No estabas invitado.' : mine ? `Tu resultado: ${C.REACHED_NAMES[mine]}` : ''));
      const champ = C.playerById(st, ev.rounds[ev.rounds.length - 1][0].w);
      main.appendChild(el('p', 'cr-muted', `Campeón: ${champ.country} ${champ.name}`));
      main.append(button(ev.done ? (st.arcade ? 'Ver resultado' : 'Siguiente torneo') : 'Simular torneo', 'primary big', () => { if (!ev.done) C.simulateEvent(st); else C.nextEvent(st); save(); render(); }));
    }
  }
  body.appendChild(main);
  const grid = el('div', 'cr-home-grid');
  body.appendChild(grid);
  const ev = st.event;
  const bdef = a.def || (st.arcade ? C.calendar(st)[0] : null);
  if (ev && ev.invited && bdef) {
    const bc = card();
    bc.appendChild(el('h3', '', 'Cuadro'));
    bc.appendChild(bracket(bdef, ev));
    grid.appendChild(bc);
  }
  const news = card('cr-news');
  news.appendChild(el('h3', '', 'Noticias'));
  for (const n of st.news.slice(0, 12)) {
    const it = el('div', 'cr-news-it k-' + n.kind);
    it.append(el('span', 'cr-muted', `T${n.season}${n.event ? ' · ' + n.event : ''}`), el('p', '', n.text));
    news.appendChild(it);
  }
  grid.appendChild(news);
}

function bracket(def, ev) {
  const wrap = el('div', 'cr-bracket');
  const names = C.roundNames(def.size);
  ev.rounds.forEach((round, i) => {
    const col = el('div', 'cr-bcol');
    col.appendChild(el('span', 'cr-bhead', names[i]));
    for (const m of round) {
      const box = el('div', 'cr-match' + (m.a === 'me' || m.b === 'me' ? ' mine' : ''));
      for (const [id, sc] of [[m.a, m.sa], [m.b, m.sb]]) {
        const p = C.playerById(st, id);
        const row = el('div', 'cr-mrow' + (m.w === id ? ' win' : m.w ? ' lose' : ''));
        row.append(el('span', '', `${p.country} ${p.id === 'me' ? st.me.name : p.name}`), el('b', '', m.w ? String(sc) : ''));
        box.appendChild(row);
      }
      col.appendChild(box);
    }
    wrap.appendChild(col);
  });
  return wrap;
}

function play() {
  const info = C.startLive(st);
  save();
  if (!info) return render();
  $('career').hidden = true;
  return hooks.onPlay({ info, me: st.me, mods: st.arcade ? null : C.playerMods(st.me) });
}

/** Lo llama la partida al terminar cada frame. */
export function careerFrame(iWon, highestBreak) {
  const r = C.recordFrame(st, iWon, highestBreak);
  save();
  return r;
}
export function careerMatchEnd() {
  const r = C.finishLive(st);
  save();
  return r;
}
export function backToCareer() {
  $('career').hidden = false; $('menu').hidden = true;
  tab = 'home';
  render();
}

function renderPlayer(body) {
  const me = st.me, mods = C.playerMods(me);
  const c = card('cr-attrs');
  c.appendChild(el('h3', '', me.points ? `Atributos · ${me.points} puntos por repartir` : 'Atributos'));
  for (const [k, def] of Object.entries(C.ATTRS)) {
    const row = el('div', 'cr-attr');
    const v = me.attrs[k];
    const bar = el('div', 'cr-bar'); const fill = el('i'); fill.style.width = `${v}%`; fill.className = v >= 80 ? 'hi' : v >= 65 ? 'mid' : ''; bar.appendChild(fill);
    const lab = el('div', 'cr-alab'); lab.append(el('b', '', def.name), el('span', 'cr-muted', def.hint));
    row.append(lab, bar, el('b', 'cr-aval', String(v)));
    const plus = button('+', 'cr-plus', () => { C.spendPoint(st, k); save(); render(); });
    plus.disabled = !me.points || v >= 99;
    row.appendChild(plus);
    c.appendChild(row);
  }
  const fx = el('p', 'cr-muted cr-fx');
  const g = mods.guideCap;
  fx.textContent = `En tus partidos de carrera: potencia máxima ${Math.round(mods.powerMax * 100)} % · efecto hasta ${Math.round(mods.spinMax * 100)} % del radio · temblor ±${(mods.aimSigma * 180 / Math.PI).toFixed(2)}° · reloj ${mods.clockBonus >= 0 ? '+' : ''}${mods.clockBonus} s · guía ${g.guide === 'basic' ? 'básica' : g.guide === 'physical' ? 'física completa' : `extendida, ${g.bounces} rebote${g.bounces > 1 ? 's' : ''}`}.`;
  c.appendChild(fx);
  c.appendChild(el('p', 'cr-muted', `Ganas experiencia con cada partida y partido. Cada nivel da 3 puntos.`));
  body.appendChild(c);
  const s = st.stats, sc = card('cr-stats');
  sc.appendChild(el('h3', '', 'Estadísticas'));
  const grid = el('div', 'cr-statgrid');
  const pct = s.played ? Math.round((s.won / s.played) * 100) : 0;
  for (const [k, v] of [['Partidos', `${s.won}/${s.played} (${pct} %)`], ['Partidas', `${s.framesFor}-${s.framesAgainst}`], ['Títulos', s.titles], ['Mejor ranking', s.bestRank ? `#${s.bestRank}` : '-'], ...(st.tour === 'snooker' ? [['Mayor tacada', s.highestBreak]] : []), ['Rival', C.playerById(st, st.rival).name]]) {
    const it = el('div', 'cr-stat'); it.append(el('span', 'cr-muted', k), el('b', '', String(v))); grid.appendChild(it);
  }
  sc.appendChild(grid);
  sc.appendChild(button('Borrar carrera', 'secondary danger', () => hooks.dialog('¿Borrar la carrera?', 'Se perderá todo el progreso (los objetos desbloqueados se conservan).', [
    { label: 'Cancelar' }, { label: 'Borrar', onClick: () => { C.deleteCareer(); st = null; renderNew(); } },
  ])));
  body.appendChild(sc);
}

function renderCalendar(body) {
  const c = card();
  c.appendChild(el('h3', '', `Calendario · temporada ${st.season}`));
  C.calendar(st).forEach((def, i) => {
    const row = el('div', 'cr-cal' + (i === st.eventIdx ? ' now' : i < st.eventIdx ? ' past' : ''));
    const h = st.history.find((x) => x.season === st.season && x.event === def.name);
    row.append(tierBadge(def), el('b', '', def.name), el('span', 'cr-muted', `${MODES[def.mode].title} · ${def.city}`),
      el('span', 'cr-calres', h ? (h.reached ? `${C.REACHED_NAMES[h.reached]} · ${C.fmtMoney(h.prize)}` : 'No jugado') : i === st.eventIdx ? 'Ahora' : `${def.size} jugadores`));
    c.appendChild(row);
  });
  body.appendChild(c);
}

function renderRanking(body) {
  const c = card();
  c.appendChild(el('h3', '', 'Ranking mundial (dos temporadas)'));
  const tbl = el('div', 'cr-rank');
  for (const r of C.standings(st)) {
    const row = el('div', 'cr-rrow' + (r.isMe ? ' me' : r.id === st.rival ? ' rival' : ''));
    row.append(el('b', '', `#${r.rank}`), el('span', '', `${r.country} ${r.isMe ? st.me.name : r.name}${r.id === st.rival ? ' · rival' : ''}`), el('span', 'cr-muted', `${r.points.toLocaleString('es-ES')} pts`));
    tbl.appendChild(row);
  }
  c.appendChild(tbl);
  body.appendChild(c);
}

function renderTrophies(body) {
  const c = card();
  c.appendChild(el('h3', '', `Vitrina · ${st.trophies.length} títulos`));
  const shelf = el('div', 'cr-shelf');
  if (!st.trophies.length) shelf.appendChild(el('p', 'cr-muted', 'Aún vacía. Gana un torneo para estrenarla.'));
  for (const t of st.trophies) {
    const tr = el('div', 'cr-trophy ' + TIER_CLASS[t.tier]);
    tr.append(el('span', 'cr-cup', '🏆'), el('b', '', t.event), el('span', 'cr-muted', `Temporada ${t.season}`));
    shelf.appendChild(tr);
  }
  c.appendChild(shelf);
  body.appendChild(c);
  const h = card();
  h.appendChild(el('h3', '', 'Historial'));
  for (const x of [...st.history].reverse().slice(0, 30)) {
    const row = el('div', 'cr-cal past');
    row.append(el('span', 'cr-muted', `T${x.season}`), el('b', '', x.event), el('span', 'cr-calres', x.reached ? `${C.REACHED_NAMES[x.reached]} · +${x.points} pts · ${C.fmtMoney(x.prize)}` : 'No jugado'));
    h.appendChild(row);
  }
  body.appendChild(h);
}

function renderShop(body) {
  const c = card();
  c.appendChild(el('h3', '', 'Tienda'));
  c.appendChild(el('p', 'cr-muted', 'Lo que compres o ganes aquí queda disponible en Ajustes para todo el juego. Ganar el Mundial da las Bolas de Oro y ganar las Finales del Tour, el Taco del Campeón.'));
  const owned = C.loadUnlocks();
  const grid = el('div', 'cr-shop');
  for (const it of C.SHOP) {
    const have = owned.includes(it.id);
    const b = button('', 'cr-item' + (have ? ' owned' : ''), () => {
      if (have) return;
      if (!C.buy(st, it.id)) { hooks.toast('No tienes dinero suficiente', true); return; }
      save(); hooks.onUnlock(); render();
    });
    b.append(el('b', '', it.name), el('span', '', have ? 'En tu colección' : C.fmtMoney(it.price)));
    grid.appendChild(b);
  }
  for (const [id, name, req] of [['ball:gold', 'Bolas de Oro', 'Gana el Mundial'], ['cue:champion', 'Taco del Campeón', 'Gana las Finales del Tour']]) {
    const have = owned.includes(id);
    const b = el('div', 'cr-item trophy' + (have ? ' owned' : ''));
    b.append(el('b', '', name), el('span', '', have ? 'En tu colección' : req));
    grid.appendChild(b);
  }
  c.appendChild(grid);
  body.appendChild(c);
}

// ---------- Torneos arcade ----------
const LEVEL_OPTS = Object.entries(C.ARCADE_LEVELS).map(([k, v]) => [k, v.name]);
const pickState = { def: null, level: 'normal', length: 'normal', customMode: 'eightBall', customSize: 16 };

export function openArcadePicker() {
  $('menu').hidden = true; $('career').hidden = true; $('arcade').hidden = false;
  const career = C.loadCareer();
  if (!$('ar-name').value) $('ar-name').value = career ? career.me.name : (hooks.defaultName() || 'Jugador');
  $('arcade').querySelector('.sub-body').scrollTop = 0;
  const saved = C.loadArcade();
  const res = $('ar-resume'); res.textContent = '';
  if (saved && !(saved.eventIdx >= 1)) {
    const a = C.nextAction(saved), def = saved.customCalendar[0];
    const b = button('', 'ar-continue', () => { st = saved; $('arcade').hidden = true; $('career').hidden = false; $('career-new').hidden = true; $('career-hub').hidden = false; render(); });
    const live = saved.live ? ` · ${saved.live.me}-${saved.live.them}` : '';
    b.append(el('span', 'hc-cup', '▶'), el('span', 'hc-txt'));
    b.lastChild.append(el('b', '', `Continuar: ${def.name}`), el('span', '', a.kind === 'match' ? `${a.roundName} contra ${C.playerById(saved, a.opp).name}${live}` : 'Ver el cuadro'));
    res.appendChild(b);
  }
  seg($('ar-level'), LEVEL_OPTS, pickState.level, (v) => { pickState.level = v; });
  seg($('ar-length'), Object.entries(C.LENGTHS), pickState.length, (v) => { pickState.length = v; });
  drawArcadeList();
  $('ar-start').onclick = startArcade;
}

function drawArcadeList() {
  const host = $('ar-list'); host.textContent = '';
  host.appendChild(el('p', 'ar-format-note', 'Eventos reales adaptados al formato de PraireBall y copas temáticas creadas para el juego.'));
  const groups = [['Copas temáticas', C.COLLAB_CUPS], ['Circuito de pool', C.CALENDARS.pool], ['Circuito de snooker', C.CALENDARS.snooker]];
  for (const [title, list] of groups) {
    host.appendChild(el('h3', 'set-h', title));
    const grid = el('div', 'ar-grid' + (list === C.COLLAB_CUPS ? ' collab-grid' : ''));
    for (const def of list) {
      const sel = pickState.def && pickState.def.id === def.id && pickState.def.mode === def.mode;
      const b = button('', 'ar-card' + (sel ? ' sel' : ''), () => { pickState.def = def; drawArcadeList(); });
      b.dataset.event = def.id;
      b.setAttribute('aria-pressed', String(!!sel));
      if (def.collab) {
        b.classList.add('collab-card'); b.style.setProperty('--cup-accent', def.accent);
        const art = el('div', 'collab-art'); art.innerHTML = cupArt(def);
        b.append(art, el('span', 'collab-series', 'EDICIÓN TEMÁTICA / ' + String(C.COLLAB_CUPS.indexOf(def) + 1).padStart(2, '0')));
      }
      b.append(tierBadge(def), el('b', '', def.name), el('span', 'cr-muted', `${MODES[def.mode].title} · ${def.size} jugadores · ${def.city}`));
      if (def.collab) b.append(el('span', 'collab-motto', def.motto), el('span', 'collab-prize', 'Gana cajas · 3 tacos de esta colección entre los premios'));
      grid.appendChild(b);
    }
    host.appendChild(grid);
  }
  host.appendChild(el('h3', 'set-h', 'Personalizado'));
  const cust = el('div', 'ar-custom' + (pickState.def && pickState.def.id === 'custom' ? ' sel' : ''));
  const modes = el('div', 'seg'), sizes = el('div', 'seg');
  const choose = () => { pickState.def = C.CUSTOM_EVENT(pickState.customMode, pickState.customSize); drawArcadeList(); };
  seg(modes, Object.values(MODES).map((m) => [m.id, m.title]), pickState.customMode, (v) => { pickState.customMode = v; choose(); });
  seg(sizes, [[8, '8 jugadores'], [16, '16 jugadores']], pickState.customSize, (v) => { pickState.customSize = v; choose(); });
  cust.append(modes, sizes);
  cust.onclick = (e) => { if (e.target === cust) choose(); };
  host.appendChild(cust);
}

function startArcade() {
  if (!pickState.def) { hooks.toast('Elige un torneo', true); return; }
  const career = C.loadCareer();
  st = C.newArcade({ def: pickState.def, level: pickState.level, length: pickState.length, name: $('ar-name').value.trim() || 'Jugador',
    country: career ? career.me.country : '🇪🇸', avatar: career ? career.me.avatar : 'perrito', roster: data.roster });
  save();
  $('arcade').hidden = true; $('career').hidden = false; $('career-new').hidden = true; $('career-hub').hidden = false;
  render();
}
