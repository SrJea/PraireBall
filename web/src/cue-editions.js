// Tacos de colección (premios de caja). Siete series de tres ediciones (rara, épica, legendaria),
// dibujadas a mano en canvas a partir de referencias reales de cada colección. No se usan fotos
// ni archivos de logotipos: los rótulos son texto y las figuras se dibujan con formas simples.
//
// Textura del taco: 1024 x 48 px. x = a lo largo (0 = culata, 1024 = suela); y = la vuelta
// alrededor del taco (el centro, y = 24, es la cara visible). Zonas: culata 0-210, puño 210-490,
// antebrazo 490-700 y fuste de 700 en adelante.
//
// Referencias:
//  Chiikawa (nagano): Chiikawa blanca con rubor y varita rosa; Hachiware, gato con la cabeza
//   partida en «八» y varita azul; Usagi, conejo amarillo que grita «Ura!» y «Yaha!».
//  Azumanga Daioh (Kiyohiko Azuma): Chiyo con coletas en almendra y uniforme de verano de
//   marinero; Osaka, pelo castaño corto y mirada en las nubes; Chiyo-chichi, el gato amarillo
//   que flota en los sueños de Osaka y Sakaki y se pone rojo cuando se enfada.
//  Ye: oso de «The College Dropout» en marco dorado; globo de corazón desinflado de «808s &
//   Heartbreak» sobre gris; «Donda», portada negra.
//  Balenciaga (Demna): zapatilla Track de paneles con suela por capas; cinta amarilla con el logo
//   (desfile de 2022); alta costura en negro.
//  Vetements: camiseta amarilla con letras rojas de mensajería (DHL, 2015-16) y su etiqueta con
//   código de barras en la espalda; vaqueros reconstruidos a retales.
//  Undercover (Jun Takahashi): lema «Chaos / Balance»; «Scab» (SS03, punk crust, cortes y
//   remiendos); «We make noise not clothes».
//  Raf Simons: «Closer» (AW03, archivo de Peter Saville: ondas del púlsar de «Unknown
//   Pleasures»); «Riot! Riot! Riot!» (AW01, bomber de camuflaje con parches); bloques de color
//   de «Power, Corruption & Lies».

// Tipografías (SIL OFL 1.1 / Apache 2.0, en vendor/fonts/cues). Las de las marcas son diseños a
// medida o comerciales que no se pueden redistribuir, así que se usan las libres más parecidas:
//  Balenciaga y Vetements: grotesca condensada en negrita (Archivo Narrow).
//  Rótulo de mensajería de Vetements: la misma en cursiva.
//  Undercover: máquina de escribir (Special Elite). Raf Simons: palo seco muy negro (Archivo Black).
//  The College Dropout: romana cursiva de contraste (Playfair Display). 808s: geométrica fina (Jost 300).
const FONT_FILES = [
  ['CueNarrow', 'archivo-narrow-latin-700-normal.woff2', { weight: '700' }],
  ['CueNarrow', 'archivo-narrow-latin-700-italic.woff2', { weight: '700', style: 'italic' }],
  ['CueBlack', 'archivo-black-latin-400-normal.woff2', {}],
  ['CueType', 'special-elite-latin-400-normal.woff2', {}],
  ['CueSerif', 'playfair-display-latin-700-italic.woff2', { weight: '700', style: 'italic' }],
  ['CueGeo', 'jost-latin-300-normal.woff2', { weight: '300' }],
  ['CueGeo', 'jost-latin-700-normal.woff2', { weight: '700' }],
];
const F = {
  narrow: 'CueNarrow, "Arial Narrow", Arial, sans-serif', black: 'CueBlack, "Arial Black", Arial, sans-serif',
  type: 'CueType, "Courier New", monospace', serif: 'CueSerif, Georgia, serif', geo: 'CueGeo, Arial, sans-serif',
};
// Se cargan antes de dibujar la primera textura (las texturas se guardan en caché).
if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
  const load = Promise.all(FONT_FILES.map(([family, file, desc]) => {
    const f = new FontFace(family, `url(${new URL(`../vendor/fonts/cues/${file}`, import.meta.url)})`, desc);
    return f.load().then((ff) => document.fonts.add(ff)).catch(() => {});
  }));
  await Promise.race([load, new Promise((r) => setTimeout(r, 2500))]);
}

const MAPLE = ['#cda872', '#fff0c8', '#e7c68b', '#ae814b'];
const EBONY = ['#141416', '#3a3a40', '#222226', '#060607'];

