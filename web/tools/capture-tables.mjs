// node web/tools/capture-tables.mjs (Playwright instalado; sin build de la aplicación).
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.env.CAPTURE_OUTPUT || 'docs/visual-verification');
await mkdir(output, { recursive: true });
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'};
const server = createServer(async (req,res) => {
  try {
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname), p=resolve(root,'.'+(name==='/'?'/index.html':name));
    if(!p.startsWith(resolve(root)+sep)) {res.writeHead(403);res.end();return;}
    res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(await readFile(p));
  } catch {res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser = await chromium.launch({headless:true,args:['--log-file='+resolve(output,'chromium.log')],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const report = {views:[], errors:[], performance:[], interactions:[], equipment:[]};
try {
  for (const viewport of [{width:1280,height:720},{width:844,height:390}]) {
    for (const [mode,skin] of [['snooker15','classic-green'],['eightBall','classic-green'],['heyball','classic-green'],['eightBall','perrito-arches']]) {
      const context=await browser.newContext({viewport,deviceScaleFactor:viewport.width===844?2:1});
      const page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));
      await page.addInitScript(({mode,skin})=>{
        if(sessionStorage.getItem('capture-initialized'))return;
        sessionStorage.setItem('capture-initialized','yes');
        localStorage.setItem('cuestar.menu.v1',JSON.stringify({mode,opp:'human',name0:'Jugador 1',name1:'Jugador 2'}));
        localStorage.setItem('cuestar.settings.v2',JSON.stringify({skin,sound:false,timer:0}));
      },{mode,skin});
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('#btn-play').click();
      await page.waitForFunction(()=>window.__cuestar?.gs && document.querySelector('#menu').hidden);
      await page.evaluate(()=>document.fonts.ready);
      const name=`${mode}-${skin}-${viewport.width}x${viewport.height}`;
      await page.screenshot({path:resolve(output,name+'.png'),scale:'css'});
      const details=await page.evaluate(()=>{
        const r=window.__renderer, a=window.__cuestar;
        const samples=[{x:0,y:0},{x:-1,y:.3},{x:.7,y:-.4}];
        const error=Math.max(...samples.map(p=>{const s=r.w2s(p),q=r.s2w(s.x,s.y);return Math.hypot(p.x-q.x,p.y-q.y);}));
        return {mode:r.mode,skin:r.skin.id,photoLoaded:!!r.skinImg,dpr:r.dpr,width:r.canvas.width,height:r.canvas.height,roundtripError:error,ballCount:a.gs.balls.length};
      });
      assert.equal(details.mode,mode);assert.equal(details.skin,skin);assert.ok(details.roundtripError<1e-12);
      if(skin==='perrito-arches')assert.ok(details.photoLoaded);
      report.views.push({name,...details});
      if(skin==='classic-green') {
        const drag=await page.evaluate(()=>{
          const r=window.__renderer,gs=window.__cuestar.gs,p=gs.cueBall.pos;
          const target=gs.ballInHand==='inD'?{x:gs.markings.baulkLineX-gs.markings.dRadius*.45,y:0}:{x:gs.markings.headStringX-.15,y:.12};
          return {from:r.w2s(p),to:r.w2s(target),expected:target,tolerance:1/r.s};
        });
        await page.mouse.move(drag.from.x,drag.from.y);await page.mouse.down();
        await page.mouse.move(drag.to.x,drag.to.y,{steps:5});await page.mouse.up();
        const placed=await page.evaluate(()=>({p:window.__cuestar.gs.cueBall.pos,valid:window.__cuestar.gs.isValidCuePlacement(window.__cuestar.gs.cueBall.pos)}));
        assert.ok(placed.valid);assert.ok(Math.hypot(placed.p.x-drag.expected.x,placed.p.y-drag.expected.y)<drag.tolerance,JSON.stringify({mode,placed,drag}));
        const aimTarget=await page.evaluate(()=>window.__renderer.w2s({x:0,y:.2}));
        await page.mouse.click(aimTarget.x,aimTarget.y);
        const aimError=await page.evaluate(()=>{const a=window.__cuestar,p=a.gs.cueBall.pos;return Math.abs(a.aim.angle-Math.atan2(.2-p.y,-p.x));});
        assert.ok(aimError<.01);report.interactions.push({mode,viewport,placement:true,aim:true});
      }
      if(mode==='eightBall' && skin==='classic-green') {
        await page.locator('#btn-settings').click();
        for(const [label,id] of [['Clásicas','classic'],['Nácar','pearl'],['Satinadas','satin'],['Aurora','aurora']]) {
          const button=page.getByRole('button',{name:'Bolas: '+label,exact:true});
          await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
          assert.equal(await page.evaluate(()=>window.__renderer.ballSkin.id),id);
        }
        for(const [label,id] of [['Fresno','ash'],['Nogal','walnut'],['Aurora','aurora'],['Carbono','carbon']]) {
          const button=page.getByRole('button',{name:'Taco: '+label,exact:true});
          await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
          assert.equal(await page.evaluate(()=>window.__renderer.cueSkin.id),id);
        }
        await page.locator('#set-balls').scrollIntoViewIfNeeded();
        await page.screenshot({path:resolve(output,`equipo-ajustes-${viewport.width}x${viewport.height}.png`),scale:'css'});
        await page.reload();await page.locator('#btn-play').click();
        const equipment=await page.evaluate(()=>({balls:window.__renderer.ballSkin.id,cue:window.__renderer.cueSkin.id}));
        assert.deepEqual(equipment,{balls:'aurora',cue:'carbon'});
        await page.screenshot({path:resolve(output,`equipo-partida-${viewport.width}x${viewport.height}.png`),scale:'css'});
        report.equipment.push({viewport,...equipment,persisted:true});
      }
      // Congelar únicamente el harness; el producto conserva su RAF y su interacción.
      await page.evaluate(()=>{
        const r=window.__renderer,gs=window.__cuestar.gs;
        window.__captureDraw=r.draw.bind(r);
        window.__captureScene={time:1,balls:gs.balls.map(b=>({...b,visible:true})),zone:'none'};
        r.draw=()=>{};window.__captureDraw(window.__captureScene);
        window.__staticBuilds=0;
        const build=r.buildStatic.bind(r);r.buildStatic=()=>{window.__staticBuilds++;build();};
      });
      if(mode==='eightBall' && skin==='classic-green' && viewport.width===844) {
        await page.evaluate(()=>{
          const scene=window.__captureScene,b=scene.balls[0];
          window.__captureDraw({...scene,zone:'behindHeadString',placing:true,placeValid:true,callPockets:true,calledPocket:4,clock:{frac:.23,secs:7},fx:[
            {kind:'sink',age:.15,dur:.6,pos:{x:0,y:.66},ballKind:b.kind,q:b.orientation},
            {kind:'ring',age:.15,dur:.6,pos:b.pos,color:'#ffe3a1'},
            {kind:'text',age:.15,dur:1,pos:{x:0,y:0},text:'¡Al fondo!',color:'#ffe3a1'},
            {kind:'burst',age:.15,dur:.6,pos:{x:.5,y:0},color:'#faf3df',parts:[{v:1,a:.6,ang:.5,r:2}]}
          ]});
        });
        await page.screenshot({path:resolve(output,'eightBall-interaccion-844x390.png'),scale:'css'});
      }
      if(skin==='classic-green' && viewport.width===1280) {
        // Capturas a resolución física de esquina y central con la frontera real superpuesta.
        for(const [label,id] of [['esquina',5],['central',4]]) {
          const clip=await page.evaluate(async(id)=>{
            const r=window.__renderer, {tableFor,modePhysics,modeCue}=await import('./src/game-state.js'), t=tableFor(r.mode),pk=t.pockets[id];
            const {Simulator,makeShot}=await import('./src/engine.js'),{cueBall}=await import('./src/ball.js'),{defaultOptions}=await import('./src/physics-params.js');
            const dx=pk.center.x-pk.mouth.x,dy=pk.center.y-pk.mouth.y,L=Math.hypot(dx,dy);
            const result=new Simulator(t,modePhysics(r.mode),modeCue(r.mode),defaultOptions()).simulate([cueBall({x:pk.mouth.x-dx/L*.25,y:pk.mouth.y-dy/L*.25})],makeShot({angle:Math.atan2(dy,dx),power:.16}),0,{recordFrames:false});
            window.__captureDraw(window.__captureScene);
            const fall=result.finalBalls[0],fp=r.w2s(fall.pos);
            r.drawBall(fp.x,fp.y,r.R*r.s,{color:'#f7f4ea'},fall.orientation);
            const rails=t.segments.filter(s=>s.isRail);
            rails.sort((a,b)=>Math.min(...[a.a,a.b].map(p=>Math.hypot(p.x-pk.center.x,p.y-pk.center.y)))-Math.min(...[b.a,b.b].map(p=>Math.hypot(p.x-pk.center.x,p.y-pk.center.y))));
            const sg=rails[0],ends=[sg.a,sg.b].sort((a,b)=>Math.hypot(a.x-pk.center.x,a.y-pk.center.y)-Math.hypot(b.x-pk.center.x,b.y-pk.center.y));
            const length=Math.hypot(ends[1].x-ends[0].x,ends[1].y-ends[0].y);
            const at={x:ends[0].x+(ends[1].x-ends[0].x)*.07/length,y:ends[0].y+(ends[1].y-ends[0].y)*.07/length};
            if(sg.a.y===sg.b.y)at.y-=Math.sign(at.y)*r.R;else at.x-=Math.sign(at.x)*r.R;
            const rp=r.w2s(at);r.drawBall(rp.x,rp.y,r.R*r.s,{color:'#f2c500'},fall.orientation);
            const c=r.ctx;c.save();c.lineWidth=.8;c.strokeStyle='#ffcb6b';c.setLineDash([2,3]);
            for(const sg of t.segments){const a=r.w2s(sg.a),b=r.w2s(sg.b);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
            for(const j of t.jaws){const p=r.w2s(j.center);c.beginPath();c.arc(p.x,p.y,j.radius*r.s,0,Math.PI*2);c.stroke();}
            const p=r.w2s(pk.center);c.strokeStyle='#6be5ff';c.beginPath();c.arc(p.x,p.y,pk.radius*r.s,0,Math.PI*2);c.stroke();c.restore();
            return {x:Math.max(0,Math.floor(p.x-95)),y:Math.max(0,Math.floor(p.y-80)),width:190,height:160};
          },id);
          await page.screenshot({path:resolve(output,`${mode}-${label}-geometria.png`),clip});
        }
      }
      if(viewport.width===844 && skin==='classic-green') {
        const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
        const timing=await page.evaluate(async()=>{
          const times=[];
          for(let i=0;i<120;i++) {await new Promise(requestAnimationFrame);const t=performance.now();window.__captureDraw(window.__captureScene);times.push(performance.now()-t);}
          times.sort((a,b)=>a-b);return {medianMs:times[60],p95Ms:times[114],maxMs:times[119],staticBuilds:window.__staticBuilds};
        });
        assert.equal(timing.staticBuilds,0);
        report.performance.push({mode,viewport,dpr:2,cpuThrottle:4,...timing});
      }
      await context.close();
    }
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
} finally {await browser.close();await new Promise(r=>server.close(r));}
