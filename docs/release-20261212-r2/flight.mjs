import {point,newState,advance,PROPS,thermalRates} from "./system.mjs";
import {GATES,runway,renderFlight} from "./airframe3d.mjs";
import {courseProgress} from "./course.mjs";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function startFlight(c){return {x:0,y:0,alt:0,speed:0,heading:0,pitch:0,bank:0,rotor:0,gate:0,airborne:false,done:false,success:false,reason:"",dist:0,thermal:newState(c),samples:[{time:0,motor:c.ambient,esc:c.ambient,battery:c.ambient}]};}
export function stepFlight(c,s,input,dt){
 if(s.done)return s;
 const p=point(c,input.throttle,s.speed,s.thermal.soc);
 s.lastPoint=p;s.throttle=input.throttle;s.direct=!!input.direct;
 const turn=input.turn??((input.right?1:0)-(input.left?1:0)),climb=input.climb??((input.up?1:0)-(input.down?1:0));
 const targetPitch=climb*.15;
 s.pitch+=(targetPitch-s.pitch)*Math.min(1,dt*3);
 s.commandTarget=input.target??null;
 const oldAltitude=s.alt;
 s.bank+=(turn*.40-s.bank)*Math.min(1,dt*3);
 s.heading+=turn*dt*(s.airborne?.24:.16);
 const drag=.5*1.18*s.speed*s.speed*.55*(input.approach?.265:.085)+(s.airborne?0:2.4);
 s.speed=clamp(s.speed+dt*(p.thrust-drag-10.5*9.81*Math.sin(s.pitch))/10.5,0,38);
 if(!s.airborne&&s.speed>=13&&climb>0)s.airborne=true;
 if(s.airborne){
  if(s.alt>=18)s.cruiseReady=true;
  const sink=s.speed<12?(12-s.speed)*.4:0;
  s.alt+=dt*(s.speed*Math.sin(s.pitch)-sink);
  if(s.alt>90)s.alt=90;
 }
 s.verticalSpeed=(s.alt-oldAltitude)/Math.max(dt,1e-9);
 const distance=s.speed*dt;s.dist+=distance;s.x+=distance*Math.cos(s.heading);s.y+=distance*Math.sin(s.heading);
 s.rotor=(s.rotor+dt*p.rpm*2*Math.PI/60)% (2*Math.PI);
 const before={motor:s.thermal.motor,esc:s.thermal.esc,battery:s.thermal.battery};
 advance(c,s.thermal,p,s.speed,dt);
 s.rates=Object.fromEntries(Object.keys(before).map(k=>[k,(s.thermal[k]-before[k])/dt]));
 s.peakCurrent=Math.max(s.peakCurrent||0,p.current);s.peakMotorCurrent=Math.max(s.peakMotorCurrent||0,p.motorCurrent);s.minVoltage=Math.min(s.minVoltage??Infinity,p.voltage);s.lossWh??={motor:0,esc:0,battery:0};s.firstLimit??={};for(const k of ["motor","esc","battery"]){s.lossWh[k]+=p[k+"Heat"]*dt/3600;if(s.thermal[k]>60&&s.firstLimit[k]===undefined)s.firstLimit[k]=s.thermal.time;}
 if(s.airborne&&s.gate<GATES.length){s.cruiseTime=(s.cruiseTime||0)+dt;s.cruiseSpeedSum=(s.cruiseSpeedSum||0)+s.speed*dt;}
 if(s.thermal.time-s.samples.at(-1).time>=1)s.samples.push({time:s.thermal.time,motor:s.thermal.motor,esc:s.thermal.esc,battery:s.thermal.battery});
 if(s.airborne&&s.gate<GATES.length){const g=GATES[s.gate];if(Math.hypot(s.x-g.x,s.y-g.y,s.alt-g.z)<g.r)s.gate++;}
 function end(reason,success=false){s.done=true;s.success=success;s.reason=reason;s.samples.push({time:s.thermal.time,motor:s.thermal.motor,esc:s.thermal.esc,battery:s.thermal.battery});}
 if(s.airborne&&s.alt<=0){
  s.alt=0;
  if(s.gate===GATES.length&&s.x>=runway.start&&s.x<=runway.end&&Math.abs(s.y)<=runway.half&&s.speed<=16&&Math.cos(s.heading)>.85)end("Landing complete",true);
  else end("Touchdown outside the landing conditions. Try again.");
 }else if(!s.airborne&&s.x>190)end("Runway ended before takeoff. Hold climb once you reach 13 m/s.");
 if(!s.done&&s.thermal.soc<=0)end("Battery depleted.");
 if(!s.done&&s.thermal.time>300)end("Flight time limit reached.");
 return s;
}