// [tema, colección, acento, fuste, ediciones: [id, título, culata, puño]]
const SERIES = [
  ['chiikawa', 'Chiikawa', '#f7a8c4', ['#c9dbe6', '#fffaf6', '#eaf0f8', '#a8bccb'], [
    ['chiikawa', 'Chiikawa', '#ffd9e6', '#fff6f8'], ['hachiware', 'Hachiware', '#cfe8f7', '#ffffff'], ['usagi', 'Usagi', '#ffe58a', '#fff3c4']]],
  ['azumanga', 'Azumanga Daioh', '#e8743b', MAPLE, [
    ['chiyo', 'Chiyo', '#f7f7f2', '#7fb2e5'], ['osaka', 'Osaka', '#1d2a4d', '#c9a27e'], ['chiyo-chichi', 'Chiyo-chichi', '#ffd23f', '#9fd3f2']]],
  ['ye', 'Ye', '#d4af37', MAPLE, [
    ['college', 'The College Dropout', '#4a2c1a', '#2b1a10'], ['808', '808s & Heartbreak', '#9a9da3', '#b9bcc1'], ['donda', 'Donda', '#050505', '#0b0b0c']]],
  ['balenciaga', 'Balenciaga', '#ffe500', ['#9aa0a6', '#eef0f2', '#c8ccd0', '#6c7278'], [
    ['track', 'Track', '#e9eaec', '#b9bcc0'], ['tape', 'Logo Tape', '#141414', '#ffe500'], ['couture', 'Couture', '#060606', '#0d0d0d']]],
  ['vetements', 'Vetements', '#d40511', MAPLE, [
    ['tape', 'DHL', '#ffcc00', '#ffcc00'], ['barcode', 'Barcode', '#f4f3ee', '#ffcc00'], ['patchwork', 'Reworked', '#3c5a86', '#5d7fae']]],
  ['undercover', 'Undercover', '#c8102e', EBONY, [
    ['chaos', 'Chaos / Balance', '#0b0b0b', '#f1efe9'], ['rose', 'Scab', '#2a2622', '#4a4038'], ['night', 'Noise', '#0d0d0d', '#1a1a1a']]],
  ['raf-simons', 'Raf Simons', '#ff5a1f', EBONY, [
    ['archive', 'Closer', '#0a0a0a', '#0a0a0a'], ['riot', 'Riot! Riot! Riot!', '#2e3328', '#d9d6cc'], ['blueprint', 'Power, Corruption & Lies', '#1c1a22', '#e9e4d8']]],
];

export const THEMED_CUES = SERIES.flatMap(([theme, family, accent, shaft, editions]) => editions.map(([edition, title, butt, grip], i) => ({
  id: `${theme}-${edition}`, name: `${family} · ${title}`, family, theme, edition, accent, butt, grip,
  description: `Edición ${title} · premio de caja`, rarity: ['rare', 'epic', 'legendary'][i], unlock: `cue:crate-${theme}-${edition}`,
  shaft: theme === 'ye' && edition === 'donda' ? EBONY : shaft, metal: accent, inlay: null,
})));

// ---------- utilidades de dibujo ----------
const TAU = Math.PI * 2;
function rect(c, x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); }
function ellipse(c, x, y, rx, ry, color, rot = 0) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); }
function line(c, pts, color, w = 1) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
function text(c, str, x, y, size, color, { font = 'Arial, Helvetica, sans-serif', weight = 800, align = 'left', italic = false, spacing = 0, stretch = 1 } = {}) {
  c.save(); c.translate(x, y); c.scale(stretch, 1);
  c.fillStyle = color; c.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
  if ('letterSpacing' in c) c.letterSpacing = `${spacing}px`;
  c.fillText(str, 0, 0); c.restore();
}
function clip(c, x, w, fn) { c.save(); c.beginPath(); c.rect(x, 0, w, 48); c.clip(); fn(); c.restore(); }
function rings(c, xs, color, w = 2) { for (const x of xs) rect(c, x, 0, w, 48, color); }
function stitches(c, x0, x1, y, color) { c.save(); c.setLineDash([4, 3]); line(c, [[x0, y], [x1, y]], color, 1); c.restore(); }
// Ruido determinista (para que la textura no cambie entre cargas).
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Zona decorada por defecto: culata, puño y un collar en el antebrazo.
function base(c, s, { butt = s.butt, grip = s.grip, sleeve = s.butt, sleeveEnd = 640 } = {}) {
  rect(c, 0, 0, 210, 48, butt);
  rect(c, 210, 0, 280, 48, grip);
  rect(c, 490, 0, sleeveEnd - 490, 48, sleeve);
}
// Punta en V de la madera de la culata entrando en el fuste.
function points(c, x0, len, color) {
  c.fillStyle = color;
  for (const [y0, y1, tip] of [[0, 16, 2], [32, 48, 46], [12, 36, 24]]) {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + len, tip); c.lineTo(x0, y1); c.closePath(); c.fill();
  }
}

