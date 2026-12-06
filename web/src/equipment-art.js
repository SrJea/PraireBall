import { THEMED_CUES, drawCueEdition } from './cue-editions.js';
// Acabados originales y procedurales. Solo afectan a la presentación.
// palette: colores propios del juego (pool 1-8, roja, colores de snooker y blanca).
// Los tonos se mantienen reconocibles: el amarillo sigue siendo amarillo, etc.
export const BALL_SKINS = [
  { id: 'classic', name: 'Clásicas', description: 'Resina pulida', shine: .78 },
  { id: 'pearl', name: 'Nácar', description: 'Reflejo perlado', shine: .92 },
  { id: 'satin', name: 'Satinadas', description: 'Brillo suave', shine: .3 },
  { id: 'aurora', name: 'Aurora', description: 'Destellos turquesa', shine: .82 },
  { id: 'marble', name: 'Mármol', description: 'Vetas blancas', shine: .7 },
  { id: 'pastel', name: 'Pastel', description: 'Colores suaves', shine: .55,
    palette: { pool: ['', '#f3d56b', '#7fa6e6', '#ec8a83', '#ad94dc', '#f5ad78', '#82cba0', '#c47f8c', '#474753'], red: '#e57b82',
      snooker: { 2: '#f2dc7c', 3: '#7fcb98', 4: '#b18a68', 5: '#7fa6e6', 6: '#f5b4c8', 7: '#474753' }, cue: '#fffaf0' } },
  { id: 'neon', name: 'Neón', description: 'Saturadas con halo', shine: .9,
    palette: { pool: ['', '#ffe600', '#1f6bff', '#ff2a4d', '#a020ff', '#ff7a00', '#00d66b', '#d0105a', '#0d0d14'], red: '#ff1f3d',
      snooker: { 2: '#ffe600', 3: '#00d66b', 4: '#b0601f', 5: '#1f6bff', 6: '#ff6fb0', 7: '#0d0d14' }, cue: '#ffffff' } },
  { id: 'midnight', name: 'Joya', description: 'Tonos profundos metalizados', shine: .95,
    palette: { pool: ['', '#d9a521', '#1d3f95', '#a3161d', '#4b1f78', '#d0601a', '#0d6b3b', '#6a1424', '#0b0b0b'], red: '#9e1218',
      snooker: { 2: '#d9a521', 3: '#0d6b3b', 4: '#6b3d17', 5: '#1d3f95', 6: '#e07c9c', 7: '#0b0b0b' }, cue: '#f4f1e8' } },
  { id: 'vintage', name: 'Marfil', description: 'Bolas antiguas, tonos gastados', shine: .45,
    palette: { pool: ['', '#d8b44a', '#2f5578', '#a8392d', '#5b3e6b', '#c9763a', '#3e7050', '#6e2e2b', '#1d1a17'], red: '#a3282a',
      snooker: { 2: '#d8b44a', 3: '#3e7050', 4: '#6d4526', 5: '#2f5578', 6: '#d99a9a', 7: '#1d1a17' }, cue: '#efe3c4' } },
  // Exclusivas del modo carrera
  { id: 'galaxy', name: 'Galaxia', description: 'Tienda de la carrera', unlock: 'ball:galaxy', shine: .85,
    palette: { pool: ['', '#f5c542', '#3b5bff', '#ff4170', '#9b4dff', '#ff8a3d', '#21c48a', '#c2306e', '#0a0a1a'], red: '#e8304f',
      snooker: { 2: '#f5c542', 3: '#21c48a', 4: '#9a5b2a', 5: '#3b5bff', 6: '#ff8fc0', 7: '#0a0a1a' }, cue: '#eef2ff' } },
  { id: 'gold', name: 'Oro', description: 'Campeón del Mundo', unlock: 'ball:gold', shine: 1,
    palette: { pool: ['', '#f2c230', '#2547a8', '#c4241c', '#5a2a90', '#e2741c', '#13804a', '#7c1a2a', '#141008'], red: '#c01a1e',
      snooker: { 2: '#f2c230', 3: '#13804a', 4: '#7a4a1c', 5: '#2547a8', 6: '#f09ab4', 7: '#141008' }, cue: '#f8ecc4' } },
  // Exclusivas de las cajas de premio
  { id: 'candy', name: 'Caramelo', description: 'Caja de premio · común', unlock: 'ball:crate-candy', shine: .88,
    palette: { pool: ['', '#ffd84d', '#4d9bff', '#ff5470', '#c26bff', '#ff9a3c', '#3ddc84', '#e0457b', '#2a2233'], red: '#ff4a5f',
      snooker: { 2: '#ffd84d', 3: '#3ddc84', 4: '#c0763a', 5: '#4d9bff', 6: '#ffa3c7', 7: '#2a2233' }, cue: '#fffdf7' } },
  { id: 'sunset', name: 'Atardecer', description: 'Caja de premio · común', unlock: 'ball:crate-sunset', shine: .7,
    palette: { pool: ['', '#f6c445', '#3d5fa8', '#e2563b', '#7a4a9e', '#f08a2c', '#4f8c5a', '#b23c50', '#2b1b1b'], red: '#d9452e',
      snooker: { 2: '#f6c445', 3: '#4f8c5a', 4: '#94522a', 5: '#3d5fa8', 6: '#f29c9c', 7: '#2b1b1b' }, cue: '#fff1de' } },
  { id: 'ruby', name: 'Rubí', description: 'Caja de premio · rara', unlock: 'ball:crate-ruby', shine: .97,
    palette: { pool: ['', '#f0b72f', '#2340a0', '#b80f2a', '#561d86', '#e0601c', '#0f7a46', '#7d0b22', '#120709'], red: '#b30d27',
      snooker: { 2: '#f0b72f', 3: '#0f7a46', 4: '#73391a', 5: '#2340a0', 6: '#f08aa8', 7: '#120709' }, cue: '#fff4f4' } },
  { id: 'emerald', name: 'Esmeralda', description: 'Caja de premio · épica', unlock: 'ball:crate-emerald', shine: .98,
    palette: { pool: ['', '#e8c23a', '#1f4fae', '#c21d32', '#5b2a96', '#e4782a', '#00a86b', '#80213a', '#06140e'], red: '#c01b30',
      snooker: { 2: '#e8c23a', 3: '#00a86b', 4: '#7a4a22', 5: '#1f4fae', 6: '#f3a2bb', 7: '#06140e' }, cue: '#f1fff8' } },
  { id: 'obsidian', name: 'Obsidiana', description: 'Caja de premio · legendaria', unlock: 'ball:crate-obsidian', shine: 1,
    palette: { pool: ['', '#ffcf3a', '#3a6dff', '#ff3048', '#b04dff', '#ff8424', '#22e08a', '#ff3d8b', '#050507'], red: '#ff2a44',
      snooker: { 2: '#ffcf3a', 3: '#22e08a', 4: '#c27a3a', 5: '#3a6dff', 6: '#ff9ccc', 7: '#050507' }, cue: '#f7f7ff' } },
];