// Route following and closed-loop speed control. The same plant is used in manual mode.
export function autopilot(c,s,target=24,aggressiveness=1,power=null){
 let speedTarget=s.airborne?target:17,climb=0,turn=0,approach=s.airborne&&s.gate===GATES.length;
 if(!s.airborne){climb=s.speed>=13?.72:0;speedTarget=17;}
 else{
  const g=GATES[s.gate];
  const waypoint=g||{x:Math.max(160,s.x+85),y:0,z:0};
  const course=Math.atan2(waypoint.y-s.y,waypoint.x-s.x);
  const error=Math.atan2(Math.sin(course-s.heading),Math.cos(course-s.heading));
  turn=clamp(error*3.4,-1,1);
  let altTarget=g?g.z:Math.max(0,24*(65-s.x)/365);
  if(!g){speedTarget=s.x< -150?Math.min(target,19):14;altTarget=Math.max(s.x<runway.start?2:0,altTarget);}
  if(g&&[1,3,5].includes(g.stage))speedTarget=Math.min(target,26);
  climb=clamp((altTarget-s.alt)*.16*aggressiveness,-.95,.95);
  if(!g&&s.x>=55&&s.alt<2)climb=-.45;
 }
 const drag=.5*1.18*s.speed*s.speed*.55*(approach?.265:.085)+(s.airborne?0:2.4);
 const wanted=Math.max(0,drag+10.5*9.81*Math.sin(climb*.15)+10.5*clamp((speedTarget-s.speed)*.65,-2,2.8));
 let lo=0,hi=.88;
 for(let i=0;i<13;i++){const mid=(lo+hi)/2;if(point(c,mid,s.speed,s.thermal.soc).thrust<wanted)lo=mid;else hi=mid;}
 const direct=power!==null&&s.airborne&&s.cruiseReady&&!approach;
 return {throttle:direct?clamp(power,.25,.70):(lo+hi)/2,turn,climb,target:direct?null:speedTarget,approach,direct};
}

export function flightHint(s){
 if(s.done)return s.reason;
 if(!s.airborne)return s.speed<13?"Accelerate on the runway. At 13 m/s, hold Climb to lift off.":"Hold Climb now to lift off.";
 if(s.gate<GATES.length){
  const g=GATES[s.gate],dz=g.z-s.alt,dx=g.x-s.x,dy=g.y-s.y,a=Math.atan2(Math.sin(Math.atan2(dy,dx)-s.heading),Math.cos(Math.atan2(dy,dx)-s.heading));
  const direction=Math.abs(a)<.12?"keep straight":a<0?"turn left":"turn right";
  return courseProgress(s)+": "+direction+(dz>5?", climb":dz< -5?", descend":", hold altitude")+".";
 }
 return "All maneuvers complete. Align with the departure runway; reduce throttle and descend below 16 m/s. Land between its ends.";
}
export function mountFlight(canvas,{getConfig,onUpdate,onFinish,cockpit=null}){
 let c=getConfig(),s=startFlight(c),playing=false,last=0,lastUI=0,keys={up:false,down:false,left:false,right:false},throttle=1,mode="auto",target=24,aggressiveness=1,powerMode="direct",cruisePower=.5;
 const active=()=>canvas.offsetWidth>0&&!document.hidden;
 const draw=()=>{if(!active())return;renderFlight(canvas,s,PROPS[c.prop].d);if(cockpit&&cockpit.offsetWidth>0)renderFlight(cockpit,s,PROPS[c.prop].d,{cockpit:true});};
 const show=()=>{draw();onUpdate(s,playing,c);};
 const command=()=>mode==="auto"?autopilot(c,s,target,aggressiveness,powerMode==="direct"?cruisePower:null):{...keys,throttle,approach:s.gate===GATES.length};
 function preview(){const p=point(c,command().throttle,s.speed,s.thermal.soc);return {current:p.current,motorCurrent:p.motorCurrent,rates:thermalRates(c,s.thermal,p,s.speed)};}
 function adjust(fn){const before=preview();fn();const after=preview();return {before,after};}
 function reset(){playing=false;c={...getConfig()};s=startFlight(c);keys={up:false,down:false,left:false,right:false};show();}
 function toggle(){if(s.done)reset();playing=!playing;last=0;show();if(playing)canvas.focus();}
 function frame(now){
  const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
  if(playing&&active()){
   // Modest 1.5x simulation speed, small substeps.
   let remain=dt*1.5;
   while(remain>1e-6&&!s.done){const h=Math.min(.025,remain);stepFlight(c,s,command(),h);remain-=h;}
   draw();
   if(now-lastUI>140||s.done){lastUI=now;onUpdate(s,playing,c);}
   if(s.done){playing=false;onUpdate(s,false,c);onFinish(s,c);}
  }
  requestAnimationFrame(frame);
 }
 const keymap={ArrowUp:"up",KeyW:"up",ArrowDown:"down",KeyS:"down",ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right"};
 window.addEventListener("keydown",e=>{if(!active()||!playing||mode!=="manual"||!keymap[e.code]||e.target.matches?.("input,select,textarea"))return;e.preventDefault();keys[keymap[e.code]]=true;});
 window.addEventListener("keyup",e=>{if(keymap[e.code])keys[keymap[e.code]]=false;});
 window.addEventListener("blur",()=>{for(const k in keys)keys[k]=false;});
 document.querySelectorAll("[data-flight-key]").forEach(b=>{
  const k=b.dataset.flightKey;
  b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[k]=true;});
  for(const evt of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(evt,()=>keys[k]=false);
 });
 new ResizeObserver(()=>{if(active()&&!playing)show();}).observe(canvas);
 requestAnimationFrame(frame);
 return {reset,toggle,show,pause(){playing=false;for(const k in keys)keys[k]=false;show();},setThrottle(n){return adjust(()=>{throttle=clamp(n,0,1);});},setMode(n){mode=n;for(const k in keys)keys[k]=false;},setPowerMode(n){return adjust(()=>{powerMode=n;});},setCruisePower(n){return adjust(()=>{cruisePower=clamp(n,.25,.70);});},setTarget(n){return adjust(()=>{target=n;});},setClimb(n){return adjust(()=>{aggressiveness=n;});},setCooling(n){return adjust(()=>{c.cooling=n;});},getState:()=>s};
}