// ---------- Chiikawa ----------
function chiiFace(c, x, y, r, kind) {
  const ink = '#3b2f2f';
  if (kind === 'usagi') {
    ellipse(c, x - r * .38, y - r * 1.25, r * .26, r * .85, '#ffe58a', -.12); ellipse(c, x + r * .38, y - r * 1.25, r * .26, r * .85, '#ffe58a', .12);
    ellipse(c, x - r * .38, y - r * 1.2, r * .1, r * .55, '#ffc9a8', -.12); ellipse(c, x + r * .38, y - r * 1.2, r * .1, r * .55, '#ffc9a8', .12);
  } else {
    const ear = kind === 'hachiware' ? '#5f8fbf' : '#ffffff';
    for (const sx of [-1, 1]) {
      c.fillStyle = ear; c.beginPath();
      if (kind === 'hachiware') { c.moveTo(x + sx * r * .85, y - r * .35); c.lineTo(x + sx * r * .62, y - r * 1.15); c.lineTo(x + sx * r * .2, y - r * .7); }
      else c.arc(x + sx * r * .6, y - r * .72, r * .3, 0, TAU);
      c.fill();
    }
  }
  ellipse(c, x, y, r, r * .86, kind === 'usagi' ? '#ffe58a' : '#ffffff');
  if (kind === 'hachiware') {
    // la cabeza «partida en ocho»: azul arriba con la raya en V sobre la frente
    c.save(); c.beginPath(); c.ellipse(x, y, r, r * .86, 0, 0, TAU); c.clip();
    c.fillStyle = '#5f8fbf'; c.beginPath(); c.moveTo(x - r * 1.1, y - r); c.lineTo(x + r * 1.1, y - r);
    c.lineTo(x + r * 1.1, y - r * .05); c.lineTo(x + r * .2, y - r * .2); c.lineTo(x, y - r * .62); c.lineTo(x - r * .2, y - r * .2);
    c.lineTo(x - r * 1.1, y - r * .05); c.closePath(); c.fill(); c.restore();
  }
  c.strokeStyle = ink; c.lineWidth = .8; c.beginPath(); c.ellipse(x, y, r, r * .86, 0, 0, TAU); c.stroke();
  ellipse(c, x - r * .36, y + r * .08, r * .1, r * .13, ink); ellipse(c, x + r * .36, y + r * .08, r * .1, r * .13, ink);
  ellipse(c, x - r * .33, y + r * .03, r * .035, r * .04, '#ffffff'); ellipse(c, x + r * .39, y + r * .03, r * .035, r * .04, '#ffffff');
  if (kind === 'usagi') { ellipse(c, x, y + r * .42, r * .16, r * .2, '#8a3b3b'); }
  else line(c, [[x - r * .1, y + r * .3], [x, y + r * .38], [x + r * .1, y + r * .3]], ink, .8);
  ellipse(c, x - r * .62, y + r * .3, r * .17, r * .09, '#ffaab8'); ellipse(c, x + r * .62, y + r * .3, r * .17, r * .09, '#ffaab8');
}
function wand(c, x, y, color) {
  line(c, [[x - 18, y + 6], [x + 10, y - 3]], '#c9a26b', 2.4);
  c.save(); c.translate(x + 13, y - 4); c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 2.6 : 6; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.fill(); c.restore();
}
function drawChiikawa(c, s) {
  const e = s.edition, accent = e === 'hachiware' ? '#5f8fbf' : e === 'usagi' ? '#f0a020' : '#f28fb1';
  base(c, s, { sleeve: s.grip });
  // Culata: caras grandes sobre el color de la edición, con lunares.
  const r = rng(7);
  for (let i = 0; i < 26; i++) ellipse(c, r() * 210, r() * 48, 1.3, 1.3, '#ffffff');
  chiiFace(c, 58, 27, 15, e); chiiFace(c, 140, 27, 15, e === 'chiikawa' ? 'hachiware' : e === 'hachiware' ? 'usagi' : 'chiikawa');
  // Puño: tela de pijama a rayas suaves con estrellas y la varita.
  for (let x = 210; x < 490; x += 14) rect(c, x, 0, 7, 48, e === 'usagi' ? '#ffe9a8' : e === 'hachiware' ? '#e3f1fa' : '#ffe6ee');
  for (let x = 232; x < 480; x += 62) { wand(c, x, 24, accent); }
  text(c, e === 'usagi' ? 'ウラ！ヤハ！' : e === 'hachiware' ? 'なんとかなれーッ' : 'ちいかわ', 500, 24, 15, accent, { weight: 900 });
  rings(c, [206, 486, 640], accent, 3);
}