// grip: null = sin forro (estilo snooker); points: puntas empalmadas; rings: anillas en la culata.
export const CUE_SKINS = [
  { id: 'ash', name: 'Fresno', description: 'Madera y latón', shaft: ['#c99a62', '#f4dcae', '#d4a86c', '#8e6334'], butt: '#6a2b1b', grip: '#35291f', metal: '#d9b341', inlay: '#efdbb8' },
  { id: 'walnut', name: 'Nogal', description: 'Cobre y nogal oscuro', shaft: ['#96653f', '#dfb780', '#ba8955', '#684027'], butt: '#392017', grip: '#69412d', metal: '#d99871', inlay: '#f0d7b3' },
  { id: 'carbon', name: 'Carbono', description: 'Grafito y plata', shaft: ['#151c25', '#6a7b8b', '#303c49', '#0b1119'], butt: '#101a24', grip: '#202e3a', metal: '#b7d3de', inlay: '#5bd7df' },
  { id: 'aurora', name: 'Aurora', description: 'Índigo y turquesa', shaft: ['#647b87', '#e3ece5', '#a8bdc2', '#435d70'], butt: '#34234e', grip: '#174a50', metal: '#63e5d1', inlay: '#d2b0ef' },
  { id: 'maple', name: 'Arce snooker', description: 'Arce claro con puntas de ébano', shaft: ['#d9b77f', '#fbecc9', '#e6c890', '#a98451'], butt: '#1b1411', grip: null, points: '#1b1411', metal: '#c9c4b8', inlay: null },
  { id: 'ebony', name: 'Ébano y oro', description: 'Negro profundo con anillas doradas', shaft: ['#c79d63', '#f2d9a6', '#d1a66b', '#8a6035'], butt: '#0d0b0a', grip: null, points: '#0d0b0a', rings: '#e2b74a', metal: '#e2b74a', inlay: '#e2b74a' },
  { id: 'cherry', name: 'Cerezo', description: 'Madera rojiza y forro crema', shaft: ['#b8814f', '#ecc795', '#c9965f', '#7f532c'], butt: '#7a2418', grip: '#e9dcc0', metal: '#c0c4c8', inlay: '#f2e2c4', rings: '#f2e2c4' },
  { id: 'prairie', name: 'Pradera', description: 'Verde musgo y cuero', shaft: ['#c49a62', '#f0d8a8', '#d2a76c', '#8c6234'], butt: '#2f4a2a', grip: '#6b4a2c', metal: '#c8a464', inlay: '#e8d9a8', points: '#2f4a2a' },
  { id: 'cobra', name: 'Cobra', description: 'Tienda de la carrera', unlock: 'cue:cobra', shaft: ['#c49a62', '#f0d8a8', '#d2a76c', '#8c6234'], butt: '#16301a', grip: '#0c1a0e', metal: '#9be36a', inlay: '#9be36a', points: '#16301a' },
  { id: 'champion', name: 'Campeón', description: 'Ganador de las Finales', unlock: 'cue:champion', shaft: ['#d6ad6a', '#fbe6b8', '#e2bd7c', '#9a6c35'], butt: '#0b0a09', grip: null, points: '#0b0a09', rings: '#f2c94c', metal: '#f2c94c', inlay: '#f2c94c' },
  { id: 'ice', name: 'Hielo', description: 'Blanco y azul glaciar', shaft: ['#9fb2bf', '#f4f8fa', '#cfdbe2', '#7890a0'], butt: '#e8eef2', grip: '#2b5a7a', metal: '#9fd6f2', inlay: '#4aa6d9', rings: '#4aa6d9' },
  // Exclusivos de las cajas de premio
  { id: 'sakura', name: 'Sakura', description: 'Caja de premio · común', unlock: 'cue:crate-sakura', shaft: ['#d2a978', '#f8e4c4', '#e0bb8c', '#9c7246'], butt: '#f3c1cf', grip: '#ffffff', metal: '#e8a3b8', inlay: '#c2577a', rings: '#c2577a' },
  { id: 'arena', name: 'Arena', description: 'Caja de premio · común', unlock: 'cue:crate-arena', shaft: ['#cfa877', '#f6e2bd', '#dcb985', '#9a7449'], butt: '#c9a46a', grip: '#7a5a36', metal: '#e6d2a4', inlay: '#7a5a36' },
  { id: 'lava', name: 'Lava', description: 'Caja de premio · rara', unlock: 'cue:crate-lava', shaft: ['#2a1a16', '#7a4a3a', '#4a2a22', '#160c0a'], butt: '#1a0c08', grip: '#3a1208', metal: '#ff6a1a', inlay: '#ff6a1a', rings: '#ffb03a', points: '#ff4a10' },
  { id: 'neon-cue', name: 'Neón', description: 'Caja de premio · épica', unlock: 'cue:crate-neon', shaft: ['#141826', '#5a6a8a', '#28304a', '#0a0c14'], butt: '#0c0f1c', grip: '#151a30', metal: '#3dfcff', inlay: '#ff3df2', rings: '#3dfcff' },
  { id: 'dragon', name: 'Dragón', description: 'Caja de premio · legendaria', unlock: 'cue:crate-dragon', shaft: ['#d6ad6a', '#fbe6b8', '#e2bd7c', '#9a6c35'], butt: '#5a0a0e', grip: null, points: '#2a0406', rings: '#ffcf3a', metal: '#ffcf3a', inlay: '#ff3a2a' },
  ...THEMED_CUES,
];

