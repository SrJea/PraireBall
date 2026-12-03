// Arte procedural original. Solo se ejecuta al construir la capa estática.
const TAU = Math.PI * 2;
export function random(seed = 317) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function ellipse(c, x, y, rx, ry, fill) {
  c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
}
function gradient(c, x, y, X, Y, stops) {
  const g = c.createLinearGradient(x, y, X, Y);
  stops.forEach(([t, color]) => g.addColorStop(t, color)); return g;
}
function rounded(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

export function drawRoom(c, v) {
  const { W, H } = v, rand = random(83);
  c.fillStyle = gradient(c, 0, 0, 0, H, [[0, '#243d49'], [.35, '#b59069'], [.6, '#52644a'], [1, '#182b24']]);
  c.fillRect(0, 0, W, H);
  const sun = c.createRadialGradient(W * .79, H * .24, 0, W * .79, H * .24, H * .5);
  sun.addColorStop(0, 'rgba(255,215,154,.4)'); sun.addColorStop(1, 'rgba(255,215,154,0)');
  c.fillStyle = sun; c.fillRect(0, 0, W, H);
  ellipse(c, W * .79, H * .24, H * .026, H * .026, '#d7bb8b');
  for (let layer = 0; layer < 4; layer++) {
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) {
      const y = H * (.36 + layer * .15) + Math.sin(x / W * 5 + layer * 1.8) * H * .055 + Math.sin(x / W * 13 + layer) * H * .015;
      c.lineTo(x, y);
    }
    c.lineTo(W, H); c.closePath(); c.fillStyle = ['#657362', '#4b634b', '#354c38', '#233c2c'][layer]; c.fill();
  }
  c.lineWidth = .7;
  for (let i = 0; i < W * 1.3; i++) {
    const x = rand() * W, y = H * (.56 + rand() * .44), h = (3 + rand() * 12) * y / H;
    c.strokeStyle = i % 3 ? 'rgba(174,172,111,.18)' : 'rgba(11,29,21,.3)';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - h * .6, x - 3 + rand() * 6, y - h); c.stroke();
  }
  // Fauna fuera del marco; siluetas discretas que no se animan ni cuestan por frame.
  const margin = Math.max(15, (W - v.hx * v.s * 2) / 2);
  drawPrairieDog(c, margin * .73, H * .78, Math.min(1, margin / 56));
  drawPrairieDog(c, W - margin * .73, H * .64, Math.min(.82, margin / 65));
  const vignette = c.createRadialGradient(W / 2, H * .45, H * .2, W / 2, H * .45, W * .7);
  vignette.addColorStop(0, 'rgba(7,15,12,.12)'); vignette.addColorStop(1, 'rgba(3,10,9,.72)');
  c.fillStyle = vignette; c.fillRect(0, 0, W, H);
}
function drawPrairieDog(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  ellipse(c, 0, 5, 23, 6, '#19251a');
  ellipse(c, 0, -13, 12, 24, '#8e744e'); ellipse(c, 2, -11, 7, 19, '#b19b6b');
  ellipse(c, 0, -37, 10, 11, '#a38a5e'); ellipse(c, -7, -44, 3, 4, '#8a714c');
  ellipse(c, 6, -34, 7, 5, '#b7a176'); ellipse(c, 11, -35, 2, 1.6, '#2b291e');
  ellipse(c, 3, -40, 1.7, 1.7, '#211f19'); ellipse(c, 3.4, -40.5, .5, .5, '#daca9b');
  ellipse(c, 7, -19, 3, 7, '#786341'); ellipse(c, -5, 6, 8, 3, '#725e40');
  c.restore();
}