// ---------- Azumanga Daioh ----------
function azuFace(c, x, y, r, kind) {
  const skin = '#ffe6cf', ink = '#3a2a22';
  if (kind === 'chiyo-chichi') {
    // gato amarillo y redondo, flotando, con bigotes
    ellipse(c, x, y, r * 1.05, r * .92, '#ffd23f');
    for (const sx of [-1, 1]) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(x + sx * r * .9, y - r * .3); c.lineTo(x + sx * r * .75, y - r * 1.1); c.lineTo(x + sx * r * .3, y - r * .8); c.fill(); }
    line(c, [[x - r * .5, y - r * .05], [x - r * .25, y - r * .12]], ink, 1.2); line(c, [[x + r * .25, y - r * .12], [x + r * .5, y - r * .05]], ink, 1.2);
    line(c, [[x - r * .2, y + r * .3], [x, y + r * .42], [x + r * .2, y + r * .3]], ink, 1);
    for (const sx of [-1, 1]) for (const dy of [-.05, .15]) line(c, [[x + sx * r * .55, y + r * (.25 + dy)], [x + sx * r * 1.25, y + r * (.15 + dy * 1.6)]], ink, .6);
    return;
  }
  const hair = kind === 'chiyo' ? '#c76a2c' : '#6b4630';
  if (kind === 'chiyo') { ellipse(c, x - r * 1.2, y + r * .1, r * .42, r * .75, hair, .35); ellipse(c, x + r * 1.2, y + r * .1, r * .42, r * .75, hair, -.35); }
  ellipse(c, x, y + r * .1, r * .82, r * .8, skin);
  c.fillStyle = hair; c.beginPath(); c.arc(x, y + r * .05, r * .88, Math.PI * 1.02, Math.PI * 1.98); c.lineTo(x + r * .6, y - r * .25);
  c.lineTo(x + r * .3, y - r * .45); c.lineTo(x, y - r * .2); c.lineTo(x - r * .35, y - r * .45); c.lineTo(x - r * .65, y - r * .2); c.fill();
  if (kind === 'osaka') {
    // ojos de «en las nubes»: dos rayitas
    line(c, [[x - r * .45, y + r * .2], [x - r * .15, y + r * .2]], ink, 1.2); line(c, [[x + r * .15, y + r * .2], [x + r * .45, y + r * .2]], ink, 1.2);
    ellipse(c, x, y + r * .52, r * .1, r * .06, ink);
  } else {
    ellipse(c, x - r * .3, y + r * .2, r * .14, r * .2, '#5a3020'); ellipse(c, x + r * .3, y + r * .2, r * .14, r * .2, '#5a3020');
    ellipse(c, x - r * .27, y + r * .13, r * .05, r * .06, '#fff'); ellipse(c, x + r * .33, y + r * .13, r * .05, r * .06, '#fff');
    line(c, [[x - r * .12, y + r * .5], [x, y + r * .56], [x + r * .12, y + r * .5]], ink, .9);
  }
}
function sailorCollar(c, x0, x1, navy) {
  rect(c, x0, 0, x1 - x0, 48, navy);
  for (const y of [5, 9, 39, 43]) rect(c, x0, y, x1 - x0, 1.6, '#ffffff');
}
function drawAzumanga(c, s) {
  const e = s.edition;
  if (e === 'chiyo') {
    // uniforme de verano: blusa blanca, cuello azul con tres rayas y lazo rojo
    base(c, s, { sleeve: '#f7f7f2' });
    sailorCollar(c, 0, 210, '#2f5d9b');
    rect(c, 12, 14, 186, 20, '#f7f7f2');
    azuFace(c, 66, 26, 11, 'chiyo');
    c.fillStyle = '#d6303a'; c.beginPath(); c.moveTo(120, 24); c.lineTo(104, 16); c.lineTo(104, 32); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(120, 24); c.lineTo(136, 16); c.lineTo(136, 32); c.closePath(); c.fill(); ellipse(c, 120, 24, 4, 4, '#b4202a');
    text(c, 'ちよ', 160, 25, 15, '#2f5d9b', { weight: 900 });
    for (let x = 210; x < 490; x += 20) rect(c, x, 0, 10, 48, '#8fbde9');
    text(c, 'AZUMANGA DAIOH', 505, 24, 13, '#2f5d9b', { weight: 900, spacing: 1 });
  } else if (e === 'osaka') {
    // uniforme de invierno azul marino; puño «de nubes»
    base(c, s, { sleeve: '#1d2a4d' });
    sailorCollar(c, 0, 210, '#1d2a4d');
    azuFace(c, 66, 26, 11, 'osaka');
    text(c, '大阪', 110, 25, 16, '#f2f2f2', { weight: 900 });
    text(c, 'OSAKA', 152, 25, 11, '#c9a27e', { weight: 900 });
    rect(c, 210, 0, 280, 48, '#bcd9f2');
    for (let x = 222; x < 480; x += 46) { ellipse(c, x, 18, 11, 6, '#ffffff'); ellipse(c, x + 10, 15, 9, 7, '#ffffff'); ellipse(c, x + 22, 32, 12, 6, '#ffffff'); }
    text(c, 'さーたーあんだぎー', 505, 24, 13, '#c9a27e', { weight: 900 });
  } else {
    // Chiyo-chichi flotando en el cielo del sueño; pasa de amarillo a rojo (cuando se enfada)
    const g = c.createLinearGradient(0, 0, 210, 0); g.addColorStop(0, '#ffd23f'); g.addColorStop(1, '#ff6a3d');
    base(c, s, { butt: g, sleeve: '#9fd3f2' });
    azuFace(c, 60, 25, 12, 'chiyo-chichi'); azuFace(c, 150, 25, 12, 'chiyo-chichi');
    const sky = c.createLinearGradient(210, 0, 490, 0); sky.addColorStop(0, '#9fd3f2'); sky.addColorStop(1, '#cbb4f0');
    rect(c, 210, 0, 280, 48, sky);
    const r = rng(3);
    for (let i = 0; i < 22; i++) ellipse(c, 214 + r() * 270, r() * 48, 1.4, 1.4, '#fffbe0');
    for (let x = 250; x < 480; x += 80) { ellipse(c, x, 24, 7, 7, '#ffffff'); line(c, [[x - 4, 20], [x + 4, 28]], '#d6303a', .8); line(c, [[x - 4, 28], [x + 4, 20]], '#d6303a', .8); }
    text(c, 'ちよ父', 505, 24, 15, '#e8743b', { weight: 900 });
    text(c, 'CHIYO-CHICHI', 560, 24, 10, '#c45a2a', { weight: 900 });
  }
  rings(c, [206, 486, 640], s.accent, 3);
}

