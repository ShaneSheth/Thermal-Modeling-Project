"""Lightweight browser-based 2D propulsion mission game.

Flight dynamics are an explicitly illustrative arcade approximation.
Propulsion inputs are sampled from propulsion.solve_point on the Python side.
No manufacturer claims, CFD, or certification implied.
"""
from __future__ import annotations
from functools import lru_cache
import json
from propulsion import Choice, solve_point


@lru_cache(maxsize=16)
def _lookup(choice: Choice, rho: float):
    soc_axis=[.2,.6,1.]
    throttle_axis=[0.,.25,.5,.75,1.]
    speed_axis=[0.,10.,20.,30.,40.]
    samples=[]
    for soc in soc_axis:
        by_throttle=[]
        for throttle in throttle_axis:
            by_speed=[]
            for speed in speed_axis:
                p=solve_point(choice,throttle,speed,soc,rho)
                by_speed.append([p.thrust_n,p.electrical_w,p.current_a,
                                 p.motor_heat_w,p.esc_heat_w,p.battery_heat_w,
                                 p.rpm,p.terminal_v])
            by_throttle.append(by_speed)
        samples.append(by_throttle)
    return dict(soc_axis=soc_axis,throttle_axis=throttle_axis,
                speed_axis=speed_axis,grid=samples)


