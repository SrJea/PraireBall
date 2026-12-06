// CHROMIUM_PATH=/usr/bin/chromium node web/tools/check-crates-ui.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),out=resolve(root,'test-results/crates');await mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':decodeURIComponent(new URL(req.url,'http://localhost').pathname)));if(!path.startsWith(root+sep)){res.writeHead(403);res.end();return;}res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(await readFile(path));}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=process.env.VERIFY_URL||`http://127.0.0.1:${server.address().port}/`;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const report={url,views:[],errors:[]};
try {
  for(const viewport of [{width:1280,height:720},{width:844,height:390}]) {
    const context=await browser.newContext({viewport,deviceScaleFactor:viewport.width===844?2:1});
    const page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));
    await page.addInitScript(()=>{
      if(location.protocol==='about:'||sessionStorage.getItem('crate-test'))return;sessionStorage.setItem('crate-test','1');
      localStorage.setItem('praireball.crates.v1',JSON.stringify({bronze:2,silver:1,gold:1,opened:3}));
      localStorage.setItem('praireball.unlocks.v1',JSON.stringify(['cue:cobra','table:crate-coral']));
      localStorage.setItem('cuestar.settings.v2',JSON.stringify({sound:false,music:false,timer:0}));
    });
    await page.goto(url);await page.locator('#btn-crates').click();
    assert.equal(await page.locator('.crate-item').count(),37);assert.equal(await page.locator('.crate-card').count(),3);
    await page.screenshot({path:resolve(out,`cajas-${viewport.width}.png`),scale:'css'});
    await page.locator('#crate-family').selectOption('Chiikawa');assert.equal(await page.locator('.crate-item').count(),3);
    await page.locator('.crate-item').first().click();assert.equal(await page.locator('#crate-equip').isVisible(),false);
    await page.locator('.crate-reveal').evaluate(async n=>Promise.all(n.getAnimations().map(a=>a.finished)));
    await page.screenshot({path:resolve(out,`detalle-${viewport.width}.png`),scale:'css'});
    await page.keyboard.press('Escape');await page.locator('#crate-owned').check();assert.equal(await page.locator('#crate-empty').isVisible(),true);
    await page.locator('#crate-owned').uncheck();await page.locator('#crate-family').selectOption('all');
    const visual=await page.evaluate(async()=>{
      const {THEMED_CUES}=await import('./src/cue-editions.js'),{cueTexture}=await import('./src/equipment-art.js');
      return {count:THEMED_CUES.length,unique:new Set(THEMED_CUES.map(s=>cueTexture(s.id).toDataURL())).size,cached:THEMED_CUES.every(s=>cueTexture(s.id)===cueTexture(s.id))};
    });assert.deepEqual(visual,{count:21,unique:21,cached:true});
    await page.evaluate(()=>{const original=Math.random,values=[.2,0];Math.random=()=>values.length?values.shift():original();});
    await page.locator('[data-crate="gold"]').evaluate(b=>{b.click();b.click();});
    await page.locator('#crate-skip').click();await page.waitForFunction(()=>!document.querySelector('#crate-actions').hidden);
    assert.ok((await page.locator('.crate-reveal h3').innerText()).includes('Chiikawa'));
    await page.locator('.crate-reveal').evaluate(async n=>Promise.all(n.getAnimations().map(a=>a.finished)));
    await page.screenshot({path:resolve(out,`premio-${viewport.width}.png`),scale:'css'});await page.locator('#crate-equip').click();
    const saved=await page.evaluate(()=>({crates:JSON.parse(localStorage.getItem('praireball.crates.v1')),unlocks:JSON.parse(localStorage.getItem('praireball.unlocks.v1')),cue:window.__renderer.cueSkin.id}));
    assert.equal(saved.crates.gold,0);assert.equal(saved.crates.opened,4);assert.equal(saved.unlocks.length,3);assert.ok(saved.unlocks.includes('cue:cobra'));assert.equal(saved.cue,'chiikawa-chiikawa');
    await page.reload();await page.locator('#btn-crates').click();assert.equal(await page.locator('[data-crate="gold"]').isDisabled(),true);
    assert.equal(await page.evaluate(()=>window.__renderer.cueSkin.id),'chiikawa-chiikawa');
    await page.emulateMedia({reducedMotion:'reduce'});await page.locator('[data-crate="bronze"]').click();
    await page.waitForFunction(()=>!document.querySelector('#crate-actions').hidden);await page.keyboard.press('Escape');
    assert.equal(await page.locator('#crate-open').isVisible(),false);
    assert.equal(await page.evaluate(()=>document.querySelector('.crates-panel').scrollWidth>document.querySelector('.crates-panel').clientWidth+1),false);
    await page.locator('#crates-close').click();await page.locator('#go-arcade').click();
    assert.equal(await page.locator('.collab-card').count(),7);
    assert.equal(await page.locator('[data-event="pradera"] b').innerText(),'APA 8-Ball Classic');
    await page.locator('.collab-grid').scrollIntoViewIfNeeded();
    await page.screenshot({path:resolve(out,`copas-${viewport.width}.png`),scale:'css'});
    await page.locator('[data-event="cup-chiikawa"]').click();assert.equal(await page.locator('[data-event="cup-chiikawa"]').getAttribute('aria-pressed'),'true');
    await page.locator('#ar-start').click();assert.ok((await page.locator('#career-hub').innerText()).includes('Copa Chiikawa'));
    await page.reload();await page.locator('#go-arcade').click();assert.ok((await page.locator('#ar-resume').innerText()).includes('Copa Chiikawa'));
    await page.locator('#ar-resume button').click();assert.equal(await page.locator('.collab-hero-art').count(),1);
    report.views.push({viewport,...visual,openOnce:true,persisted:true,reducedMotion:true,cups:7,resumeCup:true});await context.close();
  }
  assert.deepEqual(report.errors,[]);await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));}