export function drawFrame(c, v, spec, rail, shade) {
  const { s, hx, hy } = v, p = v.w2s({x: -hx, y: hy}), w = hx * 2 * s, h = hy * 2 * s;
  c.save(); c.shadowColor = '#000b'; c.shadowBlur = 24; c.shadowOffsetY = 12;
  rounded(c, p.x, p.y, w, h, .055 * s);
  c.fillStyle = gradient(c, p.x, p.y, p.x, p.y + h, [[0, shade(rail, 1.22)], [.45, rail], [1, shade(rail, .48)]]); c.fill(); c.restore();
  c.save(); rounded(c, p.x, p.y, w, h, .055 * s); c.clip();
  const band = (spec.cushionWidth + v.frameW) * s;
  // Cuatro tablas: veta longitudinal, poros finos y anillos largos bajo el barniz.
  for (const [x, y, length, thickness, angle] of [[p.x,p.y,w,band,0],[p.x,p.y+h-band,w,band,0],[p.x+band,p.y, h,band,Math.PI/2],[p.x+w,p.y,h,band,Math.PI/2]]) {
    c.save(); c.translate(x,y); c.rotate(angle); c.beginPath(); c.rect(0,0,length,thickness); c.clip();
    const rand = random(91);
    for (let i = 0; i < 75; i++) {
      const yy = rand() * thickness, wave = 1 + rand() * thickness * .15;
      c.strokeStyle = i % 3 ? 'rgba(20,7,2,.11)' : 'rgba(242,180,102,.075)'; c.lineWidth = .3 + rand() * .55;
      c.beginPath(); c.moveTo(0, yy);
      c.bezierCurveTo(length * .25, yy - wave, length * .67, yy + wave, length, yy - wave * .3); c.stroke();
    }
    for (let i = 0; i < 9; i++) { c.strokeStyle = 'rgba(12,5,1,.12)'; c.lineWidth = .6; c.beginPath(); c.ellipse(length*.34, thickness*.6, length*(.07+i*.024), thickness*(.03+i*.025),0,0,TAU); c.stroke(); }
    c.fillStyle = gradient(c,0,0,0,thickness,[[0,'#ffdea22c'],[.22,'#fff0ce12'],[.45,'#ffffff00'],[1,'#00000050']]); c.fillRect(0,0,length,thickness);
    c.restore();
  }
  c.restore();
  for (const [inset, color, width] of [[1,'#ffe0ae66',1],[4,'#140b07aa',2],[band-2,'#e3b87c55',1],[band+1,'#0c0907bb',3]]) {
    rounded(c,p.x+inset,p.y+inset,w-2*inset,h-2*inset,Math.max(1,.05*s-inset)); c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
}

let felt;
function feltPattern(c) {
  if (!felt) {
    felt = document.createElement('canvas'); felt.width = felt.height = 192;
    const g = felt.getContext('2d'), data = g.createImageData(192,192), rand = random();
    for (let i=0;i<data.data.length;i+=4) { const n=rand()*255; data.data[i]=data.data[i+1]=data.data[i+2]=n; data.data[i+3]=32+rand()*48; }
    g.putImageData(data,0,0);
  }
  return c.createPattern(felt,'repeat');
}
export function drawCloth(c, v, spec, cl) {
  const p=v.w2s({x:-spec.length/2,y:spec.width/2}), w=spec.length*v.s,h=spec.width*v.s;
  c.fillStyle='#100e0b'; c.fillRect(p.x-spec.cushionWidth*v.s,p.y-spec.cushionWidth*v.s,w+2*spec.cushionWidth*v.s,h+2*spec.cushionWidth*v.s);
  c.save(); c.beginPath(); c.rect(p.x,p.y,w,h); c.clip();
  c.fillStyle=cl.c; c.fillRect(p.x,p.y,w,h);
  if(v.skin.image && v.skinImg) {
    const img=v.skinImg,k=Math.max(w/img.naturalWidth,h/img.naturalHeight),dw=img.naturalWidth*k,dh=img.naturalHeight*k;
    c.drawImage(img,p.x+(w-dw)/2,p.y+(h-dh)/2,dw,dh);
    c.fillStyle=`rgba(8,40,22,${v.skin.overlay??.2})`; c.fillRect(p.x,p.y,w,h);
  }
  c.save(); c.translate(v.cx,v.cy); c.scale(w*.65,h*.85);
  const lamp=c.createRadialGradient(-.12,-.16,0,0,0,1);
  lamp.addColorStop(0,'rgba(239,255,194,.19)'); lamp.addColorStop(.45,'rgba(175,223,135,.04)'); lamp.addColorStop(1,'rgba(0,18,14,.48)');
  c.fillStyle=lamp; c.fillRect(-2,-2,4,4); c.restore();
  c.globalAlpha=.16; c.fillStyle=feltPattern(c); c.fillRect(p.x,p.y,w,h); c.globalAlpha=1;
  for(let i=0;i<32;i++) { c.fillStyle=i%2?'#ffffff02':'#001a1403'; c.fillRect(p.x+i*w/32,p.y,w/32,h); }
  c.restore();
}

export function drawPocketPlates(c,v,spec,table) {
  for(const pk of table.pockets) {
    const p=v.w2s(pk.center), r=pk.radius*v.s, gold=spec.style==='snooker';
    c.save(); const o=v.w2s({x:-v.hx,y:v.hy}); rounded(c,o.x,o.y,2*v.hx*v.s,2*v.hy*v.s,.055*v.s); c.clip();
    c.shadowColor='#0009'; c.shadowBlur=5; c.shadowOffsetY=2;
    c.fillStyle=gradient(c,p.x-r,p.y-r,p.x+r,p.y+r,gold?[[0,'#796036'],[.24,'#e9d39b'],[.42,'#b89850'],[.52,'#f3e4b7'],[.7,'#ad8641'],[1,'#49361c']]:[[0,'#58636b'],[.24,'#e4e9e9'],[.42,'#89969f'],[.52,'#f6f7ee'],[.7,'#8e9ba1'],[1,'#303a40']]);
    c.beginPath(); c.arc(p.x,p.y,r*1.48,0,TAU); c.fill(); c.restore();
  }
}
function convexHull(pts) {
  const P = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], hi = [];
  for (const p of P) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
/** Garganta de la tronera: la zona entre las mandíbulas y el agujero es paño (la caída), no madera. */
function throatHull(table, pk) {
  const jaws = table.segments.filter((sg) => !sg.isRail)
    .map((sg) => ({ sg, d: Math.hypot((sg.a.x + sg.b.x) / 2 - pk.center.x, (sg.a.y + sg.b.y) / 2 - pk.center.y) }))
    .sort((a, b) => a.d - b.d).slice(0, 2).map((o) => o.sg);
  const pts = [];
  for (const sg of jaws) pts.push(sg.a, sg.b);
  // las narices curvas de las mandíbulas: sin ellas queda base negra entre goma y agujero
  const near = table.jaws.map((j) => ({ j, d: Math.hypot(j.center.x - pk.center.x, j.center.y - pk.center.y) }))
    .sort((a, b) => a.d - b.d).slice(0, 2).map((o) => o.j);
  for (const j of near) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    pts.push({ x: j.center.x + j.radius * Math.cos(a), y: j.center.y + j.radius * Math.sin(a) });
  }
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    pts.push({ x: pk.center.x + pk.radius * Math.cos(a), y: pk.center.y + pk.radius * Math.sin(a) });
  }
  return convexHull(pts);
}
export function drawPockets(c,v,table,cl) {
  for(const pk of table.pockets) {
    const p=v.w2s(pk.center),r=pk.radius*v.s;
    // paño de la caída, más oscuro hacia el agujero
    const hull=throatHull(table,pk);
    // solo fuera de la línea de nariz: la caída nunca invade la zona de juego
    const hl=table.halfLength,hw=table.halfWidth,tl=v.w2s({x:-hl,y:-hw}),br=v.w2s({x:hl,y:hw});
    c.save();c.beginPath();c.rect(-1e4,-1e4,2e4,2e4);
    c.rect(Math.min(tl.x,br.x),Math.min(tl.y,br.y),Math.abs(br.x-tl.x),Math.abs(br.y-tl.y));c.clip('evenodd');
    // ...y solo dentro de la banda de la goma: fuera es madera/placa
    const cw=table.spec.cushionWidth,o1=v.w2s({x:-hl-cw,y:-hw-cw}),o2=v.w2s({x:hl+cw,y:hw+cw});
    c.beginPath();c.rect(Math.min(o1.x,o2.x),Math.min(o1.y,o2.y),Math.abs(o2.x-o1.x),Math.abs(o2.y-o1.y));c.clip();
    c.beginPath(); hull.forEach((q,i)=>{const w=v.w2s(q); i?c.lineTo(w.x,w.y):c.moveTo(w.x,w.y);}); c.closePath();
    const fall=c.createRadialGradient(p.x,p.y,r*.95,p.x,p.y,r*1.5);
    fall.addColorStop(0,cl?cl.lo:'#0b2a1a'); fall.addColorStop(1,cl?cl.c:'#1c4a32');
    c.fillStyle=fall; c.fill();
    if(typeof document!=='undefined'){c.globalAlpha=.16; c.fillStyle=feltPattern(c); c.fill(); c.globalAlpha=1;}
    c.fillStyle='rgba(0,18,14,.18)'; c.fill(); c.restore();
    // agujero: radio de captura exacto
    const depth=c.createRadialGradient(p.x,p.y,r*.18,p.x,p.y,r);
    depth.addColorStop(0,'#010304');depth.addColorStop(.75,'#050807');depth.addColorStop(.94,'#0d120f');depth.addColorStop(1,'#1d1712');
    c.fillStyle=depth;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.fill();
    c.strokeStyle='#000000aa';c.lineWidth=1;c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.stroke();
  }
}

