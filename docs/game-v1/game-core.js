// Game mechanics. The electrical and thermal operating point remains the
// original course project's coupled model; motion and rewards are arcade rules.
import {MOTORS,BATTERIES,PROPS,ESCS,DEFAULT,point,newState,advance,thermalRates,mission} from './system.js';
import {LANDMARKS,groundHeight,clamp,EXTENT} from './terrain.js';
import {EXTRA_QUESTIONS,QUESTION_POOLS,HEAT_POOL,chooseQuestion} from './learning.js';
export {MOTORS,BATTERIES,PROPS,ESCS,DEFAULT,point,newState,advance,thermalRates,mission};
export const BUILD_DEFAULT={...DEFAULT,cooling:1.5,health:1,skin:0};
const target=(x,z,y,label,kind='gate',r=43)=>({x,z,y:Math.max(y,groundHeight(x,z)+25),label,kind,r});
const drop=(x,z,label)=>({x,z,y:Math.max(0,groundHeight(x,z))+47,label,kind:'drop',r:63});
export const JOBS=[
 {id:'harbor',icon:'▣',name:'Harbor Express',subtitle:'Sunport · Cargo delivery',district:'SUNPORT',desc:'Take a medical supply crate from Solara Airfield to the waterfront. Follow the coastal approach and release the crate inside the marked delivery zone.',challenge:'Energy and resistive heat',difficulty:'Easy',reward:280,xp:170,limit:180,ambient:26,
 targets:[target(-130,-220,83,'Coastal approach'),target(350,150,145,'Palm City crossing'),target(800,475,112,'Harbor approach'),drop(925,570,'Sunport delivery zone')]},
 {id:'race',icon:'⚑',name:'Canyon Dash',subtitle:'Redstone Flats · Air race',district:'REDSTONE FLATS',desc:'Race through six illuminated gates above the desert and foothills. Fast flying gets you there sooner, but excessive power heats the motor and drains charge.',challenge:'Power versus heat',difficulty:'Medium',reward:400,xp:230,limit:150,ambient:30,
 targets:[target(-230,-520,62,'Gate 1', 'gate',38),target(120,-520,74,'Gate 2','gate',38),target(430,-480,75,'Gate 3','gate',38),target(685,-245,95,'Gate 4','gate',38),target(615,35,132,'Gate 5','gate',40),target(365,-90,88,'Finish gate','gate',42)]},
 {id:'mountain',icon:'▲',name:'Pine Ridge Rescue',subtitle:'Highlands · Supply run',district:'PINE RIDGE',desc:'Carry supplies up to the isolated mountain depot. Gain altitude before the ridge and manage power throughout the climb.',challenge:'Climb power and cooling',difficulty:'Medium',reward:420,xp:240,limit:185,ambient:19,
 targets:[target(-520,-210,96,'Foothill approach'),target(-620,220,172,'Ridge climb'),drop(-730,660,'Pine Ridge depot')]},
 {id:'desert',icon:'☀',name:'Heatwave Delivery',subtitle:'Redstone · Hot-weather trial',district:'REDSTONE STATION',desc:'Deliver a critical spare part to the desert station in 42°C air. Select effective cooling and be careful with throttle.',challenge:'Ambient temperature',difficulty:'Hard',reward:520,xp:290,limit:155,ambient:42,
 targets:[target(50,-735,63,'Desert approach'),drop(690,-680,'Redstone delivery zone')]},
 {id:'endurance',icon:'◈',name:'Island Hopper',subtitle:'Beacon Isle · Endurance',district:'BEACON ISLE',desc:'Survey the offshore beacon, cross the bay and return to the airfield with at least 20% battery. A high-capacity pack and efficient power setting help.',challenge:'Capacity and endurance',difficulty:'Hard',reward:650,xp:360,limit:295,ambient:24,reserve:.2,
 targets:[target(470,-750,65,'South coast'),target(1260,-930,72,'Beacon Isle'),target(970,470,115,'Sunport survey'),target(290,70,146,'City crossing'),target(-480,-790,63,'Airfield return')]},
 {id:'free',icon:'✦',name:'Free Flight',subtitle:'Solara · Explore at your pace',district:'OPEN AIRSPACE',desc:'Explore the entire island without a time limit. Practice steering, change your power setting and discover how your aircraft behaves. End the flight from the pause menu or land at Solara Airfield.',challenge:'Experimentation',difficulty:'Relaxed',reward:0,xp:0,limit:0,ambient:25,targets:[]}
];
export const QUESTIONS=[
 {title:'CURRENT CHECK',prompt:'The battery current doubles while its internal resistance stays constant. What happens to its resistive heat generation?',choices:['It doubles','It becomes four times as large','It stays the same','It is cut in half'],correct:1,why:'Battery resistive heating is I²R. Doubling current multiplies this heat rate by four, assuming resistance is fixed.'},
 {title:'RACE ENGINEER',prompt:'You want to finish a race sooner. Why might holding maximum throttle be a poor strategy?',choices:['Higher power always improves efficiency','More throttle eliminates motor heat','More current can increase losses and drain charge quickly','The propeller stops producing thrust'],correct:2,why:'Higher throttle usually raises current and power demand. Resistive losses grow with current, and a hot motor may need power derating.'},
 {title:'RIDGE FIELD NOTE',prompt:'For the exposed motor in this model, what generally happens to its convective cooling coefficient when airspeed increases?',choices:['It increases','It decreases to zero','It does not change','It becomes the motor efficiency'],correct:0,why:'The flat-plate forced-convection approximation gives h proportional to the square root of airspeed. Greater h removes more heat for a given temperature difference.'},
 {title:'DESERT FIELD NOTE',prompt:'Why is keeping the motor cool harder in the desert, even with the same current and airflow?',choices:['The battery voltage must double','The motor becomes lighter','The propeller diameter changes','Hotter ambient air reduces the temperature difference driving heat rejection'],correct:3,why:'Convective heat rejection is hA(T − T∞). A higher ambient temperature reduces this temperature difference at a given motor temperature.'},
 {title:'RANGE CHECK',prompt:'Which change increases the modeled available battery charge without directly increasing the battery cell count?',choices:['A higher Ah rating','A lower ESC efficiency','A larger propeller diameter','A higher ambient temperature'],correct:0,why:'An ampere-hour rating is charge capacity. At the same current, a larger capacity drains more slowly. This game keeps battery thermal mass fixed across the illustrative choices.'},
 {title:'THERMAL ALERT',prompt:'The motor is approaching its classroom temperature target. Which response directly reduces its heat generation?',choices:['Increase current','Decrease throttle and motor current','Cover the cooling inlet','Increase the ambient temperature'],correct:1,why:'Reducing motor current reduces electrical losses. Increasing exposed-component cooling also helps reject heat, but does not directly reduce resistive heat generation.'}
];
QUESTIONS.push(...EXTRA_QUESTIONS);
export {QUESTION_POOLS};
// Heading increases toward world +X, which is screen-left when facing +Z.
export const manualTurn=(left,right)=>Number(left)-Number(right);
export const getJob=id=>JOBS.find(j=>j.id===id)||JOBS[0];
const normAngle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const dist=(s,t)=>Math.hypot(s.x-t.x,s.z-t.z);
const altitude=s=>s.y-Math.max(0,groundHeight(s.x,s.z));
export function suggestPower(c,speed=23){
 const drag=.5*1.18*speed*speed*.55*.085;let lo=.12,hi=.85;
 for(let i=0;i<16;i++){const mid=(lo+hi)/2;if(point(c,mid,speed,1).thrust<drag)lo=mid;else hi=mid}
 return clamp((lo+hi)/2+.015,.27,.70);
}
export function sanitizeBuild(v={}){
 const c={...BUILD_DEFAULT};
 for(const [k,opts] of Object.entries({motor:MOTORS,battery:BATTERIES,prop:PROPS,esc:ESCS}))if(Number.isInteger(v[k])&&opts[v[k]])c[k]=v[k];
 if(Number.isFinite(v.cooling))c.cooling=clamp(v.cooling,.6,3);
 if(Number.isInteger(v.skin))c.skin=clamp(v.skin,0,5);
 return c;
}
export function startGame(build,id,recentQuestions=[]){
 const job=getJob(id),config={...sanitizeBuild(build),ambient:job.ambient};
 const x=LANDMARKS.home.x,z=LANDMARKS.home.z+120,y=groundHeight(x,z)+51,t=job.targets[0],heading=t?Math.atan2(t.x-x,t.z-z):.20;
 const throttle=suggestPower(config,23);
 return {job,config,x,z,y,heading,pitch:0,bank:0,speed:23,throttle,power:throttle,assist:true,vent:false,thermal:newState(config),point:point(config,throttle,23),rates:{motor:0,esc:0,battery:0},gate:0,done:false,success:false,reason:'',pendingQuiz:null,questions:[],recentQuestions:[...recentQuestions],lastQuizTime:-100,heatQuiz:false,regularQuizzes:0,correct:0,wrong:0,peakCurrent:0,peakMotorCurrent:0,dist:0,overload:false,samples:[{time:0,motor:job.ambient,esc:job.ambient,battery:job.ambient}],lastEvent:'Airborne departure',eventId:1};
}
export function targetOf(s){return s.job.targets[s.gate]||null}
function event(s,text){s.lastEvent=text;s.eventId++}
export function endFlight(s,success,reason){if(s.done)return;s.done=true;s.success=success;s.reason=reason;s.pendingQuiz=null;s.samples.push({time:s.thermal.time,motor:s.thermal.motor,esc:s.thermal.esc,battery:s.thermal.battery});event(s,success?'JOB COMPLETE':reason)}
function completeTarget(s){
 const t=targetOf(s);if(!t)return false;
 s.gate++;event(s,t.kind==='drop'?'CARGO DELIVERED!':'CHECKPOINT CLEARED');
 if(s.gate===s.job.targets.length){
  if(s.job.reserve&&s.thermal.soc<s.job.reserve)endFlight(s,false,'Survey complete, but the required 20% battery reserve was missed.');
  else endFlight(s,true,s.job.id==='endurance'?'Survey complete and reserve preserved.':'All mission objectives complete.');
 }
 return true;
}
export function canDrop(s){const t=targetOf(s);return !s.done&&t?.kind==='drop'&&dist(s,t)<=t.r&&altitude(s)>=17&&altitude(s)<=92&&s.speed>=12&&s.speed<=38}
export function dropCargo(s){if(canDrop(s))return completeTarget(s);return false}
export function answerQuiz(s,index){
 if(s.pendingQuiz===null||!Number.isInteger(index)||index<0||index>3)return null;
 const q=QUESTIONS[s.pendingQuiz],correct=index===q.correct;s.questions.push({id:s.pendingQuiz,answer:index,correct});if(correct)s.correct++;else s.wrong++;
 s.pendingQuiz=null;s.lastQuizTime=s.thermal.time;return {correct,question:q}
}
function safetyHeight(s,heading,obstacles){
 let h=Math.max(0,groundHeight(s.x,s.z))+22;
 for(const ahead of [30,65,110,160,220]){
  let x=s.x+Math.sin(heading)*ahead,z=s.z+Math.cos(heading)*ahead;
  h=Math.max(h,Math.max(0,groundHeight(x,z))+27);
  for(const b of obstacles)if(Math.abs(x-b.x)<b.w/2+17&&Math.abs(z-b.z)<b.d/2+17)h=Math.max(h,b.top+20);
 }
 return h;
}
function onRunway(s){const h=LANDMARKS.home;return Math.abs(s.x-h.x)<17&&Math.abs(s.z-h.z)<179&&s.speed<=16&&Math.abs(Math.cos(s.heading))>.87}
function goalReached(s){const t=targetOf(s);if(!t)return;
 if(t.kind==='drop'){if(s.assist)dropCargo(s)}
 else if(Math.hypot(s.x-t.x,s.z-t.z,s.y-t.y)<=t.r)completeTarget(s);
}
export function stepGame(s,input,dt,obstacles=[]){
 if(s.done||s.pendingQuiz!==null)return;
 const c=s.config;
 if(input.powerUp)s.throttle=clamp(s.throttle+dt*.21,.08,.90);
 if(input.powerDown)s.throttle=clamp(s.throttle-dt*.21,.08,.90);
 let turn=clamp(input.turn||0,-1,1),climb=clamp(input.climb||0,-1,1);
 if(turn||climb)s.assist=false;
 const t=targetOf(s);
 if(s.assist){
  let desired=s.heading,ty=Math.max(72,s.y);
  if(t){desired=Math.atan2(t.x-s.x,t.z-s.z);ty=t.y}
  else if(Math.abs(s.x)>1250||Math.abs(s.z)>1250)desired=Math.atan2(-s.x,-s.z);
  const error=normAngle(desired-s.heading);turn=clamp(error*3.1,-1,1);
  ty=Math.max(ty,safetyHeight(s,desired,obstacles));
  // Approach drop zones at their marked height instead of a high cruising altitude.
  if(t?.kind==='drop'&&dist(s,t)<125)ty=Math.max(t.y,Math.max(0,groundHeight(s.x,s.z))+28);
  climb=clamp((ty-s.y)*.023,-.92,.92);
  if(s.speed<16&&climb>0)climb*=clamp((s.speed-11)/5,.1,1);
 }
 s.bank+=(turn*.63-s.bank)*Math.min(1,dt*3.6);
 s.pitch+=(climb*.25-s.pitch)*Math.min(1,dt*3.0);
 s.heading=normAngle(s.heading+turn*dt*clamp(.54*24/Math.max(15,s.speed),.28,.75));
 const hottest=Math.max(s.thermal.motor,s.thermal.esc,s.thermal.battery);
 // Deliberate game protection rule, not a real manufacturer limit.
 const cap=hottest>94?clamp(.58-(hottest-94)*.012,.30,.58):.90;
 s.power=Math.min(s.throttle,cap);
 const p=point(c,s.power,s.speed,s.thermal.soc);s.point=p;
 const drag=.5*1.18*s.speed*s.speed*.55*.085*(1+.16*Math.abs(s.bank));
 s.speed=clamp(s.speed+dt*(p.thrust-drag-10.5*9.81*Math.sin(s.pitch))/10.5,0,42);
 const sink=s.speed<12?(12-s.speed)*.52:0;
 s.y=Math.min(320,s.y+dt*(s.speed*Math.sin(s.pitch)-sink));
 const d=s.speed*dt;s.x+=Math.sin(s.heading)*d;s.z+=Math.cos(s.heading)*d;s.dist+=d;
 const cc=s.vent?{...c,cooling:c.cooling*1.35}:c;
 s.rates=thermalRates(cc,s.thermal,p,s.speed);
 advance(cc,s.thermal,p,s.speed,dt);
 s.peakCurrent=Math.max(s.peakCurrent,p.current);s.peakMotorCurrent=Math.max(s.peakMotorCurrent,p.motorCurrent);
 if(p.motorCurrent>MOTORS[c.motor].max||p.current>BATTERIES[c.battery].max||p.current>ESCS[c.esc].max)s.overload=true;
 if(s.thermal.time-s.samples.at(-1).time>=1)s.samples.push({time:s.thermal.time,motor:s.thermal.motor,esc:s.thermal.esc,battery:s.thermal.battery});
 const floor=Math.max(0,groundHeight(s.x,s.z));
 if(s.y<floor+1.4){
  s.y=floor+1.4;
  if(onRunway(s)&&s.job.id==='free')endFlight(s,true,'Safely landed at Solara Airfield.');
  else endFlight(s,false,floor<.3?'Water touchdown. Return to the hangar.':'Ground contact outside the landing conditions.');
 }
 if(!s.done)for(const b of obstacles)if(Math.abs(s.x-b.x)<b.w/2+2&&Math.abs(s.z-b.z)<b.d/2+2&&s.y<b.top+2){endFlight(s,false,'Obstacle contact. Climb above buildings or take another route.');break}
 if(!s.done&&Math.max(Math.abs(s.x),Math.abs(s.z))>EXTENT+170)endFlight(s,false,'You left the Solara flight area.');
 if(!s.done&&s.thermal.soc<=0)endFlight(s,false,'Battery depleted before completing the flight.');
 if(!s.done&&Math.max(s.thermal.motor,s.thermal.esc,s.thermal.battery)>120)endFlight(s,false,'Critical thermal shutdown. Improve cooling or use less power.');
 if(!s.done&&s.job.limit&&s.thermal.time>s.job.limit)endFlight(s,false,'Dispatch time limit exceeded.');
 if(!s.done)goalReached(s);
 if(!s.done){
  const pool=QUESTION_POOLS[s.job.id]||QUESTION_POOLS.free;
  const schedule=s.job.id==='free'?[18,65,125]:[13,40,85];
  if(s.regularQuizzes<schedule.length&&s.thermal.time>=schedule[s.regularQuizzes]&&s.thermal.time-s.lastQuizTime>=22){
   s.regularQuizzes++;s.pendingQuiz=chooseQuestion(s,pool);if(s.pendingQuiz!==null)event(s,'ENGINEER CHALLENGE');
  }else if(!s.heatQuiz&&s.thermal.time-s.lastQuizTime>22&&Math.max(s.thermal.motor,s.thermal.esc,s.thermal.battery)>=55){
   s.heatQuiz=true;s.pendingQuiz=chooseQuestion(s,HEAT_POOL);if(s.pendingQuiz!==null)event(s,'THERMAL CHALLENGE');
  }
 }
}
export function grade(s){
 const peak=Math.max(...Object.values(s.thermal.peak)),reserve=s.thermal.soc>=.20,thermal=peak<=60;
 const stars=s.success?1+Number(reserve)+Number(thermal):0;
 const coins=s.success?Math.round(s.job.reward*(.65+.15*stars)+s.correct*25):0;
 const xp=Math.round((s.success?s.job.xp:0)+s.correct*100+(s.success?stars*30:0));
 return {stars,coins,xp,reserve,thermal,peak,success:s.success};
}
export function warning(s){
 if(s.power<s.throttle-.005)return {kind:'danger',text:'THERMAL DERATING · REDUCE POWER / OPEN VENT'};
 if(s.thermal.soc<.20)return {kind:'danger',text:'BATTERY RESERVE CRITICAL · RETURN OR FINISH'};
 const k=['motor','esc','battery'].sort((a,b)=>s.thermal[b]-s.thermal[a])[0],temp=s.thermal[k];
 if(temp>=60)return {kind:'danger',text:k.toUpperCase()+' OVERHEATING · LOWER POWER'};
 if(s.point.motorCurrent>MOTORS[s.config.motor].max||s.point.current>Math.min(BATTERIES[s.config.battery].max,ESCS[s.config.esc].max))return {kind:'warn',text:'CURRENT ABOVE EXAMPLE RATING · LOWER POWER'};
 if(temp>=55)return {kind:'warn',text:k.toUpperCase()+' WARM · WATCH TEMPERATURE'};
 if(s.thermal.soc<.35)return {kind:'warn',text:'LOW BATTERY · CONSERVE POWER'};
 if(altitude(s)<15&&s.speed>15)return {kind:'warn',text:'LOW ALTITUDE · CLIMB TO CLEAR TERRAIN'};
 if(s.speed<13)return {kind:'warn',text:'LOW AIRSPEED · ADD POWER OR LOWER NOSE'};
 if(Math.max(Math.abs(s.x),Math.abs(s.z))>EXTENT-100)return {kind:'warn',text:'AIRSPACE EDGE · TURN TOWARD SOLARA'};
 return {kind:'',text:''};
}
export function buildRatings(build,ambient=25){
 const c={...sanitizeBuild(build),ambient},power=suggestPower(c,23),p=point(c,power,23),staticP=point(c,.65,0),run=mission(c,power),s=run.state;
 const cap=BATTERIES[c.battery].ah*BATTERIES[c.battery].cells*3.75,cruise=point(c,.65,24);
 const ratings={Thrust:clamp(staticP.thrust/80*100,0,100),Speed:clamp(cruise.thrust/38*100,0,100),Endurance:clamp((cap/Math.max(60,p.input)*60)/30*100,0,100),Cooling:clamp(100-(Math.max(s.peak.motor,s.peak.esc,s.peak.battery)-ambient)*.85,0,100),Efficiency:clamp(p.motorEfficiency*ESCS[c.esc].eta*100,0,100)};
 return {c,power,p,staticP,run,ratings:Object.fromEntries(Object.entries(ratings).map(([k,v])=>[k,Math.round(v)]))};
}