// ---------- Ye ----------
function bear(c, x, y, r) {
  ellipse(c, x - r * .72, y - r * .7, r * .34, r * .34, '#7a4a2a'); ellipse(c, x + r * .72, y - r * .7, r * .34, r * .34, '#7a4a2a');
  ellipse(c, x, y, r, r * .9, '#8a5631');
  ellipse(c, x, y + r * .32, r * .45, r * .32, '#d9b38a');
  ellipse(c, x, y + r * .2, r * .14, r * .1, '#2a1a12');
  ellipse(c, x - r * .38, y - r * .12, r * .1, r * .12, '#1a100a'); ellipse(c, x + r * .38, y - r * .12, r * .1, r * .12, '#1a100a');
}
function goldFrame(c, x, y, w, h) {
  c.strokeStyle = '#d4af37'; c.lineWidth = 2.4; c.strokeRect(x, y, w, h);
  c.strokeStyle = '#f5df8a'; c.lineWidth = .8; c.strokeRect(x + 3, y + 3, w - 6, h - 6);
  for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) ellipse(c, px, py, 3, 3, '#d4af37');
}
function drawYe(c, s) {
  const e = s.edition;
  if (e === 'college') {
    // madera oscura con el oso en un marco dorado
    base(c, s, { sleeve: '#4a2c1a' });
    for (let y = 2; y < 48; y += 5) line(c, [[0, y], [210, y + 1]], '#5c3a24', .8);
    goldFrame(c, 34, 6, 64, 36); bear(c, 66, 26, 11);
    text(c, 'The College', 106, 17, 11, '#e8c766', { font: F.serif, weight: 700, italic: true });
    text(c, 'Dropout', 106, 31, 11, '#e8c766', { font: F.serif, weight: 700, italic: true });
    for (let x = 216; x < 486; x += 30) goldFrame(c, x, 12, 22, 24);
    text(c, 'KANYE WEST', 500, 24, 13, '#d4af37', { font: F.serif, weight: 700, italic: true, spacing: 2 });
    points(c, 640, 150, '#4a2c1a');
  } else if (e === '808') {
    // gris liso con el globo de corazón desinflado y la tipografía fina de la portada
    base(c, s, { sleeve: '#9a9da3' });
    c.save(); c.translate(70, 25); c.rotate(-.18);
    c.fillStyle = '#e8577e'; c.beginPath(); c.moveTo(0, 13); c.bezierCurveTo(-24, -1, -14, -17, -2, -9); c.bezierCurveTo(4, -15, 22, -12, 14, 2);
    c.quadraticCurveTo(10, 8, 0, 13); c.fill();
    c.strokeStyle = '#ffffff66'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-12, -6); c.quadraticCurveTo(-8, -10, -3, -7); c.stroke();
    line(c, [[-3, -3], [3, 2], [-1, 6]], '#b33a5c', .8); c.restore();
    text(c, '808s & Heartbreak', 100, 24, 12, '#c2365f', { font: F.geo, weight: 300 });
    for (let x = 210; x < 490; x += 4) rect(c, x, 0, 1, 48, '#a9acb1');
    text(c, 'KANYE WEST', 500, 24, 12, '#c2365f', { font: F.geo, weight: 300, spacing: 3 });
  } else {
    // «Donda»: negro absoluto, el nombre apenas visible
    base(c, s, { sleeve: '#050505', sleeveEnd: 700 });
    text(c, 'DONDA', 105, 24, 18, '#1d1d1f', { font: F.geo, weight: 700, align: 'center', spacing: 6 });
    for (let x = 210; x < 490; x += 6) rect(c, x, 0, 3, 48, '#101012');
    text(c, 'DONDA', 520, 24, 11, '#1d1d1f', { font: F.geo, weight: 700, spacing: 4 });
  }
  rings(c, [206, 486, 640], s.accent, 2);
}