def game_html(choice: Choice, run, capacity_retention: float = 1.) -> str:
    from propulsion import BATTERIES
    if not .5 <= capacity_retention <= 1.:\n        raise ValueError("Capacity retention must be 50–100%.")\n    battery=BATTERIES[choice.battery]
    data=_lookup(choice,float(run.p["air"]["rho"])).copy()
    data.update({
        "batteryAh":battery.capacity_ah*capacity_retention,"ambient":float(run.ambient),
        "rho":float(run.p["air"]["rho"]),
        "air":{k:float(run.p["air"][k]) for k in ("mu","Pr","k")},
        "components":{
            key:{k:float(run.p[key][k]) for k in ("mass","cp","area","length") if k in run.p[key]}
            for key in ("motor","esc","battery")
        },
        "batteryH":float(run.p["battery"]["h"]),
        "limits":{k:float(run.p["limits"][k]) for k in ("motor","esc","battery")},
        "hardware":dict(motor=choice.motor,battery=choice.battery,propeller=choice.propeller),
    })
    payload=json.dumps(data,separators=(",",":")).replace("<","\\u003c")
    page=r"""<!doctype html><html lang="en"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<style>
*{box-sizing:border-box}body{margin:0;color:#d8eaf1;background:#0e1b2b;font:14px system-ui,-apple-system,sans-serif}
.shell{border:1px solid #2c5062;border-radius:18px;overflow:hidden}
.top{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:16px 20px;background:#13283b}
.kicker{font:700 10px monospace;letter-spacing:2px;color:#65dce7}
h2{font-size:19px;margin:3px 0 0}.tip{color:#acc3d2;line-height:1.55;margin:0}
.status{display:flex;gap:8px;flex-wrap:wrap;font-size:12px}
.status span{padding:7px 9px;background:#1b3748;border:1px solid #30536a;border-radius:7px}
#world{display:block;width:100%;height:auto;background:#102438;max-height:420px}
.hud{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;background:#112337;padding:10px}
.instrument{background:#1b3348;border-radius:8px;padding:10px 8px}
.instrument small{display:block;color:#93b6c9;font:600 10px monospace;letter-spacing:.06em}
.instrument b{display:block;font-size:17px;padding-top:4px;font-variant-numeric:tabular-nums}
.controls{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:14px;background:#0d1d2d}
button{background:#23475c;color:#def7fb;border:1px solid #3b7a8b;border-radius:8px;padding:12px 17px;font-weight:700;cursor:pointer}
button.primary{background:#5edce7;color:#081d26;border:0}button:hover{filter:brightness(1.15)}
button:focus-visible,input:focus-visible{outline:2px solid #a0f0fa;outline-offset:3px}
input[type=range]{accent-color:#58dce7;min-width:130px;flex:1}
#brief{padding:11px 16px;border-top:1px solid #2c4b60;color:#c7dde8;line-height:1.5}
#result{padding:13px 17px;display:none;border-top:1px solid #38607a;background:#183146}
#result strong{color:#92ecf4} .warn{color:#ffc18e}
@media(max-width:650px){.hud{grid-template-columns:repeat(3,1fr)}.top{align-items:flex-start;flex-direction:column}.controls{gap:8px}button{padding:10px}}
</style></head><body><div class="shell">
<div class="top"><div><div class="kicker">SIMPLIFIED FLIGHT GAME · INTERACTIVE</div><h2>Navigate, manage energy, and land</h2></div>
<div class="status"><span id="target">0/4 checkpoints</span><span id="clock">0:00 flight time</span></div></div>
<canvas id="world" width="920" height="390" aria-label="Top-down aircraft flight game with visible checkpoint rings"></canvas>
<div class="hud">
<div class="instrument"><small>AIRSPEED</small><b id="speed">—</b></div>
<div class="instrument"><small>THRUST</small><b id="thrust">—</b></div>
<div class="instrument"><small>BATTERY SOC</small><b id="soc">—</b></div>
<div class="instrument"><small>MOTOR TEMP.</small><b id="temp">—</b></div>
<div class="instrument"><small>ESC TEMP.</small><b id="escTemp">—</b></div>
<div class="instrument"><small>BATTERY TEMP.</small><b id="battTemp">—</b></div>
<div class="instrument"><small>ENERGY USED</small><b id="energy">—</b></div>
</div>
<div class="controls">
<button class="primary" id="start">▶ Start mission</button>
<button id="reset">↺ Reset</button>
<button id="left" aria-label="Hold to steer left">◀ Steer</button>
<button id="right" aria-label="Hold to steer right">Steer ▶</button>
<label for="throttle">Throttle <strong id="throttlePct">65%</strong></label>
<input id="throttle" type="range" min="0" max="100" value="65" step="5"/>
</div>
<div id="brief">Goal: fly through four glowing rings, then reach the landing ring. Keep at least 20% battery charge and monitor component temperatures. Use A/D or ←/→ to steer, or hold the on-screen buttons. This uses simplified 2D flight dynamics; it is not a certified flight simulator.</div>
<div id="result" role="status"></div></div>
<script>
"use strict";
const M=__PAYLOAD__;
const canvas=document.getElementById("world"),ctx=canvas.getContext("2d");
const $=id=>document.getElementById(id);
const gates=[[135,0],[290,-55],[445,65],[615,0],[760,0]];
let state,keys={left:false,right:false};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function reset(){
  state={x:0,y:0,heading:0,v:15,soc:1,dist:0,temps:{motor:M.ambient,esc:M.ambient,battery:M.ambient},
         peaks:{motor:M.ambient,esc:M.ambient,battery:M.ambient},t:0,wh:0,gate:0,play:false,finished:false};
  $("throttle").value="65";$("start").textContent="▶ Start mission";
  $("result").style.display="none";$("brief").textContent="Steer through the rings using A/D or the arrow controls. Adjust throttle to balance thrust and battery use. Press Start to fly.";
  render();
}
function coordinate(arr,x){
  if(x<=arr[0])return [0,0,0];
  for(let i=0;i<arr.length-1;i++)if(x<=arr[i+1])return [i,i+1,(x-arr[i])/(arr[i+1]-arr[i])];
  return [arr.length-1,arr.length-1,0];
}
function operating(throttle,speed,soc){
  const sa=coordinate(M.soc_axis,soc),ta=coordinate(M.throttle_axis,throttle),va=coordinate(M.speed_axis,speed);
  const out=Array(8).fill(0);
  for(const [si,sw] of [[sa[0],1-sa[2]],[sa[1],sa[2]]])
    for(const [ti,tw] of [[ta[0],1-ta[2]],[ta[1],ta[2]]])
      for(const [vi,vw] of [[va[0],1-va[2]],[va[1],va[2]]]){
        const p=M.grid[si][ti][vi],w=sw*tw*vw;
        for(let i=0;i<8;i++)out[i]+=w*p[i];
      }
  return out;
}
function end(message){
  state.play=false;state.finished=true;
  $("start").textContent="▶ Start again";
  const reserve=state.soc>=.2;
  const inRange=Object.keys(state.temps).every(k=>state.peaks[k]<=M.limits[k]);
  $("result").style.display="block";
  const perKm=state.wh/Math.max(.001,state.dist/1000);
  $("result").innerHTML="<strong>"+message+"</strong><div>Checkpoints: "+state.gate+"/5 · Energy: "+state.wh.toFixed(1)+" Wh · Charge left: "+(100*state.soc).toFixed(1)+"% · Example thermal thresholds: "+(inRange?"within range":"exceeded")+"</div><div>Energy efficiency: "+perKm.toFixed(1)+" Wh/km · "+(reserve?"Battery reserve objective met.":"Battery reserve below 20%.")+" Peak temperatures: motor "+state.peaks.motor.toFixed(1)+"°C, ESC "+state.peaks.esc.toFixed(1)+"°C, battery "+state.peaks.battery.toFixed(1)+"°C.</div><div>Temperature limits are classroom examples, not hardware ratings. Compare energy per distance across attempts.</div>";
}
function step(dt){
  if(!state.play||state.finished)return;
  const s=state;
  const th=Number($("throttle").value)/100;
  const p=operating(th,s.v,s.soc);
  let turn=(keys.left?-1:0)+(keys.right?1:0);
  s.heading+=turn*dt*.65;
  const drag=.5*M.rho*s.v*s.v*.55*.08;
  const acceleration=(p[0]-drag)/10.5;
  s.v=clamp(s.v+acceleration*dt,0,40);
  s.x+=Math.cos(s.heading)*s.v*dt;
  s.y+=Math.sin(s.heading)*s.v*dt;
  s.dist+=s.v*dt;
  s.t+=dt;
  s.soc=clamp(s.soc-p[2]*dt/(3600*M.batteryAh),0,1);
  s.wh+=p[1]*dt/3600;
  for(const [i,name] of ["motor","esc","battery"].entries()){
    const component=M.components[name];
    let h=M.batteryH;
    if(name!=="battery"){
      const re=M.rho*Math.max(0,s.v)*component.length/M.air.mu;
      h=.664*Math.sqrt(re)*Math.pow(M.air.Pr,1/3)*M.air.k/component.length;
    }
    const t=s.temps[name],q=p[3+i];
    s.temps[name]=t+dt*(q-h*component.area*(t-M.ambient))/(component.mass*component.cp);
    s.peaks[name]=Math.max(s.peaks[name],s.temps[name]);
  }
  if(s.gate<gates.length){
    const g=gates[s.gate];
    if(Math.hypot(s.x-g[0],s.y-g[1])<26){
      s.gate++;
      $("brief").textContent=s.gate===gates.length?"Landing complete! Review your mission debrief.":"Checkpoint "+s.gate+" cleared! Steer toward the next glowing ring.";
      if(s.gate===gates.length){end("Mission complete — all checkpoints reached.");return;}
    }
  }
  if(s.soc<=.02){end("Mission ended — battery charge depleted.");return;}
  if(s.t>=150){end("Mission time expired — plan a more efficient route.");return;}
}
function drawPlane(){
  ctx.save();ctx.translate(460,195);ctx.rotate(state.heading);
  ctx.shadowColor="#60dbe8";ctx.shadowBlur=12;ctx.fillStyle="#76e8ef";ctx.strokeStyle="#ddfbff";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(19,0);ctx.lineTo(-5,-5);ctx.lineTo(-12,-35);ctx.lineTo(-19,-36);ctx.lineTo(-16,-5);
  ctx.lineTo(-32,-11);ctx.lineTo(-32,-16);ctx.lineTo(-37,-16);ctx.lineTo(-37,16);ctx.lineTo(-32,16);
  ctx.lineTo(-32,11);ctx.lineTo(-16,5);ctx.lineTo(-19,36);ctx.lineTo(-12,35);ctx.lineTo(-5,5);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.restore();
}
function render(){
  const s=state;const w=canvas.width,h=canvas.height;
  ctx.fillStyle="#0e2337";ctx.fillRect(0,0,w,h);
  const scale=1.3;
  const to=(x,y)=>[460+(x-s.x)*scale,195+(y-s.y)*scale];
  ctx.strokeStyle="#23455b";ctx.lineWidth=1;
  for(let x=-100;x<1000;x+=35){
    const sx=to(x,0)[0];ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx,h);ctx.stroke();
  }
  for(let y=-500;y<500;y+=35){
    const sy=to(0,y)[1];ctx.beginPath();ctx.moveTo(0,sy);ctx.lineTo(w,sy);ctx.stroke();
  }
  ctx.strokeStyle="#357d93";ctx.lineWidth=2;ctx.setLineDash([7,7]);ctx.beginPath();
  [[0,0],...gates].forEach(([x,y],i)=>{const [cx,cy]=to(x,y);i?ctx.lineTo(cx,cy):ctx.moveTo(cx,cy)});
  ctx.stroke();ctx.setLineDash([]);
  gates.forEach(([x,y],i)=>{
    const [cx,cy]=to(x,y);if(cx<-40||cx>w+40||cy<-40||cy>h+40)return;
    ctx.beginPath();ctx.arc(cx,cy,26*scale,0,Math.PI*2);
    ctx.strokeStyle=i<s.gate?"#66c6a6":i===s.gate?"#f9c572":"#36748c";
    ctx.lineWidth=i===s.gate?5:2;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=i===s.gate?16:0;ctx.stroke();ctx.shadowBlur=0;
    ctx.font="bold 16px system-ui";ctx.fillStyle="#e1f4f8";ctx.textAlign="center";ctx.fillText(i===4?"LAND":String(i+1),cx,cy-46);
  });
  drawPlane();
  if(s.gate<gates.length){
    const g=gates[s.gate],a=Math.atan2(g[1]-s.y,g[0]-s.x);
    ctx.save();ctx.translate(460,195);ctx.rotate(a);ctx.fillStyle="#f6c16b";
    ctx.beginPath();ctx.moveTo(90,0);ctx.lineTo(72,-9);ctx.lineTo(72,9);ctx.closePath();ctx.fill();ctx.restore();
  }
  $("target").textContent=Math.min(4,s.gate)+"/4 checkpoints"+(s.gate===4?" · LAND":"");
  $("clock").textContent=Math.floor(s.t/60)+":"+String(Math.floor(s.t%60)).padStart(2,"0")+" flight time";
  const p=operating(Number($("throttle").value)/100,s.v,s.soc);
  $("speed").textContent=s.v.toFixed(1)+" m/s";$("thrust").textContent=p[0].toFixed(1)+" N";
  $("soc").textContent=(s.soc*100).toFixed(0)+"%";
  $("temp").textContent=s.temps.motor.toFixed(1)+" °C";
  $("temp").style.color=s.temps.motor>M.limits.motor?"#ff9b90":"#d8eaf1";
  $("escTemp").textContent=s.temps.esc.toFixed(1)+" °C";
  $("battTemp").textContent=s.temps.battery.toFixed(1)+" °C";
  $("escTemp").style.color=s.temps.esc>M.limits.esc?"#ff9b90":"#d8eaf1";
  $("battTemp").style.color=s.temps.battery>M.limits.battery?"#ff9b90":"#d8eaf1";
  $("energy").textContent=s.wh.toFixed(1)+" Wh";
  $("throttlePct").textContent=$("throttle").value+"%";
}
let last=performance.now();
function frame(now){
  let dt=clamp((now-last)/1000,0,.05);last=now;
  // Accelerated educational mission time, with stable small integration steps.
  if(state.play){let remaining=dt*2.5;while(remaining>0){const h=Math.min(remaining,.025);step(h);remaining-=h;}}
  render();requestAnimationFrame(frame);
}
for(const [id,key] of [["left","left"],["right","right"]]){
  const el=$(id);el.addEventListener("pointerdown",e=>{el.setPointerCapture(e.pointerId);keys[key]=true;});
  for(const ev of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(ev,()=>{keys[key]=false;});
}
document.addEventListener("keydown",e=>{
 if(["ArrowLeft","ArrowRight","KeyA","KeyD"].includes(e.code)){keys.left ||= e.code==="ArrowLeft"||e.code==="KeyA";keys.right ||= e.code==="ArrowRight"||e.code==="KeyD";e.preventDefault();}
 if(e.code==="ArrowUp"||e.code==="ArrowDown"){$("throttle").value=clamp(Number($("throttle").value)+(e.code==="ArrowUp"?5:-5),0,100);e.preventDefault();}
});
document.addEventListener("keyup",e=>{
 if(["ArrowLeft","KeyA"].includes(e.code))keys.left=false;
 if(["ArrowRight","KeyD"].includes(e.code))keys.right=false;
});
$("start").addEventListener("click",()=>{if(state.finished)reset();state.play=!state.play;$("start").textContent=state.play?"Ⅱ Pause":"▶ Resume";last=performance.now();});
$("reset").addEventListener("click",reset);
$("throttle").addEventListener("input",render);
reset();requestAnimationFrame(frame);
</script></body></html>"""
    return page.replace("__PAYLOAD__",payload)
