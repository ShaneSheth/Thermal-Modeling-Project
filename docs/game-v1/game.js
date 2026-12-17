import {createVisuals,drawMap,PAINTS,obstacles,T,mapX,mapY} from './world.js';
import {EXTENT,LANDMARKS,groundHeight,clamp} from './terrain.js';
import {JOBS,QUESTIONS,BUILD_DEFAULT,sanitizeBuild,MOTORS,BATTERIES,PROPS,ESCS,point,buildRatings,startGame,stepGame,manualTurn,targetOf,canDrop,dropCargo,answerQuiz,endFlight,warning,grade} from './game-core.js';
import {MISSION_TIPS} from './learning.js';
import {makeTour} from './tour.js';
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],test=new URLSearchParams(location.search).get('test')==='1';
const num=(x,d=0)=>Number.isFinite(x)?x.toFixed(d):'—',pct=x=>Math.round(x*100)+'%',money=x=>Math.round(x).toLocaleString('en-US');
const CATEGORIES=[{id:'motor',name:'Motor',icon:'◎',description:'Motor speed constant, resistance and example current rating.',options:MOTORS.map((m,i)=>({name:['Torque Scout','Aeris Balanced','Velocity Pro'][i],sub:m.kv+' KV · '+m.max+' A · '+m.r+' Ω',icon:'◎'}))},
 {id:'battery',name:'Battery',icon:'▰',description:'More capacity increases range, but electrical voltage and resistance also change the operating point.',options:BATTERIES.map((b,i)=>({name:['Compact Pack','Cruise Pack','Long Range'][i],sub:b.name+' · '+b.max+' A',icon:'▰'}))},
 {id:'esc',name:'ESC',icon:'ϟ',description:'Controller efficiency determines the fraction of electrical power passed to the motor.',options:ESCS.map((e,i)=>({name:['Standard Drive','Eco Drive','ZeroRush'][i],sub:pct(e.eta)+' efficient · '+e.max+' A',icon:'ϟ'}))},
 {id:'prop',name:'Propeller',icon:'✣',description:'Different diameter and pitch archetypes change propeller load, shaft speed and thrust.',options:PROPS.map((p,i)=>({name:['Cruise Blade','All-Rounder','Power Blade'][i],sub:p.name+' · '+['lighter load','balanced load','higher load'][i],icon:'✣'}))},
 {id:'cooling',name:'Cooling',icon:'❄',description:'An illustrative exposed-component heat-transfer multiplier. It changes cooling, not motor efficiency.',options:[{name:'Compact Cowl',sub:'0.6× convection · warm',icon:'◐',value:.6},{name:'Ram-Air Intake',sub:'1.5× convection · balanced',icon:'◒',value:1.5},{name:'High-Flow Scoop',sub:'3.0× convection · cool',icon:'❄',value:3}]},
 {id:'skin',name:'Livery',icon:'◈',description:'Paint and decals are cosmetic. Win jobs to purchase new liveries with in-game credits.',options:PAINTS.map((p,i)=>({name:p.name,sub:i<3?'Included livery':(i===3?'250':i===4?'450':'750')+' ◆ to unlock',color:p.body,icon:'◈'}))}];
function load(){
 try{const p=JSON.parse(localStorage.getItem('skybound-v1')||'{}');const finite=v=>Number.isFinite(v)?clamp(Math.floor(v),0,1e8):0;
 return {credits:finite(p.credits),xp:finite(p.xp),owned:[...new Set([0,1,2,...(Array.isArray(p.owned)?p.owned.filter(x=>Number.isInteger(x)&&x>=3&&x<6):[])])],recentQuestions:Array.isArray(p.recentQuestions)?p.recentQuestions.filter(x=>Number.isInteger(x)&&QUESTIONS[x]).slice(-18):[],completed:p.completed&&typeof p.completed==='object'?Object.fromEntries(JOBS.map(j=>[j.id,clamp(finite(p.completed[j.id]),0,3)])):{} ,build:sanitizeBuild(p.build||{})}
 }catch{return {credits:0,xp:0,owned:[0,1,2],recentQuestions:[],completed:{},build:{...BUILD_DEFAULT}}}
}
const profile=load();let build=profile.build;if(!profile.owned.includes(build.skin))build.skin=0;
function save(){profile.build=build;try{localStorage.setItem('skybound-v1',JSON.stringify(profile))}catch{}}
function refreshProfile(){const level=1+Math.floor(profile.xp/300);$('level').textContent=String(level).padStart(2,'0');$('rank').textContent=level>=8?'ISLAND ACE':level>=4?'SKY CAPTAIN':level>=2?'AIR SERVICE PILOT':'ROOKIE PILOT';$('xpbar').firstElementChild.style.width=(profile.xp%300/3)+'%';$('credit').textContent=money(profile.credits)}
const visuals=createVisuals($('stage'),test);
let screen='home',selected='harbor',category='motor',flight=null,paused=false,cameraMode='chase',modalKind='',eventSeen=0,targetSeen=-1,lastHud=0,flightAwarded=false,toastTimer=0,flightToastTimer=0;
const keys={a:false,d:false,w:false,s:false,q:false,e:false};
let soundOn=false,audio=null,engine=null,engineGain=null;
function soundToggle(){soundOn=!soundOn;$('sound').textContent=soundOn?'♫':'♪';$('sound').title=soundOn?'Sound on':'Sound off';
 if(soundOn){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();if(!engine){engine=audio.createOscillator();engine.type='triangle';engineGain=audio.createGain();engineGain.gain.value=0;engine.connect(engineGain).connect(audio.destination);engine.start()}}catch{soundOn=false}}
 if(engineGain&&!soundOn)engineGain.gain.setTargetAtTime(0,audio.currentTime,.1);toast(soundOn?'Audio enabled':'Audio muted')}
