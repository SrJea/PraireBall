import test from 'node:test';
import assert from 'node:assert/strict';
import { Renderer, cushionPolygons } from '../src/renderer.js';
import { cushionPath, drawPockets } from '../src/table-art.js';
import { MODES, tableFor, modePhysics, modeCue } from '../src/game-state.js';
import { Simulator, makeShot } from '../src/engine.js';
import { defaultOptions } from '../src/physics-params.js';
import { cueBall } from '../src/ball.js';
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
function view(mode,W=1280,H=720,dpr=1) {
  const r=Object.create(Renderer.prototype);Object.assign(r,{mode,W,H,dpr,hudH:46,sideM:66});r.computeLayout();return r;
}
function trace() {
  const calls=[];
  const c=new Proxy({calls},{get(o,key) {if(key==='calls')return calls;return (...args)=>{calls.push([key,...args]);if(key==='createRadialGradient')return {addColorStop(){}};};}});
  return c;
}
for(const mode of ['snooker15','eightBall','heyball']) {
  test(`${mode}: trazado analítico de bandas y mandíbulas coincide con colisión`,()=>{
    const table=tableFor(mode),polys=cushionPolygons(table),v=view(mode);
    assert.equal(polys.length,6);
    for(const [i,p] of polys.entries()) {
      const c=trace();cushionPath(c,v,p,false);
      const rail=table.segments.filter(s=>s.isRail)[i];
      for(const point of [rail.a,rail.b]) {
        const q=v.w2s(point);assert.ok(c.calls.some(a=>a[0]==='lineTo'&&Math.hypot(a[1]-q.x,a[2]-q.y)<1e-8));
      }
      const arcs=c.calls.filter(a=>a[0]==='arc');assert.equal(arcs.length,2);
      for(const a of arcs) {
        const center=v.s2w(a[1],a[2]);
        const jaw=table.jaws.find(j=>Math.hypot(j.center.x-center.x,j.center.y-center.y)<1e-8);
        assert.ok(jaw);near(a[3],jaw.radius*v.s);
        const span=a[6]?((a[4]-a[5]+Math.PI*2)%(Math.PI*2)):((a[5]-a[4]+Math.PI*2)%(Math.PI*2));
        assert.ok(span>0 && span<=Math.PI/2+1e-8,'el arco debe recorrer la nariz corta');
      }
    }
  });
  test(`${mode}: el agujero pintado usa exactamente el centro y radio de captura`,()=>{
    const table=tableFor(mode),v=view(mode),c=trace();drawPockets(c,v,table);
    for(const pk of table.pockets) {const q=v.w2s(pk.center);assert.ok(c.calls.some(a=>a[0]==='arc'&&a[1]===q.x&&a[2]===q.y&&a[3]===pk.radius*v.s&&a[4]===0&&a[5]===Math.PI*2));}
  });
  test(`${mode}: el dorso redondeado mantiene grosor sin mover la cara de colisión`,()=>{
    const table=tableFor(mode),v=view(mode);
    let rounded=0;
    for(const p of cushionPolygons(table)) {
      const c=trace();cushionPath(c,v,p);
      for(const end of [p.a,p.b])if(end.back) {
        rounded++;
        near(end.jaw.radius-end.back.radius,table.spec.cushionWidth);
        for(const key of ['E','nose','far'])near(Math.hypot(end[key].x-end.back[key].x,end[key].y-end.back[key].y),table.spec.cushionWidth);
        const q=v.w2s(end.jaw.center);
        assert.ok(c.calls.some(a=>a[0]==='arc'&&a[1]===q.x&&a[2]===q.y&&a[3]===end.back.radius*v.s));
      }
    }
    assert.equal(rounded,mode==='eightBall'?0:8);
  });
  test(`${mode}: la bola cae al cruzar el agujero en esquina y central`,()=>{
    const table=tableFor(mode),sim=new Simulator(table,modePhysics(mode),modeCue(mode),defaultOptions());
    for(const id of [5,4]) {
      const pk=table.pockets[id],dx=pk.center.x-pk.mouth.x,dy=pk.center.y-pk.mouth.y,L=Math.hypot(dx,dy);
      const origin={x:pk.mouth.x-dx/L*.25,y:pk.mouth.y-dy/L*.25};
      const result=sim.simulate([cueBall(origin)],makeShot({angle:Math.atan2(dy,dx),power:.16}),0,{recordFrames:false,recordPaths:true});
      assert.equal(result.pocketOf(0),id);
      const b=result.finalBalls[0];near(Math.hypot(b.pos.x-pk.center.x,b.pos.y-pk.center.y),pk.radius,2e-5);
    }
  });
  test(`${mode}: la bola rebota tangente al borde dibujado`,()=>{
    const table=tableFor(mode),physics=modePhysics(mode),sim=new Simulator(table,physics,modeCue(mode),defaultOptions());
    const sg=table.segments.find(s=>s.isRail&&s.a.y===s.b.y&&s.a.y>0);
    const x=(sg.a.x+sg.b.x)/2,y=sg.a.y;
    const result=sim.simulate([cueBall({x,y:y-.2})],makeShot({angle:Math.PI/2,power:.14}),0,{recordFrames:false,recordPaths:true});
    assert.ok(result.events.some(e=>e.type==='cushion'&&e.rail));
    near(Math.max(...result.paths[0].map(p=>p.y))+physics.R,y,2e-5);
  });
}
test('layout y conversión de coordenadas permanecen inversos en todos los modos y DPR',()=>{
  for(const mode of Object.keys(MODES))for(const [W,H] of [[1280,720],[844,390]])for(const dpr of [1,2,2.5]) {
    const v=view(mode,W,H,dpr);
    for(const p of [{x:0,y:0},{x:-1,y:.3},{x:.7,y:-.4}]){const q=v.w2s(p),r=v.s2w(q.x,q.y);near(r.x,p.x);near(r.y,p.y);}
  }
});
