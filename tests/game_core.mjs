import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JOBS,QUESTIONS,BUILD_DEFAULT,buildRatings,startGame,stepGame,answerQuiz,grade,point,sanitizeBuild,dropCargo,manualTurn,QUESTION_POOLS} from '../docs/game-v1/game-core.js';
import {groundHeight} from '../docs/game-v1/terrain.js';
assert.equal(fs.readFileSync('docs/game-v1/system.js','utf8'),fs.readFileSync('docs/release-20261212-r2/system.mjs','utf8'),'Physics equations must be identical');
assert.equal(sanitizeBuild({motor:999,cooling:Infinity}).motor,1);
assert.ok(Number.isFinite(groundHeight(20,30)));
const configs=[BUILD_DEFAULT,{...BUILD_DEFAULT,cooling:3,battery:2,esc:2,prop:0},{...BUILD_DEFAULT,cooling:3,battery:2,esc:2,prop:1},{...BUILD_DEFAULT,cooling:3,esc:2,prop:1}];
for(const c of configs){const r=buildRatings(c);assert.ok(Object.values(r.ratings).every(v=>Number.isFinite(v)&&v>=0&&v<=100));}
for(const j of JOBS.filter(j=>j.id!=='free')){
 let won=false;
 for(const c of configs){
  const s=startGame(c,j.id);s.vent=true;
  assert.equal(s.phase,'takeoff');assert.equal(s.speed,0);const phases=new Set([s.phase]);
  let chuteOpen=false,touchdown=false;
  for(let i=0;i<Math.ceil((j.limit+4)/.05)&&!s.done;i++){
   if(s.pendingQuiz!==null)answerQuiz(s,QUESTIONS[s.pendingQuiz].correct);
   stepGame(s,{},.05);phases.add(s.phase);chuteOpen ||= s.drop?.open>.95;touchdown ||= s.drop?.touchdown!=null;
  }
  console.log(j.id,'build',c.battery,c.prop,c.esc,c.cooling,'result',s.done,s.success,s.reason,'gates',s.gate+'/'+j.targets.length,'t',s.thermal.time.toFixed(1),'soc',s.thermal.soc.toFixed(3),'peak',Math.max(...Object.values(s.thermal.peak)).toFixed(1),'pos',s.x.toFixed(0),s.z.toFixed(0),s.y.toFixed(0));
  assert.ok(Number.isFinite(s.thermal.wh)&&s.thermal.soc>=0&&s.thermal.soc<=1);
  if(s.success){won=true;assert.ok(phases.has('climbout')&&phases.has('flight'));if(j.targets.some(t=>t.kind==='drop')){assert.ok(phases.has('drop'));assert.ok(chuteOpen&&touchdown)}if(j.id==='endurance'){assert.ok(phases.has('approach')&&phases.has('landing')&&phases.has('rollout'));assert.equal(s.phase,'parked');assert.equal(s.speed,0);assert.ok(Math.abs(s.x+480)<1&&Math.abs(s.z+790)<180)}assert.equal(s.gate,j.targets.length);assert.ok(grade(s).coins>0);break}
 }
 assert.ok(won,'At least one stock build must complete '+j.id);
}
const free=startGame(BUILD_DEFAULT,'free',[],{airborne:true});stepGame(free,{turn:1,climb:0},.025);assert.equal(free.assist,false);assert.equal(dropCargo(free),false);
assert.equal(manualTurn(false,true),-1);assert.equal(manualTurn(true,false),1);
for(const j of JOBS){
 assert.ok(QUESTION_POOLS[j.id].length>=6);
 const seen=[];
 for(let i=0;i<3;i++){const s=startGame(BUILD_DEFAULT,j.id,seen,{airborne:true});s.thermal.time=20;stepGame(s,{},.025);assert.ok(QUESTION_POOLS[j.id].includes(s.pendingQuiz));assert.ok(!seen.includes(s.pendingQuiz));seen.push(s.pendingQuiz)}
}
assert.equal(QUESTIONS.length,27);
console.log('Game core passed: source parity, build ratings, all five jobs and manual steering.');