// ---------- Balenciaga ----------
function drawBalenciaga(c, s) {
  const e = s.edition;
  if (e === 'track') {
    // paneles superpuestos de la Track y su suela por capas
    base(c, s, { sleeve: '#e9eaec' });
    const panels = [['#ffffff', 0, 14], ['#c9ccd0', 14, 22], ['#8f949a', 22, 30], ['#e2e4e7', 30, 40], ['#2a2c30', 40, 48]];
    for (const [col, y0, y1] of panels) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, y0);
      for (let x = 0; x <= 210; x += 15) c.lineTo(x, y0 + Math.sin(x / 22) * 2.5);
      c.lineTo(210, y1); c.lineTo(0, y1); c.fill();
    }
    text(c, 'TRACK', 40, 24, 13, '#2a2c30', { font: F.narrow, weight: 700, spacing: 1 });
    rect(c, 210, 0, 280, 48, '#b9bcc0');
    c.save(); c.globalAlpha = .45; for (let x = 210; x < 490; x += 4) for (let y = 1; y < 48; y += 4) rect(c, x + (y % 8 ? 2 : 0), y, 1.5, 1.5, '#ffffff'); c.restore();
    text(c, 'BALENCIAGA', 500, 24, 15, '#1a1a1a', { font: F.narrow, weight: 700 });
  } else if (e === 'tape') {
    // cinta adhesiva amarilla con el logo repetido, enrollada en el puño
    base(c, s, { sleeve: '#141414' });
    text(c, 'BALENCIAGA', 105, 24, 18, '#ffe500', { font: F.narrow, weight: 700, align: 'center' });
    c.save(); c.beginPath(); c.rect(210, 0, 280, 48); c.clip();
    for (let x = 210, k = 0; x < 500; x += 34, k++) {
      c.fillStyle = k % 2 ? '#ffe500' : '#f5d900'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 38, 0); c.lineTo(x + 30, 48); c.lineTo(x - 8, 48); c.fill();
      c.save(); c.translate(x + 15, 24); c.rotate(-1.4); text(c, 'BALENCIAGA', 0, 0, 7, '#111111', { font: F.narrow, weight: 700, align: 'center' }); c.restore();
      line(c, [[x + 37, 0], [x + 29, 48]], '#c7aa00', .8);
    }
    c.restore();
    rect(c, 496, 17, 138, 14, '#ffe500');
    text(c, 'BALENCIAGA', 565, 24, 9, '#111111', { font: F.narrow, weight: 700, align: 'center' });
  } else {
    // alta costura: negro lacado, filo marfil y firma
    base(c, s, { sleeve: '#060606', sleeveEnd: 700 });
    rect(c, 0, 22, 210, 1, '#e8e2d4');
    text(c, 'BALENCIAGA', 105, 14, 13, '#e8e2d4', { font: F.narrow, weight: 700, align: 'center', spacing: 1 });
    text(c, 'Couture', 105, 33, 11, '#e8e2d4', { font: F.serif, weight: 700, italic: true, align: 'center' });
    for (let x = 210; x < 490; x += 9) line(c, [[x, 0], [x + 9, 48]], '#1a1a1a', 2);
    text(c, 'PARIS', 520, 24, 10, '#e8e2d4', { font: F.narrow, weight: 700, spacing: 5 });
  }
  rings(c, [206, 486, 640], e === 'couture' ? '#e8e2d4' : e === 'track' ? '#2a2c30' : s.accent, 2);
}

