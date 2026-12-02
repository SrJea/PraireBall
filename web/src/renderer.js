// Dibujo de la mesa, bolas, taco y guías sobre canvas (vista cenital, +x derecha, +y arriba).
import { v3, qrotate, vdist } from './vector.js';
import { tableFor, markingsFor, MODES } from './game-state.js';
import { isMiddlePocket } from './table.js';
import { modePhysics } from './game-state.js';

export const CLASSIC_SKIN = { id: 'classic-green', name: 'Clásico verde', cloth: '#1f7a3a', rail: '#5a3418' };
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function shade(h, f) {
  const [r, g, b] = hex2rgb(h);
  const m = (v) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
function paletteFor(skin) {
  if (skin.image) return { c: '#1c4a32', hi: '#2c6a48', lo: '#0f2a1c', cush: '#1d3a2a', cushHi: '#33573f' };
  return { c: skin.cloth, hi: shade(skin.cloth, 1.28), lo: shade(skin.cloth, 0.5), cush: shade(skin.cloth, 0.82), cushHi: shade(skin.cloth, 1.18) };
}
const CLOTHS_UNUSED = {
  verde: { name: 'Verde', c: '#1b7d47', hi: '#2fa062', lo: '#0e4a2a', cush: '#15683a', cushHi: '#2c9a5d' },
  azul: { name: 'Azul', c: '#1c619a', hi: '#2f86c9', lo: '#0f3a5f', cush: '#154f80', cushHi: '#2e7fba' },
  burdeos: { name: 'Burdeos', c: '#8b2b3b', hi: '#b3425a', lo: '#4f1521', cush: '#701f2e', cushHi: '#a23a4d' },
  gris: { name: 'Gris', c: '#5d6872', hi: '#7f8c98', lo: '#343b42', cush: '#4a545d', cushHi: '#6f7c88' },
};

const POOL_COLORS = ['', '#f2c500', '#1b4fb5', '#d62d20', '#5c2a8f', '#f07b16', '#0f8a46', '#8a1f2b', '#161616'];
const SNOOKER_COLORS = { 2: '#f2d21b', 3: '#0f8a3f', 4: '#7b4a1f', 5: '#1d4fd1', 6: '#f28bab', 7: '#141414' };
export const poolBallColor = (n) => POOL_COLORS[n > 8 ? n - 8 : n];
export const snookerBallColor = (c) => SNOOKER_COLORS[c];

function ballLook(kind) {
  switch (kind.t) {
    case 'cue': return { color: '#f7f4ea', dots: '#c0392b', dotR: 0.13 };
    case 'pool': return { color: poolBallColor(kind.n), stripe: kind.n > 8, number: kind.n };
    case 'red': return { color: '#c8141c', dots: 'rgba(0,0,0,0.28)', dotR: 0.1 };
    default: return { color: SNOOKER_COLORS[kind.c], dots: 'rgba(0,0,0,0.28)', dotR: 0.1 };
  }
}

const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);
const neg = (a) => v3(-a.x, -a.y, -a.z);

export function clipPolyline(pts, maxLen) {
  if (pts.length < 2) return pts;
  const out = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + d >= maxLen) {
      const f = (maxLen - acc) / d;
      out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      return out;
    }
    acc += d;
    out.push(b);
  }
  return out;
}