export const ballSkinFor = id => BALL_SKINS.find(s => s.id === id) || BALL_SKINS[0];
export const cueSkinFor = id => CUE_SKINS.find(s => s.id === id) || CUE_SKINS[0];

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  return c;
}

const ballCache = new Map(), cueCache = new Map();

export function ballFinishTexture(id) {
  const skin = ballSkinFor(id);
  if (ballCache.has(skin.id)) return ballCache.get(skin.id);
  const texture = canvas(128, 128), c = texture.getContext('2d');
  if (skin.id === 'pearl' || skin.id === 'aurora') {
    const pearl = skin.id === 'pearl';
    const sheen = c.createLinearGradient(0, 0, 128, 128);
    sheen.addColorStop(0, pearl ? '#fff1cb88' : '#63ffe877');
    sheen.addColorStop(.38, '#ffffff00');
    sheen.addColorStop(.7, '#ffffff00');
    sheen.addColorStop(1, pearl ? '#b7caff55' : '#c785ff77');
    c.fillStyle = sheen;
    c.fillRect(0, 0, 128, 128);
    c.lineWidth = pearl ? 2 : 3;
    c.strokeStyle = pearl ? '#fff8db88' : '#83ffe3bb';
    c.beginPath(); c.arc(64, 64, 58, Math.PI * 1.05, Math.PI * 1.75); c.stroke();
    c.strokeStyle = pearl ? '#dae5ff66' : '#d09afaaa';
    c.beginPath(); c.arc(64, 64, 58, .12, Math.PI * .6); c.stroke();
  } else if (skin.id === 'marble') {
    // vetas deterministas: mismo resultado en cada carga
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 7; k++) {
      c.strokeStyle = `rgba(255,255,255,${.18 + rnd() * .25})`; c.lineWidth = .8 + rnd() * 1.6;
      let x = rnd() * 128, y = 0; c.beginPath(); c.moveTo(x, y);
      while (y < 128) { const nx = x + (rnd() - .5) * 26, ny = y + 8 + rnd() * 14; c.quadraticCurveTo(x + (rnd() - .5) * 20, (y + ny) / 2, nx, ny); x = nx; y = ny; }
      c.stroke();
    }
  } else if (skin.id === 'neon') {
    const halo = c.createRadialGradient(64, 64, 44, 64, 64, 64);
    halo.addColorStop(0, '#ffffff00'); halo.addColorStop(.8, '#ffffff30'); halo.addColorStop(1, '#ffffff70');
    c.fillStyle = halo; c.fillRect(0, 0, 128, 128);
  } else if (skin.id === 'midnight') {
    const metal = c.createLinearGradient(0, 20, 128, 108);
    for (const [st, a] of [[0, .0], [.3, .22], [.42, .0], [.6, .16], [.72, 0], [1, .1]]) metal.addColorStop(st, `rgba(255,240,210,${a})`);
    c.fillStyle = metal; c.fillRect(0, 0, 128, 128);
  } else if (skin.id === 'vintage') {
    c.fillStyle = 'rgba(120,80,30,.16)'; c.fillRect(0, 0, 128, 128);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.strokeStyle = 'rgba(40,25,10,.18)'; c.lineWidth = .6;
    for (let k = 0; k < 18; k++) { const x = rnd() * 128, y = rnd() * 128; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - .5) * 22, y + (rnd() - .5) * 22); c.stroke(); }
  } else if (skin.id === 'galaxy') {
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const neb = c.createRadialGradient(40, 40, 0, 64, 64, 80);
    neb.addColorStop(0, '#b38cff40'); neb.addColorStop(1, '#2040ff10');
    c.fillStyle = neb; c.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(255,255,255,${.3 + rnd() * .6})`; c.fillRect(rnd() * 128, rnd() * 128, 1.3, 1.3); }
  } else if (skin.id === 'gold') {
    const g = c.createLinearGradient(0, 0, 128, 128);
    for (const [st, a] of [[0, .35], [.35, .05], [.5, .3], [.65, .05], [1, .25]]) g.addColorStop(st, `rgba(255,214,110,${a})`);
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  } else if (skin.id === 'pastel') {
    const soft = c.createRadialGradient(45, 37, 0, 64, 64, 70);
    soft.addColorStop(0, '#ffffff30'); soft.addColorStop(1, '#ffffff08');
    c.fillStyle = soft; c.fillRect(0, 0, 128, 128);
  } else if (skin.id === 'satin') {
    const soft = c.createRadialGradient(45, 37, 0, 64, 64, 70);
    soft.addColorStop(0, '#fff8ed24'); soft.addColorStop(1, '#ffffff00');
    c.fillStyle = soft; c.fillRect(0, 0, 128, 128);
  }
  ballCache.set(skin.id, texture);
  return texture;
}

export function cueTexture(id) {
  const skin = cueSkinFor(id);
  if (cueCache.has(skin.id)) return cueCache.get(skin.id);
  const texture = canvas(1024, 48), c = texture.getContext('2d');
  const shaft = c.createLinearGradient(0, 0, 0, 48);
  [0, .35, .7, 1].forEach((stop, i) => shaft.addColorStop(stop, skin.shaft[i]));
  c.fillStyle = shaft; c.fillRect(0, 0, 1024, 48);
  c.strokeStyle = skin.id === 'carbon' ? '#d5efff18' : '#4a230b22';
  c.lineWidth = .6;
  for (let i = 0; i < 16; i++) {
    c.beginPath(); c.moveTo(330, i * 3);
    c.bezierCurveTo(520, i * 3 + 3, 780, i * 3 - 3, 1000, i * 3); c.stroke();
  }
  c.fillStyle = skin.butt; c.fillRect(0, 0, 210, 48);
  if (skin.grip) {
    c.fillStyle = skin.grip; c.fillRect(210, 0, 280, 48);
    c.strokeStyle = '#ffffff22'; c.lineWidth = 1;
    for (let x = 216; x < 484; x += 8) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x - 9, 48); c.stroke();
    }
  } else {
    c.fillStyle = skin.butt; c.fillRect(210, 0, 160, 48);
  }
  if (skin.points) {
    // puntas empalmadas: la madera oscura entra en punta en el fuste
    const x0 = skin.grip ? 490 : 370, len = skin.grip ? 150 : 230;
    c.fillStyle = skin.points;
    for (const [y0, y1, tip] of [[0, 18, 4], [30, 48, 44], [10, 38, 24]]) {
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + len * (tip === 24 ? .8 : 1), tip); c.lineTo(x0, y1); c.closePath(); c.fill();
    }
  }
  if (skin.rings) {
    c.fillStyle = skin.rings;
    for (const x of [24, 34, 190, 196]) c.fillRect(x, 0, 3, 48);
  }
  if (skin.inlay) {
    c.fillStyle = skin.inlay;
    for (const x of skin.grip ? [65, 130, 530] : [65, 130]) {
      c.beginPath(); c.moveTo(x - 26, 24); c.lineTo(x, 13);
      c.lineTo(x + 26, 24); c.lineTo(x, 35); c.closePath(); c.fill();
    }
  }
  drawCueEdition(c, skin);
  const polish = c.createLinearGradient(0, 0, 0, 48);
  polish.addColorStop(0, '#00000066'); polish.addColorStop(.38, '#ffffff33');
  polish.addColorStop(.65, '#ffffff00'); polish.addColorStop(1, '#00000088');
  c.fillStyle = polish; c.fillRect(0, 0, 1004, 48);
  c.fillStyle = skin.metal;
  for (const x of skin.grip ? [14, 201, 485] : [14, 201]) c.fillRect(x, 0, 4, 48);
  c.fillStyle = '#11171a'; c.fillRect(0, 0, 10, 48);
  c.fillStyle = '#edece2'; c.fillRect(1004, 0, 15, 48);
  c.fillStyle = '#327aa1'; c.fillRect(1019, 0, 5, 48);
  cueCache.set(skin.id, texture);
  return texture;
}

// La vista previa utiliza las mismas texturas que la partida.
export function drawEquipmentPreview(target, kind, id) {
  const c = target.getContext('2d');
  c.clearRect(0, 0, target.width, target.height);
  c.setTransform(target.width / 140, 0, 0, target.height / 50, 0, 0);
  if (kind === 'cue') {
    c.save(); c.translate(5, 27); c.rotate(-.05);
    c.beginPath(); c.moveTo(0, -6); c.lineTo(130, -2);
    c.lineTo(130, 2); c.lineTo(0, 6); c.closePath(); c.clip();
    c.drawImage(cueTexture(id), 0, -6, 130, 12); c.restore();
    return;
  }
  const finish = ballFinishTexture(id), skin = ballSkinFor(id);
  const pal = skin.palette?.pool;
  for (const [x, color, number] of [[30, pal ? pal[3] : '#d62d20', '3'], [70, pal ? pal[2] : '#1b4fb5', '2'], [110, pal ? pal[8] : '#161616', '8']]) {
    c.save(); c.beginPath(); c.arc(x, 25, 16, 0, Math.PI * 2); c.clip();
    c.fillStyle = color; c.fillRect(x - 16, 9, 32, 32);
    c.drawImage(finish, x - 16, 9, 32, 32);
    c.fillStyle = '#f8f6ee'; c.beginPath(); c.arc(x, 26, 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#111'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText(number, x, 30);
    c.fillStyle = `rgba(255,249,223,${skin.shine})`;
    c.beginPath(); c.ellipse(x - 4, 15, 5, 2.5, -.3, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}
