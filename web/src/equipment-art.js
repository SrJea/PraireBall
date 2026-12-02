// Acabados originales y procedurales. Solo afectan a la presentación.
export const BALL_SKINS = [
  { id: 'classic', name: 'Clásicas', description: 'Resina pulida', shine: .78 },
  { id: 'pearl', name: 'Nácar', description: 'Reflejo perlado', shine: .92 },
  { id: 'satin', name: 'Satinadas', description: 'Brillo suave', shine: .3 },
  { id: 'aurora', name: 'Aurora', description: 'Destellos turquesa', shine: .82 },
];

export const CUE_SKINS = [
  { id: 'ash', name: 'Fresno', description: 'Madera y latón', shaft: ['#c99a62', '#f4dcae', '#d4a86c', '#8e6334'], butt: '#6a2b1b', grip: '#35291f', metal: '#d9b341', inlay: '#efdbb8' },
  { id: 'walnut', name: 'Nogal', description: 'Cobre y nogal oscuro', shaft: ['#96653f', '#dfb780', '#ba8955', '#684027'], butt: '#392017', grip: '#69412d', metal: '#d99871', inlay: '#f0d7b3' },
  { id: 'carbon', name: 'Carbono', description: 'Grafito y plata', shaft: ['#151c25', '#6a7b8b', '#303c49', '#0b1119'], butt: '#101a24', grip: '#202e3a', metal: '#b7d3de', inlay: '#5bd7df' },
  { id: 'aurora', name: 'Aurora', description: 'Índigo y turquesa', shaft: ['#647b87', '#e3ece5', '#a8bdc2', '#435d70'], butt: '#34234e', grip: '#174a50', metal: '#63e5d1', inlay: '#d2b0ef' },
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
  c.fillStyle = skin.grip; c.fillRect(210, 0, 280, 48);
  c.strokeStyle = '#ffffff22'; c.lineWidth = 1;
  for (let x = 216; x < 484; x += 8) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x - 9, 48); c.stroke();
  }
  c.fillStyle = skin.inlay;
  for (const x of [65, 130, 530]) {
    c.beginPath(); c.moveTo(x - 26, 24); c.lineTo(x, 13);
    c.lineTo(x + 26, 24); c.lineTo(x, 35); c.closePath(); c.fill();
  }
  const polish = c.createLinearGradient(0, 0, 0, 48);
  polish.addColorStop(0, '#00000066'); polish.addColorStop(.38, '#ffffff33');
  polish.addColorStop(.65, '#ffffff00'); polish.addColorStop(1, '#00000088');
  c.fillStyle = polish; c.fillRect(0, 0, 1004, 48);
  c.fillStyle = skin.metal;
  for (const x of [14, 201, 485]) c.fillRect(x, 0, 4, 48);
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
  for (const [x, color, number] of [[30, '#d62d20', '3'], [70, '#1b4fb5', '2'], [110, '#161616', '8']]) {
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
