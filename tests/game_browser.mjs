import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('game-preview',{recursive:true});
const compat=process.env.GRAPHICS==='compat';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:compat?['--disable-webgl','--disable-webgl2','--disable-dev-shm-usage']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1365,height:768},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&/THREE\.WebGLProgram|Shader Error|TypeError|ReferenceError|SyntaxError/.test(m.text()))errors.push(m.text())});
await page.route('https://cdn.jsdelivr.net/**',r=>r.abort()); // verify the game does not depend on a CDN
try{
 await page.goto('http://127.0.0.1:8765/?test=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.body.dataset.ready==='true'||document.querySelector('#loaderror').textContent,{}, {timeout:60000});
 assert.equal(await page.locator('#loaderror').textContent(),'');
 assert.equal(await page.locator('body').getAttribute('data-renderer'),compat?'canvas':'webgl');
 await page.locator('#tour').waitFor({state:'visible'});
 await page.screenshot({path:'game-preview/00-tour.png',timeout:60000});
 assert.match(await page.locator('#tour-title').textContent(),/Welcome/);
 for(let i=0;i<14;i++){await page.locator('#tour-next').click();await page.waitForTimeout(50)}
 assert.equal(await page.locator('#tour').isVisible(),false);
 await page.screenshot({path:'game-preview/01-title.png',timeout:60000});
 await page.locator('#nav [data-screen=guide]').click();assert.match(await page.locator('#guide').textContent(),/First law|first law/i);
 await page.screenshot({path:'game-preview/09-guide.png',timeout:60000});
 await page.locator('#replay-tour').click();await page.locator('#tour-skip').click();assert.equal(await page.locator('body').getAttribute('data-screen'),'guide');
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
 await page.locator('#mission-list [data-job=harbor]').click();
 async function mapFit(){
  assert.ok(await page.evaluate(()=>{
   const c=document.querySelector('#worldmap').getBoundingClientRect(),v=document.querySelector('#map-viewport').getBoundingClientRect();
   return c.width>100&&Math.abs(c.width-c.height)<1&&c.left>=v.left-1&&c.right<=v.right+1&&c.top>=v.top-1&&c.bottom<=v.bottom+1&&[...document.querySelectorAll('.map-pin')].every(p=>{const r=p.getBoundingClientRect();return r.left>=c.left&&r.right<=c.right&&r.top>=c.top&&r.bottom<=c.bottom})
  }),'Map and every mission pin must fit in the map viewport');
 }
 await mapFit();await page.screenshot({path:'game-preview/03-dispatch.png',timeout:60000});
 await page.locator('#start-job').click();await page.locator('#vent').click();
 assert.equal(await page.evaluate(()=>window.__skybound.state().phase),'takeoff');
 await page.waitForTimeout(500);await page.screenshot({path:'game-preview/04a-takeoff.png',timeout:60000});
 let state=await page.evaluate(()=>window.__skybound.advance(18));assert.equal(state.phase,'flight');assert.ok(state.quiz!==null);
 await page.screenshot({path:'game-preview/04-flight.png',timeout:60000});
 await page.screenshot({path:'game-preview/05-quiz.png',timeout:60000});
 await page.locator('[data-answer="'+await page.evaluate(()=>window.__skybound.question().correct)+'"]').click();assert.match(await page.locator('#answer-feedback').textContent(),/CORRECT/);await page.locator('#continue-quiz').click();
 let sawDrop=false,sawTouchdown=false;
 for(let i=0;i<130&&!state.done;i++){
  state=await page.evaluate(()=>window.__skybound.advance(2));
  if(state.phase==='drop'&&state.drop?.open>.95&&!sawDrop){sawDrop=true;await page.waitForTimeout(200);await page.screenshot({path:'game-preview/04b-parachute.png',timeout:60000})}
  if(state.drop?.touchdown!==null&&state.drop?.touchdown!==undefined)sawTouchdown=true;
  console.log('Harbor test',state);
  if(state.quiz!==null){await page.locator('[data-answer="'+await page.evaluate(()=>window.__skybound.question().correct)+'"]').click();await page.locator('#continue-quiz').click()}
 }
 assert.equal(state.success,true,state.reason);assert.ok(sawDrop&&sawTouchdown,'Delivery must show an opened parachute and package touchdown.');
 await page.screenshot({path:'game-preview/06-results.png',timeout:60000});
 const before=await page.evaluate(()=>window.__skybound.profile().credits);
 assert.ok(before>0);await page.locator('#results-diag').click();await page.locator('#close-diag').click();
 assert.equal(await page.evaluate(()=>window.__skybound.profile().credits),before,'Viewing results must not pay twice');
 // Exercise the second new cinematic in the real browser as well as the core test.
 await page.locator('#results-map').click();await page.locator('#mission-list [data-job=endurance]').click();await page.locator('#start-job').click();await page.locator('#vent').click();
 let landed=false;state=await page.evaluate(()=>window.__skybound.advance(0));
 for(let i=0;i<100&&!state.done;i++){
  state=await page.evaluate(()=>window.__skybound.advance(4));
  if(state.phase==='landing'&&!landed){landed=true;await page.waitForTimeout(200);assert.match(await page.locator('#cinematic-title').textContent(),/FINAL APPROACH/);await page.screenshot({path:'game-preview/04c-landing.png',timeout:60000})}
  if(state.quiz!==null){await page.locator('[data-answer="'+await page.evaluate(()=>window.__skybound.question().correct)+'"]').click();await page.locator('#continue-quiz').click()}
 }
 assert.ok(landed&&state.success&&state.phase==='parked',state.reason);
 await page.locator('#results-hangar').click();await page.locator('[data-cat=skin]').click();await page.locator('[data-option="3"]').click();
 assert.equal(await page.locator('#paint-tag').textContent(),'PINE SCOUT');
 await page.locator('#nav [data-screen=flight]').click();await page.evaluate(()=>window.__skybound.advance(16.5));await page.locator('#autopilot').click();assert.match(await page.locator('#autopilot').textContent(),/ASSIST OFF/);
 const beforeTurn=await page.evaluate(()=>window.__skybound.state().heading);await page.keyboard.down('d');await page.evaluate(()=>window.__skybound.advance(.6));await page.keyboard.up('d');const afterRight=await page.evaluate(()=>window.__skybound.state().heading);assert.ok(afterRight<beforeTurn,'Right input must turn visually right');await page.keyboard.down('a');await page.evaluate(()=>window.__skybound.advance(.6));await page.keyboard.up('a');assert.ok(await page.evaluate(()=>window.__skybound.state().heading)>afterRight,'Left input must turn visually left');
 await page.locator('#camera').click();assert.match(await page.locator('#camera').textContent(),/WIDE/);
 await page.locator('#pause').click();await page.locator('#quit').click();await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.body.dataset.ready==='true',{}, {timeout:60000});
 await page.locator('#nav [data-screen=hangar]').click();assert.equal(await page.locator('#paint-tag').textContent(),'PINE SCOUT');
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);await page.screenshot({path:'game-preview/07-mobile-hangar.png',timeout:60000});
 await page.locator('#nav [data-screen=map]').click();await page.waitForTimeout(200);await mapFit();await page.screenshot({path:'game-preview/08-mobile-map.png',timeout:60000});
 assert.deepEqual(errors,[]);
 console.log((compat?'No-WebGL compatibility':'WebGL')+' browser game interaction, quiz, harbor delivery, rewards, persistence and mobile viewport passed.');
}catch(e){console.error('Browser errors:',errors);await page.screenshot({path:'game-preview/failure.png',timeout:60000}).catch(()=>{});throw e}
finally{await browser.close()}