function endChain(table,E) {
  const near=(p,j)=>Math.abs(Math.hypot(p.x-j.center.x,p.y-j.center.y)-j.radius)<1e-6;
  const jaw=table.jaws.find(j=>near(E,j));
  if(!jaw) return {E,far:E};
  const sg=table.segments.find(s=>!s.isRail&&(near(s.a,jaw)||near(s.b,jaw)));
  if(!sg) return {E,far:E};
  const nose=near(sg.a,jaw)?sg.a:sg.b,far=nose===sg.a?sg.b:sg.a;
  const a0=Math.atan2(E.y-jaw.center.y,E.x-jaw.center.x);
  let da=Math.atan2(nose.y-jaw.center.y,nose.x-jaw.center.x)-a0;
  da=Math.atan2(Math.sin(da),Math.cos(da));
  return {E,nose,far,jaw,a0,da};
}

// La cara trasera también sigue la curva de la nariz. Cerrarla con una recta
// hasta far reducía la goma a una punta triangular sobre el agujero.
function cushionBack(end, width) {
  if (!end.jaw || end.jaw.radius <= width) return null;
  const { jaw, a0, da, nose, far } = end;
  const angle = a0 + da;
  const tangent = { x: -Math.sin(angle) * Math.sign(da), y: Math.cos(angle) * Math.sign(da) };
  // Algunas mandíbulas centrales retroceden dentro del arco: no prolongarlas.
  if ((far.x - nose.x) * tangent.x + (far.y - nose.y) * tangent.y <= 0) return null;
  const radius = jaw.radius - width;
  const E = { x: jaw.center.x + radius * Math.cos(a0), y: jaw.center.y + radius * Math.sin(a0) };
  const N = { x: jaw.center.x + radius * Math.cos(angle), y: jaw.center.y + radius * Math.sin(angle) };
  return { E, nose: N, far: { x: far.x + N.x - nose.x, y: far.y + N.y - nose.y }, radius };
}

