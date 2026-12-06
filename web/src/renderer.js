// Dibujo de la mesa, bolas, taco y guías sobre canvas (vista cenital, +x derecha, +y arriba).
import { v3, qrotate, vdist } from './vector.js';
import { tableFor, markingsFor, MODES } from './game-state.js';
import { isMiddlePocket } from './table.js';
import { modePhysics } from './game-state.js';
import { drawRoom, drawFrame, drawCloth, drawPocketPlates, drawPockets, drawCushions, drawMarkings } from './table-art.js';
import { ballSkinFor, cueSkinFor, ballFinishTexture, cueTexture } from './equipment-art.js';
export { cushionPolygons } from './table-art.js';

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

const POOL_COLORS = ['', '#f2c500', '#1b4fb5', '#d62d20', '#5c2a8f', '#f07b16', '#0f8a46', '#8a1f2b', '#161616'];
const SNOOKER_COLORS = { 2: '#f2d21b', 3: '#0f8a3f', 4: '#7b4a1f', 5: '#1d4fd1', 6: '#f28bab', 7: '#141414' };
export const poolBallColor = (n) => POOL_COLORS[n > 8 ? n - 8 : n];
export const snookerBallColor = (c) => SNOOKER_COLORS[c];

function ballLook(kind, skin) {
  const pal = skin?.palette;
  switch (kind.t) {
    case 'cue': return { color: pal?.cue || '#f7f4ea', dots: '#c0392b', dotR: 0.13 };
    case 'pool': { const n = kind.n > 8 ? kind.n - 8 : kind.n; return { color: pal ? pal.pool[n] : poolBallColor(kind.n), stripe: kind.n > 8, number: kind.n }; }
    case 'red': return { color: pal?.red || '#c8141c', dots: 'rgba(0,0,0,0.28)', dotR: 0.1 };
    case 'pyr': return { color: '#f4eedc', number: kind.n, ivory: true };
    case 'pyrcue': return { color: '#c4161c', dots: 'rgba(0,0,0,0.25)', dotR: 0.1 };
    default: return { color: pal?.snooker[kind.c] || SNOOKER_COLORS[kind.c], dots: 'rgba(0,0,0,0.28)', dotR: 0.1 };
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
    this.ballSkin = ballSkinFor('classic'); this.ballFinish = ballFinishTexture('classic');
    this.cueSkin = cueSkinFor('ash'); this.cueMaterial = cueTexture('ash');
    this.hudH = 46;
    this.sideM = 66;
    this.W = 0; this.H = 0; this.dpr = 1;
    this.staticCanvas = document.createElement('canvas');
  }

  configure({ mode, skin, skinImg, hudH, sideM, ballSkin, cueSkin }) {
    if (mode) this.mode = mode;
    if (skin) { this.skin = skin; this.skinImg = skinImg || null; }
    if (hudH != null) this.hudH = hudH;
    if (sideM != null) this.sideM = sideM;
    if (ballSkin != null) { this.ballSkin = ballSkinFor(ballSkin); this.ballFinish = ballFinishTexture(ballSkin); }
    if (cueSkin != null) { this.cueSkin = cueSkinFor(cueSkin); this.cueMaterial = cueTexture(cueSkin); }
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
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    const spec = MODES[this.mode].spec, table = tableFor(this.mode);
    const cl = paletteFor(this.skin);
    drawRoom(c, this);
    drawFrame(c, this, spec, this.skin.rail || '#5a3418', shade);
    drawPocketPlates(c, this, spec, table);
    drawCloth(c, this, spec, cl);
    drawPockets(c, this, table, cl);
    drawCushions(c, this, spec, cl, table);
    drawMarkings(c, this, spec, markingsFor(this.mode));
    // Textura de sombra compartida: ninguna generación de ruido o blur por frame.
    const cv = document.createElement('canvas'); cv.width = cv.height = 96;
    const g = cv.getContext('2d'), soft = g.createRadialGradient(48,48,3,48,48,48);
    soft.addColorStop(0, '#0008'); soft.addColorStop(.45, '#0005'); soft.addColorStop(1, '#0000');
    g.fillStyle = soft; g.fillRect(0,0,96,96); this.shadowSprite = cv;
    const sphere = document.createElement('canvas'); sphere.width = sphere.height = 96;
    const sc = sphere.getContext('2d'), shading = sc.createRadialGradient(48,48,2.4,48,48,50.4);
    shading.addColorStop(0, 'rgba(255,255,255,.1)');
    shading.addColorStop(.18, 'rgba(255,255,255,.08)');
    shading.addColorStop(.5, 'rgba(0,0,0,0)');
    shading.addColorStop(.85, 'rgba(0,0,0,.28)');
    shading.addColorStop(1, 'rgba(0,0,0,.6)');
    sc.fillStyle = shading; sc.fillRect(0,0,96,96); this.ballShade = sphere;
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
    for (const b of scene.balls) {
      if (!b.visible) continue;
      const p = this.w2s(b.pos), light = this.ballLight(p.x, p.y);
      ctx.save(); ctx.translate(p.x - light.x * R * .8, p.y - light.y * R * .8);
      ctx.rotate(Math.atan2(-light.y, -light.x));
      ctx.drawImage(this.shadowSprite, -R*1.6, -R*1.08, R*3.2, R*2.16); ctx.restore();
      ctx.fillStyle = 'rgba(0,8,5,.42)'; ctx.beginPath(); ctx.ellipse(p.x,p.y+R*.12,R*.94,R*.86,0,0,Math.PI*2); ctx.fill();
    }

    // bolas
    for (const b of scene.balls) {
      if (!b.visible) continue;
      const p = this.w2s(b.pos);
      this.drawBall(p.x, p.y, R, ballLook(b.kind, this.ballSkin), b.orientation);
      if (b.id === 0 && scene.placing) {
        ctx.beginPath(); ctx.arc(p.x, p.y, R + 3, 0, 7);
        ctx.lineWidth = 3;
        ctx.strokeStyle = scene.placeValid ? 'rgba(120,255,160,0.95)' : 'rgba(255,70,70,0.95)';
        ctx.stroke();
        if (!scene.placeValid) { ctx.fillStyle = 'rgba(255,40,40,0.35)'; ctx.fill(); }
      }
      if (scene.highlightIds && scene.highlightIds.has(b.id)) {
        ctx.beginPath(); ctx.arc(p.x, p.y, R + 3 + 1.5 * Math.sin(t * 4), 0, 7);
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(242,193,78,0.9)'; ctx.stroke();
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
        this.drawBall(p.x, p.y, R * (0.35 + 0.65 * k), ballLook(e.ballKind, this.ballSkin), e.q);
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

  // Misma lámpara cenital que ilumina el paño; coordenadas de pantalla.
  ballLight(x, y) {
    return { x: (this.cx - this.s * .12 - x) / (this.s * 2.8), y: (this.cy - this.s * .14 - y) / (this.s * 2.8) };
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

    ctx.drawImage(this.ballFinish, -r, -r, 2 * r, 2 * r);
    if (look.number != null) {
      this.disc(r, ez, ex, ey, 0.46, look.ivory ? look.color : '#f8f6ee', look.number, look.number === 8 || false);
      this.disc(r, neg(ez), ex, neg(ey), 0.46, look.ivory ? look.color : '#f8f6ee', look.number);
    }
    if (look.dots) {
      const dr = look.dotR;
      ctx.fillStyle = look.dots;
      for (const a of [ex, ey, ez, neg(ex), neg(ey), neg(ez)]) {
        if (a.z < 0.08) continue;
        // elipse: disco tangente aproximado
        const sx = a.x * r, sy = -a.y * r;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.atan2(-a.y, a.x));
        ctx.scale(Math.max(a.z, 0.2), 1);
        ctx.beginPath(); ctx.arc(0, 0, dr * r, 0, 7); ctx.fill();
        ctx.restore();
      }
    }

    // Sombreado precalculado y reflejo de la lámpara, independientes de la textura rotada.
    ctx.drawImage(this.ballShade, -r, -r, 2*r, 2*r);
    const light = this.ballLight(cx, cy);
    ctx.fillStyle = `rgba(255,249,223,${this.ballSkin.shine})`;
    ctx.beginPath(); ctx.ellipse(light.x*r*.75,light.y*r*.75,r*.24,r*.1,-.12,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,248,.3)';
    ctx.beginPath(); ctx.ellipse(light.x*r*.75,light.y*r*.75+r*.15,r*.15,r*.035,-.12,0,Math.PI*2); ctx.fill();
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
    ctx.drawImage(this.cueMaterial, tipX - Lc, -hwButt, Lc, hwButt * 2);
    ctx.restore();
    ctx.restore();
  }
}

export { vdist };