// ---------- Vetements ----------
function speedText(c, str, x, y, size) {
  // letras rojas inclinadas con líneas de velocidad, como el rótulo de mensajería
  for (const dy of [-9, -5, 5, 9]) rect(c, x - 30, y + dy, 26, 2, '#d40511');
  text(c, str, x, y + 1, size, '#d40511', { font: F.narrow, weight: 700, italic: true });
}
function barcode(c, x, y, w, h, seed) {
  rect(c, x - 3, y - 3, w + 6, h + 6, '#ffffff');
  const r = rng(seed); let px = x;
  while (px < x + w) { const bw = 1 + Math.floor(r() * 3); if (r() > .35) rect(c, px, y, bw, h, '#111111'); px += bw + 1; }
}
function drawVetements(c, s) {
  const e = s.edition;
  if (e === 'tape') {
    base(c, s, { sleeve: '#ffcc00' });
    speedText(c, 'VETEMENTS', 40, 24, 19);
    for (let x = 210; x < 470; x += 90) speedText(c, 'DHL', x + 38, 24, 17);
    text(c, 'EXPRESS', 500, 24, 13, '#d40511', { font: F.narrow, weight: 700, italic: true });
  } else if (e === 'barcode') {
    // la etiqueta de envío con el código de barras de la espalda de la camiseta
    base(c, s, { sleeve: '#ffcc00' });
    barcode(c, 18, 10, 110, 28, 11);
    text(c, 'VETEMENTS', 140, 18, 9, '#111111', { font: F.narrow, weight: 700 }); text(c, 'WAYBILL 00 01', 140, 31, 7, '#333333', { font: F.narrow, weight: 700 });
    for (let x = 216; x < 486; x += 90) barcode(c, x, 14, 70, 20, x);
    speedText(c, 'VETEMENTS', 560, 24, 13);
  } else {
    // vaquero reconstruido a retales, con pespuntes naranjas
    base(c, s, { sleeve: '#3c5a86' });
    const blues = ['#3c5a86', '#5d7fae', '#2b4466', '#7b9cc8', '#4a6b9a'];
    const r = rng(5);
    for (let x = 0; x < 490; x += 35) for (let y = 0; y < 48; y += 24) {
      rect(c, x, y, 35, 24, blues[Math.floor(r() * blues.length)]);
      stitches(c, x + 2, x + 33, y + 3, '#e0913a'); stitches(c, x + 2, x + 33, y + 21, '#e0913a');
    }
    rect(c, 150, 18, 24, 12, '#c8102e'); text(c, 'V', 157, 24, 10, '#ffffff', { font: F.narrow, weight: 700 });
    text(c, 'VETEMENTS', 500, 24, 14, '#f4f3ee', { font: F.narrow, weight: 700 });
  }
  rings(c, [206, 486, 640], '#d40511', 2);
}

// ---------- Undercover ----------
function drawUndercover(c, s) {
  const e = s.edition;
  if (e === 'chaos') {
    // mitad negra «CHAOS», mitad blanca «BALANCE»
    base(c, s, { butt: '#0b0b0b', grip: '#f1efe9', sleeve: '#0b0b0b' });
    text(c, 'CHAOS', 105, 24, 22, '#f1efe9', { font: F.type, weight: 400, align: 'center', spacing: 2 });
    text(c, 'BALANCE', 350, 24, 20, '#0b0b0b', { font: F.type, weight: 400, align: 'center', spacing: 4 });
    rect(c, 210, 0, 2, 48, '#c8102e'); rect(c, 488, 0, 2, 48, '#c8102e');
    text(c, 'UNDERCOVER', 500, 24, 13, '#f1efe9', { font: F.type, weight: 400 });
  } else if (e === 'rose') {
    // «Scab» (SS03): tela gastada, cortes cosidos a mano y parches de punk crust
    base(c, s, { sleeve: '#2a2622' });
    const r = rng(9);
    for (let i = 0; i < 160; i++) rect(c, r() * 490, r() * 48, 2, 1, r() > .5 ? '#3a342e' : '#1c1916');
    for (const [x, w, col] of [[18, 46, '#d9d2c3'], [120, 38, '#8a2a22'], [250, 52, '#d9d2c3'], [380, 44, '#5a5048']]) {
      rect(c, x, 9, w, 30, col);
      c.save(); c.setLineDash([2, 2]); c.strokeStyle = '#efe9dc'; c.lineWidth = .8; c.strokeRect(x - 2, 7, w + 4, 34); c.restore();
    }
    text(c, 'SCAB', 41, 24, 13, '#1a1714', { font: F.type, weight: 400, align: 'center' });
    text(c, 'NO WAR', 276, 24, 10, '#1a1714', { font: F.type, weight: 400, align: 'center' });
    for (const x of [100, 200, 340, 460]) { line(c, [[x, 6], [x + 6, 42]], '#0d0b09', 2); for (let y = 10; y < 42; y += 6) line(c, [[x - 3, y], [x + 8, y + 2]], '#d9d2c3', .7); }
    text(c, 'UNDERCOVER', 500, 24, 13, '#d9d2c3', { font: F.type, weight: 400 });
  } else {
    // «We make noise not clothes»
    base(c, s, { sleeve: '#0d0d0d', sleeveEnd: 700 });
    text(c, 'WE MAKE NOISE', 105, 16, 12, '#f1efe9', { font: F.type, weight: 400, align: 'center' });
    text(c, 'NOT CLOTHES', 105, 32, 12, '#c8102e', { font: F.type, weight: 400, align: 'center' });
    for (let x = 212; x < 488; x += 3) { const h = 4 + Math.abs(Math.sin(x * .13) * Math.cos(x * .041)) * 30; rect(c, x, 24 - h / 2, 1.6, h, '#f1efe9'); }
    text(c, 'UNDERCOVER', 500, 24, 13, '#f1efe9', { font: F.type, weight: 400 });
  }
  rings(c, [206, 486, 640], s.accent, 2);
}