export function cushionPolygons(table) {
  return table.segments.filter(s=>s.isRail).map(sg=>{
    const a=endChain(table,sg.a),b=endChain(table,sg.b);
    a.back = cushionBack(a, table.spec.cushionWidth);
    b.back = cushionBack(b, table.spec.cushionWidth);
    const points=e=>!e.jaw?[e.E]:[...Array.from({length:33},(_,i)=>({x:e.jaw.center.x+e.jaw.radius*Math.cos(e.a0+e.da*i/32),y:e.jaw.center.y+e.jaw.radius*Math.sin(e.a0+e.da*i/32)})),e.far];
    const backPoints=e=>!e.back?[]:[e.back.far,...Array.from({length:33},(_,i)=>({x:e.jaw.center.x+e.back.radius*Math.cos(e.a0+e.da*(1-i/32)),y:e.jaw.center.y+e.back.radius*Math.sin(e.a0+e.da*(1-i/32))}))];
    const dx=sg.b.x-sg.a.x,dy=sg.b.y-sg.a.y,L=Math.hypot(dx,dy);let n={x:-dy/L,y:dx/L};
    if(n.x*(sg.a.x+sg.b.x)+n.y*(sg.a.y+sg.b.y)<0)n={x:-n.x,y:-n.y};
    return {pts:[...points(a).reverse(),...points(b),...backPoints(b),...backPoints(a).reverse()],nose:sg.a,n,a,b};
  });
}
// Los arcos se trazan analíticamente; pts solo mantiene la API de polígonos.
export function cushionPath(c,v,poly,close=true) {
  const move=(p)=>{const q=v.w2s(p);c.moveTo(q.x,q.y);},line=(p)=>{const q=v.w2s(p);c.lineTo(q.x,q.y);};
  const arc=(e,reverse)=>{if(!e.jaw)return;const q=v.w2s(e.jaw.center);c.arc(q.x,q.y,e.jaw.radius*v.s,-(e.a0+(reverse?e.da:0)),-(e.a0+(reverse?0:e.da)),reverse?e.da<0:e.da>0);};
  c.beginPath();move(poly.a.far);if(poly.a.nose)line(poly.a.nose);arc(poly.a,true);line(poly.a.E);line(poly.b.E);arc(poly.b,false);line(poly.b.far);
  if (close) {
    const backArc=(e,reverse)=>{
      const q=v.w2s(e.jaw.center);
      c.arc(q.x,q.y,e.back.radius*v.s,-(e.a0+(reverse?e.da:0)),-(e.a0+(reverse?0:e.da)),reverse?e.da<0:e.da>0);
    };
    if(poly.b.back){line(poly.b.back.far);line(poly.b.back.nose);backArc(poly.b,true);}
    if(poly.a.back){line(poly.a.back.E);backArc(poly.a,false);line(poly.a.back.far);}
    c.closePath();
  }
}
export function drawCushions(c,v,spec,cl,table) {
  // Las bandas nunca tapan el agujero: se recortan con el círculo de cada tronera.
  c.save();
  c.beginPath(); c.rect(-1e4,-1e4,2e4,2e4);
  for(const pk of table.pockets){const p=v.w2s(pk.center);c.moveTo(p.x+pk.radius*v.s,p.y);c.arc(p.x,p.y,pk.radius*v.s,0,TAU);}
  c.clip('evenodd');
  for(const poly of cushionPolygons(table)) {
    const p=v.w2s(poly.nose),q=v.w2s({x:poly.nose.x+poly.n.x*spec.cushionWidth,y:poly.nose.y+poly.n.y*spec.cushionWidth});
    c.save();c.shadowColor='#00120ccc';c.shadowBlur=3;c.shadowOffsetY=2;
    cushionPath(c,v,poly);c.fillStyle=cl.cush;c.fill();c.restore();
    c.save();cushionPath(c,v,poly);c.clip();
    c.fillStyle=gradient(c,p.x,p.y,q.x,q.y,[[0,cl.lo],[.12,cl.cush],[.35,cl.cushHi],[.7,cl.cush],[1,cl.lo]]);c.fill();
    // Cuero en las mandíbulas, recortado al sólido: no invade el área de colisión.
    c.strokeStyle='#745136';c.lineWidth=.008*v.s;
    for(const e of [poly.a,poly.b])if(e.nose){const a=v.w2s(e.far),b=v.w2s(e.nose);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
    cushionPath(c,v,poly,false);c.strokeStyle='#ddffd04d';c.lineWidth=1.2;c.stroke();c.restore();
  }
  c.restore();
}
export function drawMarkings(c,v,spec,m) {
  const s=v.s,hl=spec.length/2,hw=spec.width/2,P=(x,y)=>v.w2s({x,y});
  c.save();c.strokeStyle=v.skin.image?'#ffffffb8':'#e5efcc80';c.fillStyle=v.skin.image?'#ffffffe0':'#e5efccaa';c.lineWidth=Math.max(.65,.0018*s);
  const spot=p=>{const q=v.w2s(p);c.beginPath();c.arc(q.x,q.y,Math.max(.9,.004*s),0,TAU);c.fill();};
  const line=x=>{const a=P(x,hw),b=P(x,-hw);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();};
  if(spec.style==='snooker') {line(m.baulkLineX);const b=P(m.baulkLineX,0);c.beginPath();c.arc(b.x,b.y,m.dRadius*s,Math.PI/2,Math.PI*1.5);c.stroke();[m.yellowSpot,m.greenSpot,m.brownSpot,m.blueSpot,m.pinkSpot,m.blackSpot].forEach(spot);}
  else {
    spot(m.headSpot);spot(m.footSpot);c.save();c.globalAlpha=.25;c.setLineDash([2,7]);line(m.headStringX);c.restore();
    const off=spec.cushionWidth+v.frameW*.53;
    const diamond=(x,y)=>{const p=P(x,y),r=Math.max(1.7,.009*s);c.save();c.translate(p.x,p.y);c.beginPath();c.moveTo(0,-r*1.3);c.lineTo(r*.7,0);c.lineTo(0,r*1.3);c.lineTo(-r*.7,0);c.closePath();c.fillStyle=gradient(c,-r,-r,r,r,[[0,'#8e9b91'],[.45,'#faf4db'],[.6,'#bad0c6'],[1,'#788d8b']]);c.fill();c.strokeStyle='#171c17bb';c.lineWidth=.65;c.stroke();c.restore();};
    for(const k of [1,2,3,5,6,7]) {const x=-hl+spec.length*k/8;diamond(x,hw+off);diamond(x,-hw-off);}
    for(const k of [1,2,3]) {const y=-hw+spec.width*k/4;diamond(-hl-off,y);diamond(hl+off,y);}
  }
  c.restore();
}