function chime(ok=true){if(!soundOn||!audio)return;[0,.11,.22].forEach((delay,i)=>{const osc=audio.createOscillator(),g=audio.createGain();osc.type='sine';osc.frequency.value=(ok?[440,554,659]:[330,277,220])[i];const t=audio.currentTime+delay;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.055,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.22);osc.connect(g).connect(audio.destination);osc.start(t);osc.stop(t+.25)})}
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2500)}
function flightToast(text){$('flight-toast').textContent=text;$('flight-toast').style.opacity=1;clearTimeout(flightToastTimer);flightToastTimer=setTimeout(()=>$('flight-toast').style.opacity=0,1900)}
function modal(html,kind,wide=false){modalKind=kind;paused=screen==='flight';clearKeys();$('modal-card').className='modal-card'+(wide?' wide':'');$('modal-card').innerHTML=html;$('modal').hidden=false;requestAnimationFrame(()=>{const b=$('modal-card').querySelector('button:not([disabled])');if(b)b.focus({preventScroll:true})})}
function closeModal(){modalKind='';$('modal').hidden=true;paused=false;clearKeys()}
function clearKeys(){Object.keys(keys).forEach(k=>keys[k]=false)}
function showScreen(name){
 if(name==='flight'){launch('free');return}
 closeModal();screen=name;flight=null;clearKeys();document.body.dataset.screen=name;
 all('.screen').forEach(el=>el.classList.toggle('active',el.id===name));all('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.screen===name));
 visuals.appearance(build,build.skin);visuals.switchScene(name);refreshProfile();
 if(name==='hangar')renderHangar();if(name==='map')renderMap();if(name==='guide'){
 const compat=document.body.dataset.renderer==='canvas';$('guide-graphics-status').textContent=compat?'Currently using compatibility graphics.':'Currently using full 3D WebGL graphics.';
 $('toggle-graphics').textContent=compat?'TRY FULL 3D GRAPHICS ↗':'USE COMPATIBILITY GRAPHICS ↗';
 $('guide').querySelector('.guide-scroll').scrollTop=0;
 }
}
function renderHangar(){
 $('part-tabs').innerHTML=CATEGORIES.map(c=>'<button data-cat="'+c.id+'" class="'+(c.id===category?'active':'')+'"><span>'+c.icon+'</span>'+c.name+'</button>').join('');
 const cat=CATEGORIES.find(c=>c.id===category);
 $('part-options').innerHTML='<p class="part-caption">'+cat.description+'</p>'+cat.options.map((o,i)=>{
  const active=cat.id==='cooling'?build.cooling===o.value:build[cat.id]===i,cost=[0,0,0,250,450,750][i]||0,locked=cat.id==='skin'&&!profile.owned.includes(i);
  return '<button class="option '+(active?'selected':'')+'" data-option="'+i+'" '+(locked&&profile.credits<cost?'disabled':'')+'><span class="option-icon" '+(o.color?'style="background:'+o.color+'"':'')+'>'+o.icon+'</span><span><strong>'+o.name+'</strong><small>'+o.sub+'</small></span><span class="check">'+(active?'✓':locked?'🔒':'›')+'</span></button>'
 }).join('');
 const rated=buildRatings(build,JOBS.find(j=>j.id===selected)?.ambient||25);
 $('stats').innerHTML=Object.entries(rated.ratings).map(([key,val])=>'<div class="stat"><div class="stat-label"><span>'+key+'</span><b>'+val+'<small style="font:11px var(--font);color:#a7bdc3"> /100</small></b></div><div class="meter"><i style="width:'+val+'%;background:'+(val<40?'linear-gradient(90deg,#e5a14c,#ffcf7b)':'linear-gradient(90deg,#52bca7,#b2e58e)')+'"></i></div></div>').join('');
 const peak=Math.max(...Object.values(rated.run.state.peak)),message=peak>60?'Hot-running build in the prescribed bench run. Try more cooling or a smaller propeller.':'This build stays within the 60°C classroom target in the prescribed bench run.';
 $('build-advice').innerHTML='<b>'+(peak>60?'THERMAL CAUTION':'BUILD LOOKS GOOD')+'</b><br>'+message+'<br><small>Illustrative comparative game ratings.</small>';
 $('paint-tag').textContent=PAINTS[build.skin].name.toUpperCase();visuals.appearance(build,build.skin);save();
}
function selectPart(i){const cat=CATEGORIES.find(c=>c.id===category),o=cat.options[i];if(!o)return;
 if(category==='skin'&&!profile.owned.includes(i)){const cost=[0,0,0,250,450,750][i];if(profile.credits<cost)return;profile.credits-=cost;profile.owned.push(i);toast(o.name+' livery unlocked!');chime()}
 if(category==='cooling')build.cooling=o.value;else build[category]=i;renderHangar();refreshProfile();
}
function selectedJob(){return JOBS.find(j=>j.id===selected)||JOBS[0]}
function renderMap(){
 const job=selectedJob();
 $('mission-list').innerHTML=JOBS.map(j=>'<button class="job '+(j.id===selected?'active':'')+'" data-job="'+j.id+'"><span class="job-icon">'+j.icon+'</span><span><b>'+j.name+(profile.completed[j.id]?' '+('★'.repeat(profile.completed[j.id])):'')+'</b><small>'+j.subtitle+'</small></span><span class="reward">'+(j.reward?'◆ '+j.reward:'EXPLORE')+'</span></button>').join('');
 $('mission-detail').innerHTML='<div class="panel-label">'+job.district+' / '+job.difficulty.toUpperCase()+'</div><h3>'+job.name+'</h3><p>'+job.desc+'</p><p class="mission-tip"><b>ENGINEER TIP</b> · '+MISSION_TIPS[job.id]+'</p><div class="mission-tags"><span>'+job.ambient+'°C AMBIENT</span><span>'+job.challenge.toUpperCase()+'</span><span>'+(job.limit?Math.ceil(job.limit/60)+' MIN DISPATCH':'NO TIMER')+'</span></div><button id="start-job" class="primary full">LAUNCH '+(job.id==='free'?'FREE FLIGHT':'MISSION')+' <span>↗</span></button>';
 layoutPins();
}
function layoutPins(){
 if(screen!=='map')return;
 const viewport=$('map-viewport'),square=$('map-square'),canvas=$('worldmap');
 const size=Math.floor(Math.min(viewport.clientWidth,viewport.clientHeight));
 if(size<50)return;
 square.style.width=square.style.height=size+'px';
 const pixels=Math.max(1,Math.round(size*Math.max(1.5,Math.min(devicePixelRatio||1,2))));
 if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=canvas.height=pixels;}
 drawMap(canvas,selectedJob().targets);
 const entries=[['harbor',LANDMARKS.harbor],['race',{x:610,z:-240}],['mountain',LANDMARKS.mountain],['desert',LANDMARKS.desert],['endurance',LANDMARKS.island],['free',LANDMARKS.home]];
 $('map-pins').innerHTML=entries.map(([id,l])=>{const j=JOBS.find(j=>j.id===id);return '<button aria-label="'+j.name+'" title="'+j.name+'" class="map-pin '+(id===selected?'active':'')+'" data-job="'+id+'" style="left:'+(mapX(l.x)*100)+'%;top:'+(mapY(l.z)*100)+'%">'+j.icon+'</button>'}).join('');
}
if(window.ResizeObserver)new ResizeObserver(layoutPins).observe($('map-viewport'));
else addEventListener('resize',layoutPins);
function selectJob(id){if(!JOBS.some(j=>j.id===id))return;selected=id;renderMap()}
function launch(id,tutorial=false){
 if(!JOBS.some(j=>j.id===id))id='free';selected=id;flight=startGame(build,id,profile.recentQuestions,{airborne:tutorial});paused=false;flightAwarded=false;targetSeen=-1;eventSeen=0;cameraMode='chase';clearKeys();closeModal();screen='flight';document.body.dataset.screen='flight';all('.screen').forEach(el=>el.classList.toggle('active',el.id==='flight'));
 visuals.appearance(flight.config,build.skin);visuals.switchScene('flight');$('camera').innerHTML='CHASE <kbd>C</kbd>';$('flight-toast').style.opacity=0;$('job-title').textContent=flight.job.name.toUpperCase();$('job-reward').textContent=flight.job.reward?'◆ '+flight.job.reward+' BASE REWARD':'EXPLORE SOLARA';
 updateFlightHUD(true);if(!tutorial){toast('Cleared for takeoff · Automatic departure, then your controls.');chime();}
}
function currentInputs(){return {turn:manualTurn(keys.a,keys.d),climb:Number(keys.w)-Number(keys.s),powerUp:keys.e,powerDown:keys.q}}
function tick(seconds){
 if(screen!=='flight'||!flight||paused)return;
 let remain=seconds;
 while(remain>1e-6&&!flight.done&&flight.pendingQuiz===null){const h=Math.min(.025,remain);stepGame(flight,currentInputs(),h,obstacles);remain-=h}
 if(flight.pendingQuiz!==null&&!flight.done){showQuiz(flight.pendingQuiz)}
 if(flight.done&&!flightAwarded){finish()}
}
function meter(id,value,color){const el=$(id);el.style.width=clamp(value,0,100)+'%';if(color)el.style.background=color}
function clock(seconds){const n=Math.max(0,Math.floor(seconds));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function updateFlightHUD(force=false){
 if(!flight)return;const s=flight,t=targetOf(s),th=s.thermal;
 $('autopilot').innerHTML=(s.assist?'ASSIST ON':'ASSIST OFF')+' <kbd>F</kbd>';$('autopilot').style.borderColor=s.assist?'#94edc9a8':'#d8e5e84d';
 $('vent').innerHTML=(s.vent?'VENT OPEN':'VENT SHUT')+' <kbd>V</kbd>';$('vent').style.borderColor=s.vent?'#94edc9a8':'#d8e5e84d';
 $('objective').textContent=t?(t.kind==='drop'?'Deliver cargo · ':t.kind==='land'?'Return and land · ':'Fly through · ')+t.label:'Explore Solara Island · land or end from pause';
 $('timer').textContent=s.job.limit?clock(Math.max(0,s.job.limit-th.time)):clock(th.time);
 $('job-progress').innerHTML=s.job.targets.map((_,i)=>'<i class="'+(i<s.gate?'done':'')+'"></i>').join('');
 $('speed').textContent=num(s.speed);$('alt').textContent=num(['takeoff','rollout','parked'].includes(s.phase)?0:Math.max(0,s.y-Math.max(0,groundHeight(s.x,s.z))));$('power').textContent=num(s.power*100);meter('power-bar',s.power*100,'#ffca75');
 $('soc').textContent=pct(th.soc);meter('soc-bar',th.soc*100,th.soc<.2?'#f87b70':th.soc<.35?'#ffcb78':'#9ce68b');
 for(const k of ['motor','esc','battery']){$('temp-'+k).textContent=num(th[k])+'°';const row=$(k+'-heat');row.className='heat-row '+(th[k]>=60?'hot':th[k]>=55?'warm':'');const i=row.querySelector('.meter i');i.style.width=clamp(th[k]/100*100,0,100)+'%';i.style.background=th[k]>=60?'#ff7771':th[k]>=55?'#ffc574':'linear-gradient(90deg,#5dc5b0,#b8e88b)'}
 $('current').textContent=num(s.point.current,1)+' A · '+num(s.point.voltage,1)+' V';
 $('flight-status').textContent=s.assist?'ASSIST ON · Follows your route; steer to take over.':canDrop(s)?'IN THE DROP ZONE · Press Space or tap Release Cargo.':'MANUAL FLIGHT · Press F for route assistance.';
 const automated=s.phase!=='flight',cinematic={
  takeoff:['AUTOMATIC TAKEOFF','Rolling down the runway · Controls unlock after climb-out.'],
  climbout:['LIFTOFF','Climbing to a safe altitude · Navigation assist is ready.'],
  drop:[s.drop?.touchdown!==null?'DELIVERY CONFIRMED':s.drop?.open>.9?'PARACHUTE OPEN':'CARGO RELEASE',s.drop?.touchdown!==null?'Package safely on the ground.':s.drop?.open>.9?'Watching the package descend.':'Cargo camera · parachute deploying.'],
  approach:['AUTOMATIC LANDING','Turning onto the final approach at Solara Airfield.'],
  landing:['FINAL APPROACH','Descending toward runway 18.'],
  rollout:['TOUCHDOWN','Braking to a stop.']
 }[s.phase];
 document.body.dataset.phase=s.phase;
 $('cinematic').hidden=!cinematic||s.done;
 if(cinematic){$('cinematic-title').textContent=cinematic[0];$('cinematic-detail').textContent=cinematic[1];$('flight-status').textContent='AUTOMATIC SEQUENCE · Pilot controls temporarily held.'}
 $('autopilot').disabled=automated;$('camera').disabled=automated;
 $('flight-help').classList.toggle('automatic-controls',automated);
 for(const b of all('[data-key]'))b.disabled=automated;
 const w=warning(s);$('alert').className=w.kind;$('alert').textContent=w.text;
 $('drop-prompt').hidden=!canDrop(s)||s.assist;$('heading').textContent=['N','NE','E','SE','S','SW','W','NW'][((Math.round(-s.heading/(Math.PI/4))%8)+8)%8];
 $('distance').textContent=t?Math.round(Math.hypot(t.x-s.x,t.z-s.z))+' m · '+(s.gate+1)+'/'+s.job.targets.length:'FREE AIRSPACE';
 drawMap($('minimap'),s.job.targets.slice(s.gate),s);
 if(force||s.gate!==targetSeen){visuals.target(t);targetSeen=s.gate}
 if(s.eventId!==eventSeen){eventSeen=s.eventId;if(!s.done&&s.pendingQuiz===null){flightToast(s.lastEvent);if(s.gate>0)chime()}}
}
function updateWaypoint(){if(!flight||screen!=='flight')return;const t=targetOf(flight),wp=$('waypoint');if(!t||flight.done||flight.phase!=='flight'){wp.hidden=true;return}
 const p=visuals.project(t),bearing=Math.atan2(t.x-flight.x,t.z-flight.z),err=Math.atan2(Math.sin(bearing-flight.heading),Math.cos(bearing-flight.heading));wp.hidden=false;
 if(p.visible){wp.style.left=p.x+'px';wp.style.top=p.y+'px';wp.firstElementChild.textContent='◇'}
 else{wp.style.left=(err>0?11:89)+'%';wp.style.top='42%';wp.firstElementChild.textContent=err>0?'‹':'›'}
 $('wp-label').textContent=t.label.toUpperCase();$('wp-distance').textContent=Math.round(Math.hypot(t.x-flight.x,t.z-flight.z))+' m';
}
function cycleCamera(){if(flight?.phase!=='flight')return;cameraMode=cameraMode==='chase'?'wide':cameraMode==='wide'?'cockpit':'chase';$('camera').innerHTML=(cameraMode==='cockpit'?'NOSE VIEW':cameraMode.toUpperCase())+' <kbd>C</kbd>'}
function toggleAssist(){if(!flight||flight.phase!=='flight')return;flight.assist=!flight.assist;clearKeys();toast(flight.assist?'Navigation assist enabled · automatic cargo release':'Manual flight · steer with W/A/S/D');updateFlightHUD()}
function toggleVent(){if(!flight)return;flight.vent=!flight.vent;toast(flight.vent?'Cooling vent open · 1.35× exposed convection':'Cooling vent closed');updateFlightHUD()}
function doDrop(){if(!flight||paused||flight.phase!=='flight')return;if(dropCargo(flight)){chime();updateFlightHUD();if(flight.done)finish()}else toast('Get inside the cargo zone at 17–92 m above ground and 12–38 m/s.')}
function showQuiz(qi){
 const q=QUESTIONS[qi];
 profile.recentQuestions=profile.recentQuestions.filter(id=>id!==qi);profile.recentQuestions.push(qi);profile.recentQuestions=profile.recentQuestions.slice(-18);save();
 modal('<div class="eyebrow"><i></i> FIELD ENGINEER / +100 XP</div><h2>'+q.title+'</h2><p>'+q.prompt+'</p><div id="answers">'+q.choices.map((c,i)=>'<button class="question" data-answer="'+i+'">'+String.fromCharCode(65+i)+' &nbsp; '+c+'</button>').join('')+'</div><div id="answer-feedback"></div><button id="continue-quiz" class="primary full" disabled>RETURN TO FLIGHT <span>↗</span></button><p class="fine">Flight and dispatch timer paused for this challenge.</p>','quiz');
}
function chooseAnswer(i){
 if(!flight||modalKind!=='quiz'||flight.pendingQuiz===null)return;const r=answerQuiz(flight,i);if(!r)return;
 all('#answers button').forEach((b,j)=>{b.disabled=true;if(j===r.question.correct)b.classList.add('correct');else if(j===i)b.classList.add('wrong')});
 $('answer-feedback').innerHTML='<div class="answer-msg"><b>'+(r.correct?'✓ CORRECT · +100 XP':'NOT QUITE · LEARNING MOMENT')+'</b><br>'+r.question.why+'</div>';$('continue-quiz').disabled=false;$('continue-quiz').focus();chime(r.correct);
}
function pauseMenu(){
 if(!flight||flight.done||modalKind==='quiz')return;
 modal('<div class="eyebrow"><i></i> FLIGHT PAUSED</div><h2>Taking a breather.</h2><p>Change controls, review your aircraft or return to the hangar.</p><div class="modal-actions"><button id="resume" class="primary">RESUME FLIGHT ↗</button><button id="restart" class="secondary">↺ RESTART JOB</button><button id="pause-sound" class="secondary">'+(soundOn?'MUTE':'ENABLE SOUND')+'</button><button id="end-flight" class="secondary">'+(flight.job.id==='free'?'END FLIGHT':'ABANDON JOB')+'</button><button id="quit" class="secondary">RETURN TO HANGAR</button></div><h3>Flight controls</h3><p><b>W / ↑:</b> climb &nbsp; <b>S / ↓:</b> descend<br><b>A / ←:</b> turn left &nbsp; <b>D / →:</b> turn right<br><b>Q / E:</b> less / more power<br><b>V:</b> toggle cooling vent &nbsp; <b>F:</b> toggle navigation assist &nbsp; <b>C:</b> camera &nbsp; <b>P / Esc:</b> pause<br><b>Space:</b> release cargo inside the delivery zone. Manual steering disengages assist; turn it back on with the HUD button.</p><p class="fine">Arcade flight dynamics, original coupled propulsion equations. The island world and missions are fictional.</p>','pause');
}
function finish(award=true){
 if(!flight||(flightAwarded&&award))return;const s=flight,r=grade(s);
 if(!flightAwarded){flightAwarded=true;profile.xp+=r.xp;profile.credits+=r.coins;if(s.success&&s.job.id!=='free')profile.completed[s.job.id]=Math.max(profile.completed[s.job.id]||0,r.stars);save();refreshProfile();chime(s.success);}
 updateFlightHUD(true);
 const peak=s.thermal.peak,items=[['MISSION TIME',clock(s.thermal.time)],['CHARGE LEFT',pct(s.thermal.soc)],['ENERGY USED',num(s.thermal.wh,1)+' Wh'],['MOTOR PEAK',num(peak.motor,1)+'°C'],['ESC PEAK',num(peak.esc,1)+'°C'],['PACK PEAK',num(peak.battery,1)+'°C']];
 const suggestion=!s.success?'Review your route and aircraft setup before trying again.':!r.thermal?'Your cargo made it, but at least one component exceeded the 60°C classroom target. A higher-flow scoop, smaller propeller or lower power can help.':!r.reserve?'Your charge reserve was low. Use a higher-capacity battery or conserve power.':'Great thermal management. Your aircraft stayed within the classroom target.';
 modal('<div class="eyebrow"><i></i> '+(s.success?'DISPATCH COMPLETE':'DISPATCH FAILED')+'</div><h2>'+ (s.success?'Mission accomplished.':'Back to the workshop.')+'</h2><div class="stars" aria-label="'+r.stars+' stars out of 3">'+('★'.repeat(r.stars)+'☆'.repeat(3-r.stars))+'</div><p>'+s.reason+'</p><div class="results">'+items.map(([k,v])=>'<div class="result"><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div><div class="answer-msg"><b>◆ +'+money(r.coins)+' credits &nbsp; · &nbsp; +'+money(r.xp)+' XP</b><br>Engineer questions: '+s.correct+' correct, '+s.wrong+' incorrect.<br>'+suggestion+'</div><div class="modal-actions"><button id="results-hangar" class="primary">BACK TO HANGAR ↗</button><button id="results-map" class="secondary">MORE JOBS</button><button id="results-retry" class="secondary">TRY AGAIN</button><button id="results-diag" class="secondary">FLIGHT DATA</button></div><p class="fine">Stars: complete objectives, retain ≥20% charge, and stay at or below 60°C peak temperature. Illustrative thresholds, not hardware-certified limits.</p>','results');
}
function chart(samples,ambient=25){
 const w=370,h=180,pad=32,end=Math.max(1,samples.at(-1)?.time||0),high=Math.max(65,...samples.flatMap(s=>[s.motor,s.esc,s.battery]))+5,low=Math.min(ambient,20),x=t=>pad+(w-pad-10)*t/end,y=v=>h-pad-(h-pad-12)*(v-low)/(high-low);
 const series=[['motor','#ffb960'],['esc','#73d1e6'],['battery','#86e5a5']];
 return '<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Component temperatures by simulated time" xmlns="http://www.w3.org/2000/svg"><rect x="'+pad+'" y="12" width="'+(w-pad-10)+'" height="'+(h-pad-12)+'" fill="#102530"/>'+[low,40,60,high].map(v=>'<path d="M'+pad+' '+y(v)+'H'+(w-10)+'" stroke="'+(v===60?'#f2bd66':'#c8e2e72a')+'" stroke-dasharray="'+(v===60?'5 4':'0')+'"/><text x="'+(pad-4)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="9" fill="#c7dce0">'+Math.round(v)+'°</text>').join('')+series.map(([k,c])=>'<polyline points="'+samples.map(s=>x(s.time).toFixed(1)+','+y(s[k]).toFixed(1)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="2.1" stroke-linejoin="round"/>').join('')+'<text x="'+pad+'" y="'+(h-10)+'" fill="#c7dce0" font-size="10">0 s</text><text x="'+(w-10)+'" y="'+(h-10)+'" text-anchor="end" fill="#c7dce0" font-size="10">'+num(end)+' s</text></svg><div style="display:flex;justify-content:space-between;font-size:11px;color:#dce9e5"><span style="color:#ffb960">● Motor</span><span style="color:#73d1e6">● ESC</span><span style="color:#86e5a5">● Pack</span><span>┄ 60°C</span></div>';
}
let diagReturn='';
function diagnostics(live=false,returnTo=''){
 diagReturn=returnTo;const r=buildRatings(build,selectedJob().ambient),s=live&&flight?flight:null,p=s?s.point:r.p,c=s?s.config:r.c,th=s?s.thermal:r.run.state,samples=s?s.samples:r.run.rows;
 const row=[['Motor',MOTORS[c.motor].kv+' KV'],['Propeller',PROPS[c.prop].name],['ESC efficiency',pct(ESCS[c.esc].eta)],['Battery',BATTERIES[c.battery].name],['Power setting',pct(s?s.power:r.power)],['Airspeed',num(s?s.speed:23,1)+' m/s'],['Shaft speed',num(p.rpm)+' RPM'],['Battery current',num(p.current,2)+' A'],['Motor current',num(p.motorCurrent,2)+' A'],['Loaded voltage',num(p.voltage,2)+' V'],['Electrical input',num(p.input,1)+' W'],['Shaft output',num(p.shaft,1)+' W'],['Thrust',num(p.thrust,2)+' N'],['Motor loss',num(p.motorHeat,1)+' W'],['ESC loss',num(p.escHeat,1)+' W'],['Battery loss',num(p.batteryHeat,1)+' W']];
 modal('<div class="eyebrow"><i></i> ENGINEERING NOTEBOOK</div><h2>'+ (s?'Flight diagnostics':'Aircraft diagnostics')+'</h2><p>'+(s?'Live model operating point and recorded temperature history.':'Steady 23 m/s operating point and a prescribed 202 s bench mission using the current build. The bench is a comparison, not a flight prediction.')+'</p><div class="diagnostics-grid"><section><h3>Powertrain</h3><table>'+row.map(([k,v])=>'<tr><td>'+k+'</td><td>'+v+'</td></tr>').join('')+'</table></section><section><h3>Thermal history</h3>'+chart(samples,c.ambient)+'<p><b>Energy:</b> '+num(th.wh,2)+' Wh &nbsp; <b>Charge:</b> '+pct(th.soc)+'</p><p><b>First law:</b> mcₚ dT/dt = Q̇gen − hA(T − T∞)</p><p><b>Battery:</b> Q̇ = I²R &nbsp; <b>Convection:</b> h increases with √airspeed.</p><p class="fine">Model source is the previous thermodynamics project. Motor torque is balanced against propeller load, and battery state of charge and component temperatures update over time. Classroom estimates only; no experimental calibration. Gameplay derating and motion are separate simplified rules.</p></section></div><button id="close-diag" class="primary">CLOSE NOTEBOOK ↗</button>','diagnostics',true);
}
function returnDiag(){if(diagReturn==='results'){finish(false)}else closeModal()}
const tour=makeTour({
 go(name){if(name==='flight')launch('free',true);else showScreen(name)},
 getScreen:()=>screen,
 onFinish(origin){try{localStorage.setItem('skybound-tour-seen','1')}catch{}showScreen(origin==='guide'?'guide':'home');toast('Flight guide is always available from the menu.')}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled||tour.active)return;const id=b.id;
 if(b.dataset.screen){if(b.dataset.screen==='flight')launch('free');else showScreen(b.dataset.screen);return}
 if(b.dataset.cat){category=b.dataset.cat;renderHangar();return}
 if(b.dataset.option!==undefined){selectPart(Number(b.dataset.option));return}
 if(b.dataset.job){selectJob(b.dataset.job);return}
 if(b.dataset.answer!==undefined){chooseAnswer(Number(b.dataset.answer));return}
 switch(id){
 case 'play':showScreen('map');break;
 case 'replay-tour':tour.start();break;
 case 'toggle-graphics':{const url=new URL(location.href);if(document.body.dataset.renderer==='canvas')url.searchParams.delete('graphics');else url.searchParams.set('graphics','compat');location.assign(url);break;}
 case 'reset-build':build={...BUILD_DEFAULT};renderHangar();toast('Default aircraft restored');break;
 case 'start-job':launch(selected);break;
 case 'diagnostics':diagnostics();break;
 case 'flight-diag':diagnostics(true);break;
 case 'close-diag':returnDiag();break;
 case 'autopilot':toggleAssist();break;
 case 'vent':toggleVent();break;
 case 'camera':cycleCamera();break;
 case 'pause':pauseMenu();break;
 case 'resume':closeModal();break;
 case 'drop':doDrop();break;
 case 'continue-quiz':closeModal();break;
 case 'restart':case 'results-retry':launch(flight.job.id);break;
 case 'quit':case 'results-hangar':showScreen('hangar');break;
 case 'results-map':showScreen('map');break;
 case 'results-diag':diagnostics(true,'results');break;
 case 'end-flight':endFlight(flight,flight.job.id==='free','Flight ended by pilot.');closeModal();finish();break;
 case 'sound':soundToggle();break;
 case 'pause-sound':soundToggle();pauseMenu();break;
 case 'fullscreen':if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>toast('Fullscreen not available'));break;
 }
});
const keymap={ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s',a:'a',d:'d',w:'w',s:'s',q:'q',e:'e'};
addEventListener('keydown',e=>{
 if(tour.active||screen!=='flight'||!flight)return;const k=e.key.length===1?e.key.toLowerCase():e.key;
 if((k==='Escape'||k==='p')&&!e.repeat){e.preventDefault();if(modalKind==='pause')closeModal();else if(!modalKind)pauseMenu();return}
 if(paused||modalKind||flight.done)return;
 if(keymap[k]){e.preventDefault();keys[keymap[k]]=true;return}
 if(e.repeat)return;if(k===' '){e.preventDefault();doDrop()}else if(k==='c'){cycleCamera()}else if(k==='v'){toggleVent()}else if(k==='f'){toggleAssist()}
});
addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(keymap[k])keys[keymap[k]]=false});
addEventListener('blur',()=>{clearKeys()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearKeys();if(!tour.active&&screen==='flight'&&!paused&&!flight?.done)pauseMenu()}});
all('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{if(paused||tour.active)return;e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys[b.dataset.key]=false)});
let last=performance.now(),sceneTime=0;
function frame(now){
 const dt=clamp((now-last)/1000,0,.055);last=now;sceneTime+=dt;
 if(screen==='flight'&&flight&&!paused&&!tour.active&&!test)tick(dt*1.45);
 if(screen==='flight'&&flight&&now-lastHud>120){lastHud=now;updateFlightHUD()}
 visuals.update(dt,sceneTime,flight,cameraMode);updateWaypoint();
 if(engineGain&&audio){const audible=screen==='flight'&&!paused&&!flight?.done&&soundOn;engineGain.gain.setTargetAtTime(audible?.018:0,audio.currentTime,.10);engine.frequency.setTargetAtTime(40+(flight?.point?.rpm||0)*.012,audio.currentTime,.1)}
 requestAnimationFrame(frame);
}
showScreen('home');$('loading').classList.add('gone');document.body.dataset.ready='true';setTimeout(()=>$('loading').hidden=true,450);requestAnimationFrame(frame);
let seenTour=false;try{seenTour=localStorage.getItem('skybound-tour-seen')==='1'}catch{}
if(!seenTour)setTimeout(()=>tour.start(),500);
if(test)window.__skybound={state:()=>flight,question:()=>flight?.pendingQuiz===null?null:QUESTIONS[flight?.pendingQuiz],profile:()=>JSON.parse(JSON.stringify(profile)),advance(seconds){tick(seconds);updateFlightHUD(true);return flight?{done:flight.done,gate:flight.gate,quiz:flight.pendingQuiz,time:flight.thermal.time,phase:flight.phase,drop:flight.drop,success:flight.success,reason:flight.reason}:null}};
