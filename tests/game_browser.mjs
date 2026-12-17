import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('game-preview',{recursive:true});
const compat=process.env.GRAPHICS==='compat';
const browser=await chromium.launch({headless:true,args:compat?['--disable-webgl','--disable-webgl2','--disable-dev-shm-usage']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1365,height:768},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&/THREE\.WebGLProgram|Shader Error|TypeError|ReferenceError|SyntaxError/.test(m.text()))errors.push(m.text())});
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js',r=>r.fulfill({path:'node_modules/three/build/three.module.js',contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
try{
 await page.goto('http://127.0.0.1:8765/?test=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.body.dataset.ready==='true'||document.querySelector('#loaderror').textContent,{}, {timeout:60000});
 assert.equal(await page.locator('#loaderror').textContent(),'');
 assert.equal(await page.locator('body').getAttribute('data-renderer'),compat?'canvas':'webgl');
 await page.waitForTimeout(800);await page.screenshot({path:'game-preview/01-title.png',timeout:60000});
 await page.locator('#nav [data-screen=hangar]').click();
 await page.locator('[data-cat=cooling]').click();await page.locator('[data-option="2"]').click();
 await page.locator('[data-cat=battery]').click();await page.locator('[data-option="2"]').click();
 await page.locator('[data-cat=esc]').click();await page.locator('[data-option="2"]').click();
 await page.locator('[data-cat=prop]').click();await page.locator('[data-option="0"]').click();
 await page.locator('[data-cat=skin]').click();await page.locator('[data-option="1"]').click();
 assert.equal(await page.locator('#paint-tag').textContent(),'OCEAN RACER');
 await page.waitForTimeout(500);await page.screenshot({path:'game-preview/02-hangar.png',timeout:60000});
 await page.locator('#diagnostics').click();assert.ok(await page.locator('#modal-card').textContent().then(x=>x.includes('First law')));await page.locator('#close-diag').click();
 await page.locator('#nav [data-screen=map]').click();
 await page.locator('#mission-list [data-job=harbor]').click();await page.screenshot({path:'game-preview/03-dispatch.png',timeout:60000});
 await page.locator('#start-job').click();await page.locator('#vent').click();
 await page.waitForTimeout(500);await page.screenshot({path:'game-preview/04-flight.png',timeout:60000});
 let state=await page.evaluate(()=>window.__skybound.advance(20));assert.equal(state.quiz,0);
 await page.screenshot({path:'game-preview/05-quiz.png',timeout:60000});
 await page.locator('[data-answer="1"]').click();assert.match(await page.locator('#answer-feedback').textContent(),/CORRECT/);await page.locator('#continue-quiz').click();
 for(let i=0;i<20&&!state.done;i++){
  state=await page.evaluate(()=>window.__skybound.advance(15));
  console.log('Harbor test',state);
  if(state.quiz!==null){await page.locator('[data-answer="1"]').click();await page.locator('#continue-quiz').click()}
 }
 assert.equal(state.success,true,state.reason);
 await page.screenshot({path:'game-preview/06-results.png',timeout:60000});
 const before=await page.evaluate(()=>window.__skybound.profile().credits);
 assert.ok(before>0);await page.locator('#results-diag').click();await page.locator('#close-diag').click();
 assert.equal(await page.evaluate(()=>window.__skybound.profile().credits),before,'Viewing results must not pay twice');
 await page.locator('#results-hangar').click();await page.locator('[data-cat=skin]').click();await page.locator('[data-option="3"]').click();
 assert.equal(await page.locator('#paint-tag').textContent(),'PINE SCOUT');
 await page.locator('#nav [data-screen=flight]').click();await page.locator('#autopilot').click();assert.equal(await page.locator('#autopilot').textContent(),'ASSIST OFF');
 await page.locator('#camera').click();assert.equal(await page.locator('#camera').textContent(),'WIDE');
 await page.locator('#pause').click();await page.locator('#quit').click();await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.body.dataset.ready==='true',{}, {timeout:60000});
 await page.locator('#nav [data-screen=hangar]').click();assert.equal(await page.locator('#paint-tag').textContent(),'PINE SCOUT');
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);await page.screenshot({path:'game-preview/07-mobile-hangar.png',timeout:60000});
 await page.locator('#nav [data-screen=map]').click();await page.screenshot({path:'game-preview/08-mobile-map.png',timeout:60000});
 assert.deepEqual(errors,[]);
 console.log((compat?'No-WebGL compatibility':'WebGL')+' browser game interaction, quiz, harbor delivery, rewards, persistence and mobile viewport passed.');
}catch(e){console.error('Browser errors:',errors);await page.screenshot({path:'game-preview/failure.png',timeout:60000}).catch(()=>{});throw e}
finally{await browser.close()}