// ---------- Raf Simons ----------
function drawRaf(c, s) {
  const e = s.edition;
  if (e === 'archive') {
    // «Closer»: negro con las ondas apiladas del púlsar (Unknown Pleasures)
    base(c, s, { sleeve: '#0a0a0a', sleeveEnd: 700 });
    c.save(); c.beginPath(); c.rect(212, 0, 276, 48); c.clip();
    const r = rng(17);
    for (let k = 0; k < 9; k++) {
      const y0 = 8 + k * 4.2, pts = [];
      for (let x = 212; x <= 488; x += 3) {
        const mid = Math.exp(-(((x - 350) / 55) ** 2));
        pts.push([x, y0 - mid * (4 + r() * 9) - r() * .8]);
      }
      c.fillStyle = '#0a0a0a'; c.beginPath(); c.moveTo(212, 48); pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(488, 48); c.fill();
      line(c, pts, '#f2f2f2', .8);
    }
    c.restore();
    text(c, 'RAF SIMONS', 105, 17, 13, '#f2f2f2', { font: F.black, weight: 400, align: 'center', spacing: 1 });
    text(c, 'CLOSER · AW03', 105, 33, 8, '#9a9a9a', { font: F.black, weight: 400, align: 'center', spacing: 2 });
    text(c, 'PETER SAVILLE', 500, 24, 9, '#9a9a9a', { font: F.black, weight: 400, spacing: 2 });
  } else if (e === 'riot') {
    // «Riot! Riot! Riot!»: camuflaje blanco y negro con parches cosidos
    base(c, s, { sleeve: '#2e3328' });
    const r = rng(23);
    rect(c, 0, 0, 490, 48, '#d9d6cc');
    for (let i = 0; i < 70; i++) ellipse(c, r() * 490, r() * 48, 6 + r() * 12, 3 + r() * 6, r() > .5 ? '#1b1b1b' : '#7d7a70', r() * 3);
    for (const [x, w, col, txt, tc] of [[16, 56, '#b3261e', 'RIOT!', '#ffffff'], [96, 46, '#f2f2f2', 'RIOT!', '#111111'], [160, 40, '#1d3c8f', 'RIOT!', '#ffffff'], [300, 64, '#111111', 'RAF', '#f2c94c']]) {
      rect(c, x, 12, w, 24, col); c.save(); c.setLineDash([2, 2]); c.strokeStyle = '#ffffffaa'; c.lineWidth = .7; c.strokeRect(x + 2, 14, w - 4, 20); c.restore();
      text(c, txt, x + w / 2, 24, 10, tc, { font: F.black, weight: 400, align: 'center' });
    }
    text(c, 'RAF SIMONS · AW01', 500, 24, 9, '#d9d6cc', { font: F.black, weight: 400, spacing: 1 });
  } else {
    // «Power, Corruption & Lies»: la tira de bloques de color del código de Saville
    base(c, s, { sleeve: '#1c1a22' });
    const g = c.createLinearGradient(0, 0, 210, 48); g.addColorStop(0, '#5b2a3a'); g.addColorStop(.5, '#2e3b26'); g.addColorStop(1, '#1c1a22');
    rect(c, 0, 0, 210, 48, g);
    for (const [x, y, rr, col] of [[40, 16, 9, '#c23b5a'], [62, 30, 11, '#e36a85'], [92, 18, 8, '#f2a7b5'], [130, 30, 10, '#b02a46'], [168, 18, 9, '#e8c070']]) {
      for (let j = 0; j < 6; j++) ellipse(c, x + Math.cos(j) * rr * .45, y + Math.sin(j) * rr * .45, rr * .55, rr * .45, col, j);
      ellipse(c, x, y, rr * .3, rr * .3, '#7a1630');
    }
    rect(c, 210, 0, 280, 48, '#e9e4d8');
    const code = ['#e8402a', '#f29a1d', '#f2d21d', '#3aa14a', '#1d74c9', '#7a3fb0', '#e8e8e8', '#1a1a1a', '#e8402a', '#3aa14a', '#f2d21d', '#1d74c9'];
    code.forEach((col, i) => rect(c, 222 + i * 22, 12, 18, 24, col));
    text(c, 'RAF SIMONS', 500, 24, 13, '#e9e4d8', { font: F.black, weight: 400, spacing: 1 });
  }
  rings(c, [206, 486, 640], s.accent, 2);
}

const DRAW = { chiikawa: drawChiikawa, azumanga: drawAzumanga, ye: drawYe, balenciaga: drawBalenciaga, vetements: drawVetements, undercover: drawUndercover, 'raf-simons': drawRaf };

export function drawCueEdition(c, s) {
  const fn = s.theme && DRAW[s.theme];
  if (!fn) return;
  c.save();
  clip(c, 0, 700, () => fn(c, s));
  c.restore();
}