export { ballLook };
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = 'eightBall';
    this.skin = CLASSIC_SKIN; this.skinImg = null;
    this.hudH = 46;
    this.sideM = 66;
    this.W = 0; this.H = 0; this.dpr = 1;
    this.staticCanvas = document.createElement('canvas');
    this.shadeCache = null;
  }

  configure({ mode, skin, skinImg, hudH, sideM }) {
    if (mode) this.mode = mode;
    if (skin) { this.skin = skin; this.skinImg = skinImg || null; }
    if (hudH != null) this.hudH = hudH;
    if (sideM != null) this.sideM = sideM;
    this.resize(true);
  }

  resize(force = false) {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height));
    if (!force && W === this.W && H === this.H && dpr === this.dpr) return;
    this.W = W; this.H = H; this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.staticCanvas.width = this.canvas.width;
    this.staticCanvas.height = this.canvas.height;
    this.computeLayout();
    this.buildStatic();
    this.shadeCache = null;
  }

  computeLayout() {
    const spec = MODES[this.mode].spec;
    this.frameW = spec.style === 'snooker' ? 0.13 : 0.11;
    const hx = spec.length / 2 + spec.cushionWidth + this.frameW;
    const hy = spec.width / 2 + spec.cushionWidth + this.frameW;
    const availW = this.W - 2 * this.sideM, availH = this.H - this.hudH - 6;
    this.s = Math.min(availW / (2 * hx), availH / (2 * hy));
    this.cx = this.W / 2;
    this.cy = this.hudH + 3 + availH / 2;
    this.hx = hx; this.hy = hy;
    this.R = modePhysics(this.mode).R;
  }

  w2s(p) { return { x: this.cx + p.x * this.s, y: this.cy - p.y * this.s }; }
  s2w(x, y) { return { x: (x - this.cx) / this.s, y: (this.cy - y) / this.s }; }

  // ---------------- Capa estática ----------------
  buildStatic() {
    const c = this.staticCanvas.getContext('2d');
    const { dpr, s } = this;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    const spec = MODES[this.mode].spec;
    const table = tableFor(this.mode), m = markingsFor(this.mode);
    const cl = paletteFor(this.skin);
    const rail = this.skin.rail || '#5a3418';
    const photo = !!(this.skin.image && this.skinImg);
    const hl = spec.length / 2, hw = spec.width / 2, cw = spec.cushionWidth;
    const P = (x, y) => this.w2s({ x, y });

    // fondo
    // sala en penumbra con la lámpara sobre la mesa
    c.fillStyle = '#0a0806'; c.fillRect(0, 0, this.W, this.H);
    const lamp = c.createRadialGradient(this.cx, this.cy, 10, this.cx, this.cy, Math.max(this.W, this.H) * 0.75);
    lamp.addColorStop(0, 'rgba(255,214,150,0.20)'); lamp.addColorStop(0.45, 'rgba(120,80,40,0.10)'); lamp.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = lamp; c.fillRect(0, 0, this.W, this.H);
    // suelo de tarima apenas visible
    c.save(); c.globalAlpha = 0.05; c.strokeStyle = '#d9b48a'; c.lineWidth = 1;
    for (let yy = 0; yy < this.H; yy += 26) { c.beginPath(); c.moveTo(0, yy); c.lineTo(this.W, yy); c.stroke(); }
    c.restore();

    // sombra de la mesa + marco de madera
    const o = P(-this.hx, this.hy);
    const fw = 2 * this.hx * s, fh = 2 * this.hy * s;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
    roundRect(c, o.x, o.y, fw, fh, 0.05 * s);
    const wood = c.createLinearGradient(o.x, o.y, o.x, o.y + fh);
    wood.addColorStop(0, shade(rail, 1.12)); wood.addColorStop(0.5, rail); wood.addColorStop(1, shade(rail, 0.7));
    c.fillStyle = wood; c.fill();
    c.restore();
    // vetas
    c.save();
    roundRect(c, o.x, o.y, fw, fh, 0.05 * s); c.clip();
    c.globalAlpha = 0.12;
    for (let i = 0; i < 46; i++) {
      const yy = o.y + (i / 46) * fh + Math.sin(i * 12.9898) * 3;
      c.strokeStyle = i % 2 ? '#2a1507' : '#a0693c';
      c.lineWidth = 0.6 + (i % 3) * 0.4;
      c.beginPath(); c.moveTo(o.x, yy); c.bezierCurveTo(o.x + fw * 0.3, yy + 4, o.x + fw * 0.7, yy - 4, o.x + fw, yy); c.stroke();
    }
    c.restore();
    // bisel
    roundRect(c, o.x + 1.5, o.y + 1.5, fw - 3, fh - 3, 0.05 * s);
    c.strokeStyle = 'rgba(255,220,170,0.28)'; c.lineWidth = 1.5; c.stroke();

    // diamantes (solo mesas de pool)
    if (spec.style === 'pool') {
      c.fillStyle = '#e8d9b0';
      const off = cw + this.frameW * 0.5;
      const dia = (x, y) => {
        const p = P(x, y);
        c.save(); c.translate(p.x, p.y); c.rotate(Math.PI / 4);
        const r = Math.max(2.2, 0.0095 * s);
        c.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        c.restore();
      };
      for (const k of [1, 2, 3, 5, 6, 7]) {
        const x = -hl + (spec.length * k) / 8;
        dia(x, hw + off); dia(x, -hw - off);
      }
      for (const k of [1, 2, 3]) {
        const y = -hw + (spec.width * k) / 4;
        dia(-hl - off, y); dia(hl + off, y);
      }
    }

    // cantoneras metálicas alrededor de las troneras (quedan solo sobre la madera)
    for (const pk of table.pockets) {
      const q = this.w2s(pk.center), r = pk.radius * s;
      const gold = spec.style === 'snooker';
      const mg = c.createLinearGradient(q.x - r * 1.6, q.y - r * 1.6, q.x + r * 1.6, q.y + r * 1.6);
      if (gold) { mg.addColorStop(0, '#f7e3a1'); mg.addColorStop(0.45, '#b8862f'); mg.addColorStop(1, '#5e3f12'); }
      else { mg.addColorStop(0, '#f4f6f8'); mg.addColorStop(0.45, '#9aa3ab'); mg.addColorStop(1, '#3d4348'); }
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
      c.fillStyle = mg;
      c.beginPath(); c.arc(q.x, q.y, r * 1.5, 0, Math.PI * 2); c.fill();
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1;
      c.beginPath(); c.arc(q.x, q.y, r * 1.5 - 1, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
    }

    // hueco negro bajo las bandas: lo que no tape una banda es la boca de una tronera
    const cushAll = P(-hl - cw, hw + cw);
    c.fillStyle = '#050607';
    c.fillRect(cushAll.x, cushAll.y, (spec.length + 2 * cw) * s, (spec.width + 2 * cw) * s);

    // paño
    const f0 = P(-hl, hw);
    const cloth = c.createRadialGradient(this.cx, this.cy, 10, this.cx, this.cy, Math.max(spec.length, spec.width) * s * 0.62);
    cloth.addColorStop(0, cl.hi); cloth.addColorStop(0.55, cl.c); cloth.addColorStop(1, cl.lo);
    c.fillStyle = cloth;
    c.fillRect(f0.x, f0.y, spec.length * s, spec.width * s);
    if (!photo) {
      c.save();
      c.globalAlpha = 0.07;
      c.fillStyle = feltPattern(c);
      c.fillRect(f0.x, f0.y, spec.length * s, spec.width * s);
      c.restore();
    }
    if (photo) {
      const img = this.skinImg, pw = spec.length * s, ph = spec.width * s;
      const k = Math.max(pw / img.naturalWidth, ph / img.naturalHeight);
      const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
      c.save();
      c.beginPath(); c.rect(f0.x, f0.y, pw, ph); c.clip();
      c.drawImage(img, f0.x + (pw - dw) / 2, f0.y + (ph - dh) / 2, dw, dh);
      c.fillStyle = `rgba(8,40,22,${this.skin.overlay ?? 0.2})`;
      c.fillRect(f0.x, f0.y, pw, ph);
      c.restore();
    }
    // sombra interior de las bandas
    c.save();
    c.beginPath(); c.rect(f0.x, f0.y, spec.length * s, spec.width * s); c.clip();
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 0.035 * s;
    c.strokeRect(f0.x, f0.y, spec.length * s, spec.width * s);
    c.restore();
    // línea de nariz
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1;
    c.strokeRect(f0.x, f0.y, spec.length * s, spec.width * s);

    // troneras: cazoleta en la madera + agujero (radio de captura de la física)
    for (const pk of table.pockets) {
      const q = this.w2s(pk.center);
      const r = pk.radius * s;
      const rim = c.createRadialGradient(q.x, q.y, r * 0.97, q.x, q.y, r * 1.14);
      rim.addColorStop(0, '#0b0b0b'); rim.addColorStop(0.6, '#2a2018'); rim.addColorStop(1, 'rgba(40,28,18,0)');
      c.fillStyle = rim;
      c.beginPath(); c.arc(q.x, q.y, r * 1.14, 0, Math.PI * 2); c.fill();
      const g = c.createRadialGradient(q.x - r * 0.15, q.y - r * 0.15, 1, q.x, q.y, r);
      g.addColorStop(0, '#000'); g.addColorStop(0.85, '#050607'); g.addColorStop(1, '#14100c');
      c.fillStyle = g;
      c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.fill();
    }

    // bandas con la forma exacta de la física: tramo recto + nariz redondeada + mandíbula
    for (const poly of cushionPolygons(table)) {
      const pts = poly.pts.map((q) => this.w2s(q));
      c.beginPath();
      pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
      c.closePath();
      const a0 = this.w2s(poly.nose), a1 = this.w2s({ x: poly.nose.x + poly.n.x * cw, y: poly.nose.y + poly.n.y * cw });
      const gr = c.createLinearGradient(a0.x, a0.y, a1.x, a1.y);
      gr.addColorStop(0, cl.cushHi); gr.addColorStop(0.3, cl.cush); gr.addColorStop(1, cl.lo);
      c.fillStyle = gr; c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.stroke();
    }

    // marcas
    c.strokeStyle = photo ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.5)'; c.fillStyle = photo ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.65)'; c.lineWidth = Math.max(1, 0.0035 * s);
    const spot = (p, r = 0.0075) => { const q = this.w2s(p); c.beginPath(); c.arc(q.x, q.y, Math.max(1.6, r * s), 0, 7); c.fill(); };
    if (spec.style === 'snooker') {
      const a = P(m.baulkLineX, hw), b = P(m.baulkLineX, -hw);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      const bc = P(m.baulkLineX, 0);
      c.beginPath(); c.arc(bc.x, bc.y, m.dRadius * s, Math.PI / 2, Math.PI * 1.5); c.stroke();
      [m.yellowSpot, m.greenSpot, m.brownSpot, m.blueSpot, m.pinkSpot, m.blackSpot].forEach((p) => spot(p));
    } else {
      spot(m.headSpot); spot(m.footSpot);
      const a = P(m.headStringX, hw), b = P(m.headStringX, -hw);
      c.save(); c.setLineDash([2, 7]); c.globalAlpha = 0.35;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.restore();
    }

  }

  // ---------------- Frame dinámico ----------------
  draw(scene) {
    const { ctx, dpr, s } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(this.staticCanvas, 0, 0, this.W, this.H);
    const t = scene.time || 0;
    const table = tableFor(this.mode);

    // zona de bola en mano
    if (scene.zone && scene.zone !== 'none') this.drawZone(scene.zone, t);

    // troneras para cantar
    if (scene.callPockets) {
      for (const pk of table.pockets) {
        const q = this.w2s(pk.center);
        const chosen = scene.calledPocket === pk.id;
        const rr = (isMiddlePocket(pk.id) ? 0.1 : 0.13) * s;
        ctx.beginPath(); ctx.arc(q.x, q.y, rr + (chosen ? 0 : 2 * Math.sin(t * 5)), 0, 7);
        ctx.lineWidth = chosen ? 4 : 2.5;
        ctx.strokeStyle = chosen ? '#f2c14e' : 'rgba(255,255,255,0.75)';
        ctx.stroke();
        if (chosen) { ctx.fillStyle = 'rgba(242,193,78,0.25)'; ctx.fill(); }
      }
    }

    // guías (bajo las bolas)
    if (scene.guide) this.drawGuide(scene.guide);

    // sombras
    const R = this.R * s;
    ctx.save();
    const sh = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.25);
    sh.addColorStop(0, 'rgba(0,0,0,0.5)'); sh.addColorStop(0.7, 'rgba(0,0,0,0.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    for (const b of scene.balls) {
      if (!b.visible) continue;
      const p = this.w2s(b.pos);
      ctx.save(); ctx.translate(p.x + R * 0.28, p.y + R * 0.38);
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, R * 1.25, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.restore();

    // bolas
    for (const b of scene.balls) {
      if (!b.visible) continue;
      const p = this.w2s(b.pos);
      this.drawBall(p.x, p.y, R, ballLook(b.kind), b.orientation);
      if (b.id === 0 && scene.placing) {
        ctx.beginPath(); ctx.arc(p.x, p.y, R + 3, 0, 7);
        ctx.lineWidth = 3;
        ctx.strokeStyle = scene.placeValid ? 'rgba(120,255,160,0.95)' : 'rgba(255,70,70,0.95)';
        ctx.stroke();
        if (!scene.placeValid) { ctx.fillStyle = 'rgba(255,40,40,0.35)'; ctx.fill(); }
      }
      if (scene.highlightIds && scene.highlightIds.has(b.id)) {
        ctx.beginPath(); ctx.arc(p.x, p.y, R + 3 + 1.5 * Math.sin(t * 4), 0, 7);
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(242,193,78,0.7)'; ctx.stroke();
      }
    }

    // fantasma
    if (scene.guide && scene.guide.ghost) {
      const g = this.w2s(scene.guide.ghost);
      ctx.beginPath(); ctx.arc(g.x, g.y, R, 0, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
    }

    // reloj de tiro alrededor de la blanca
    if (scene.clock) {
      const cueB = scene.balls.find((b) => b.id === 0 && b.visible);
      if (cueB) {
        const p = this.w2s(cueB.pos), f = scene.clock.frac;
        const col = f > 0.5 ? '#59d98a' : f > 0.25 ? '#f2c14e' : '#ff5a4f';
        const rr = R + 7;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 7); ctx.stroke();
        ctx.lineWidth = 3; ctx.strokeStyle = col;
        if (f < 0.25) { ctx.shadowColor = col; ctx.shadowBlur = 8 + 6 * Math.sin(t * 12); }
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.stroke();
        ctx.restore();
        if (scene.clock.secs <= 10) {
          ctx.font = `800 ${Math.round(12 + R * 0.4)}px system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3;
          ctx.strokeText(String(scene.clock.secs), p.x, p.y - rr - 12);
          ctx.fillText(String(scene.clock.secs), p.x, p.y - rr - 12);
        }
      }
    }

    // efectos: bolas que caen, polvo de tiza, puntos flotantes
    if (scene.fx) this.drawFx(scene.fx, R);

    // taco
    if (scene.cue) this.drawCue(scene.cue);
  }

  drawFx(fx, R) {
    const { ctx } = this;
    for (const e of fx) {
      const u = Math.min(1, e.age / e.dur);
      const p = this.w2s(e.pos);
      if (e.kind === 'sink') {
        const k = 1 - u;
        ctx.save(); ctx.globalAlpha = k;
        this.drawBall(p.x, p.y, R * (0.35 + 0.65 * k), ballLook(e.ballKind), e.q);
        ctx.restore();
      } else if (e.kind === 'burst') {
        ctx.save();
        for (const pt of e.parts) {
          const d = pt.v * (1 - (1 - u) * (1 - u)) * R * 3;
          ctx.globalAlpha = (1 - u) * pt.a;
          ctx.fillStyle = e.color;
          ctx.beginPath(); ctx.arc(p.x + Math.cos(pt.ang) * d, p.y + Math.sin(pt.ang) * d, pt.r * (1 - u * 0.5), 0, 7); ctx.fill();
        }
        ctx.restore();
      } else if (e.kind === 'ring') {
        ctx.save(); ctx.globalAlpha = (1 - u) * 0.8;
        ctx.strokeStyle = e.color; ctx.lineWidth = 2.5 * (1 - u) + 0.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, R * (1 + 2.2 * u), 0, 7); ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'text') {
        ctx.save();
        ctx.globalAlpha = u < 0.7 ? 1 : (1 - u) / 0.3;
        const y = p.y - 18 - 30 * u;
        const size = Math.round(e.size || 22) * (u < 0.12 ? 0.6 + u / 0.3 : 1);
        ctx.font = `900 ${size}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(e.text, p.x, y);
        ctx.fillStyle = e.color || '#ffd75e'; ctx.fillText(e.text, p.x, y);
        ctx.restore();
      }
    }
  }

  drawZone(zone, t) {
    const { ctx, s } = this;
    const spec = MODES[this.mode].spec, m = markingsFor(this.mode);
    const hl = spec.length / 2, hw = spec.width / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -t * 12;
    if (zone === 'anywhere') {
      const a = this.w2s({ x: -hl, y: hw });
      ctx.fillRect(a.x, a.y, spec.length * s, spec.width * s);
    } else if (zone === 'behindHeadString') {
      const a = this.w2s({ x: -hl, y: hw });
      ctx.fillRect(a.x, a.y, (m.headStringX + hl) * s, spec.width * s);
      const l0 = this.w2s({ x: m.headStringX, y: hw }), l1 = this.w2s({ x: m.headStringX, y: -hw });
      ctx.beginPath(); ctx.moveTo(l0.x, l0.y); ctx.lineTo(l1.x, l1.y); ctx.stroke();
    } else if (zone === 'inD') {
      const c0 = this.w2s({ x: m.baulkLineX, y: 0 });
      ctx.beginPath(); ctx.arc(c0.x, c0.y, m.dRadius * s, Math.PI / 2, Math.PI * 1.5); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  drawGuide(g) {
    const { ctx } = this;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const ln of g.lines) {
      if (ln.pts.length < 2) continue;
      ctx.beginPath();
      ln.pts.forEach((p, i) => { const q = this.w2s(p); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); });
      ctx.setLineDash(ln.dash || []);
      ctx.strokeStyle = ln.color; ctx.lineWidth = ln.width || 1.6;
      ctx.stroke();
      // Puntos de rebote: vértices intermedios (guía geométrica) o cambios bruscos de dirección (guía física).
      const marks = [];
      if (ln.vertices) {
        for (let i = 1; i < ln.pts.length - 1; i++) marks.push(ln.pts[i]);
      } else if (ln.bounces) {
        for (let i = 1; i < ln.pts.length - 1; i++) {
          const a = ln.pts[i - 1], b = ln.pts[i], c = ln.pts[i + 1];
          const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y;
          const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
          if (lu < 1e-6 || lv < 1e-6) continue;
          if ((ux * vx + uy * vy) / (lu * lv) < 0.94) marks.push(b);
        }
      }
      ctx.setLineDash([]);
      for (const m of marks) {
        const q = this.w2s(m);
        ctx.beginPath(); ctx.arc(q.x, q.y, 3.2, 0, 7);
        ctx.fillStyle = ln.color; ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawBall(cx, cy, r, look, q) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = look.stripe ? '#f6f2e6' : look.color;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);

    const ex = qrotate(q, X), ey = qrotate(q, Y), ez = qrotate(q, Z);

    if (look.stripe) {
      // banda alrededor del eje local Y
      const lam0 = 0.62, N = 36;
      ctx.beginPath();
      for (let k = 0; k < N; k++) {
        const p0 = 2 * Math.PI * k / N, p1 = 2 * Math.PI * (k + 1) / N;
        const pt = (ph, lam) => {
          const cl = Math.cos(lam), sl = Math.sin(lam);
          const cp = Math.cos(ph) * cl, sp = Math.sin(ph) * cl;
          return { x: ex.x * cp + ez.x * sp + ey.x * sl, y: ex.y * cp + ez.y * sp + ey.y * sl, z: ex.z * cp + ez.z * sp + ey.z * sl };
        };
        const a = pt(p0, -lam0), b = pt(p1, -lam0), c = pt(p1, lam0), d = pt(p0, lam0);
        if ((a.z + b.z + c.z + d.z) / 4 < -0.02) continue;
        ctx.moveTo(a.x * r, -a.y * r); ctx.lineTo(b.x * r, -b.y * r); ctx.lineTo(c.x * r, -c.y * r); ctx.lineTo(d.x * r, -d.y * r); ctx.closePath();
      }
      ctx.fillStyle = look.color; ctx.fill();
    }

    if (look.number != null) {
      this.disc(r, ez, ex, ey, 0.46, '#f8f6ee', look.number, look.number === 8 || false);
      this.disc(r, neg(ez), ex, neg(ey), 0.46, '#f8f6ee', look.number);
    }
    if (look.dots) {
      const dr = look.dotR;
      ctx.fillStyle = look.dots;
      for (const a of [ex, ey, ez, neg(ex), neg(ey), neg(ez)]) {
        if (a.z < 0.08) continue;
        // elipse: disco tangente aproximado
        const sx = a.x * r, sy = -a.y * r;
        const mag = Math.hypot(a.x, a.y);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.atan2(-a.y, a.x));
        ctx.scale(Math.max(a.z, 0.2), 1);
        ctx.beginPath(); ctx.arc(0, 0, dr * r, 0, 7); ctx.fill();
        ctx.restore();
        void mag;
      }
    }

    // sombreado esférico (fijo respecto a la pantalla)
    if (!this.shadeCache || this.shadeCache.r !== r) {
      const g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.05, -r * 0.1, -r * 0.1, r * 1.05);
      g.addColorStop(0, 'rgba(255,255,255,0.75)');
      g.addColorStop(0.18, 'rgba(255,255,255,0.22)');
      g.addColorStop(0.5, 'rgba(0,0,0,0)');
      g.addColorStop(0.85, 'rgba(0,0,0,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0.6)');
      this.shadeCache = { r, g };
    }
    ctx.fillStyle = this.shadeCache.g;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
  }

  /** Disco tangente (con número) sobre la esfera, proyección ortográfica exacta del plano tangente. */
  disc(r, D, T1, T2, rho, fill, number) {
    if (D.z < 0.04) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.transform(T1.x * r, -T1.y * r, T2.x * r, -T2.y * r, D.x * r, -D.y * r);
    ctx.scale(0.01, 0.01);
    ctx.globalAlpha = Math.min(1, (D.z - 0.04) * 6);
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(0, 0, rho * 100, 0, Math.PI * 2); ctx.fill();
    if (number != null) {
      ctx.fillStyle = '#111';
      ctx.font = `bold ${number >= 10 ? 44 : 56}px Arial, Helvetica, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      // el eje v del plano apunta hacia +T2 (arriba en el espacio local), el eje y del canvas hacia abajo
      ctx.scale(1, -1);
      ctx.fillText(String(number), 0, 3);
    }
    ctx.restore();
  }

  drawCue(c) {
    const { ctx, s } = this;
    const p = this.w2s(c.pos);
    const Rpx = this.R * s;
    const tipX = -(Rpx + 3 + c.pull * s);
    const Lc = Math.min(1.5 * s, Math.max(this.W, this.H) * 0.9);
    const hwTip = Math.max(2.1, 0.0062 * s), hwButt = Math.max(5, 0.0155 * s);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-c.angle);
    ctx.translate(0, -(c.lateral || 0) * s);
    const poly = () => {
      ctx.beginPath();
      ctx.moveTo(tipX, -hwTip); ctx.lineTo(tipX - Lc, -hwButt); ctx.lineTo(tipX - Lc, hwButt); ctx.lineTo(tipX, hwTip); ctx.closePath();
    };
    // sombra
    ctx.save(); ctx.translate(4, 6); poly(); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill(); ctx.restore();
    ctx.save();
    poly(); ctx.clip();
    const g = ctx.createLinearGradient(0, -hwButt, 0, hwButt);
    g.addColorStop(0, '#c99a62'); g.addColorStop(0.35, '#f4dcae'); g.addColorStop(0.7, '#d4a86c'); g.addColorStop(1, '#8e6334');
    ctx.fillStyle = g; ctx.fillRect(tipX - Lc, -hwButt, Lc, hwButt * 2);
    // punta y férula
    ctx.fillStyle = '#2b6fb6'; ctx.fillRect(tipX - 0.007 * s, -hwButt, 0.007 * s, hwButt * 2);
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(tipX - 0.03 * s, -hwButt, 0.023 * s, hwButt * 2);
    // empuñadura
    const gr = ctx.createLinearGradient(0, -hwButt, 0, hwButt);
    gr.addColorStop(0, '#1a1a1a'); gr.addColorStop(0.4, '#4a3a30'); gr.addColorStop(1, '#0e0e0e');
    ctx.fillStyle = gr; ctx.fillRect(tipX - Lc * 0.8, -hwButt, Lc * 0.28, hwButt * 2);
    ctx.fillStyle = '#6a2b1b'; ctx.fillRect(tipX - Lc, -hwButt, Lc * 0.2, hwButt * 2);
    ctx.fillStyle = '#d9b341'; ctx.fillRect(tipX - Lc * 0.8, -hwButt, 2, hwButt * 2);
    ctx.restore();
    ctx.restore();
  }
}

let _felt = null;
function feltPattern(c) {
  if (!_felt) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'); const im = g.createImageData(128, 128);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 0 : 255;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 40 + Math.random() * 120;
    }
    g.putImageData(im, 0, 0); _felt = cv;
  }
  return c.createPattern(_felt, 'repeat');
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export { vdist };


/** Polígonos de las bandas a partir de la geometría de colisión (segmentos + narices + mandíbulas). */
export function cushionPolygons(table) {
  const near = (p, jaw) => Math.abs(Math.hypot(p.x - jaw.center.x, p.y - jaw.center.y) - jaw.radius) < 1e-6;
  const jawSegs = table.segments.filter((sg) => !sg.isRail);
  function endChain(E) {
    const jaw = table.jaws.find((j) => near(E, j));
    if (!jaw) return [E];
    let nose = null, far = null;
    for (const sg of jawSegs) {
      if (near(sg.a, jaw)) { nose = sg.a; far = sg.b; break; }
      if (near(sg.b, jaw)) { nose = sg.b; far = sg.a; break; }
    }
    if (!nose) return [E];
    const c = jaw.center;
    const a0 = Math.atan2(E.y - c.y, E.x - c.x);
    let da = Math.atan2(nose.y - c.y, nose.x - c.x) - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const chain = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (da * i) / n;
      chain.push({ x: c.x + jaw.radius * Math.cos(a), y: c.y + jaw.radius * Math.sin(a) });
    }
    chain.push(far);
    return chain; // desde el extremo del tramo hasta el extremo exterior de la mandíbula
  }
  const out = [];
  for (const sg of table.segments) {
    if (!sg.isRail) continue;
    const ca = endChain(sg.a), cb = endChain(sg.b);
    const pts = [...ca.slice().reverse(), ...cb];
    const ux = sg.b.x - sg.a.x, uy = sg.b.y - sg.a.y, L = Math.hypot(ux, uy);
    let n = { x: -uy / L, y: ux / L };
    const mid = { x: (sg.a.x + sg.b.x) / 2, y: (sg.a.y + sg.b.y) / 2 };
    if (n.x * mid.x + n.y * mid.y < 0) n = { x: -n.x, y: -n.y };
    out.push({ pts, nose: sg.a, n });
  }
  return out;
}
