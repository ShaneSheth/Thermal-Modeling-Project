import {staticPoint,batteryHeat} from "./physics.mjs";
const $=id=>document.getElementById(id);
const all=(selector)=>[...document.querySelectorAll(selector)];
const routes=["home","thrust","inspect","heat","build","fly"];
const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
function route(){
  const raw=location.hash.slice(1);
  const current=routes.includes(raw)?raw:"home";
  all("[data-screen]").forEach(s=>s.hidden=s.dataset.screen!==current);
  all("[data-route]").forEach(a=>{
    if(a.dataset.route===current)a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  });
  document.title=({home:"Aircraft Propulsion Workshop and Simulator — How aircraft move",thrust:"Thrust — Aircraft Propulsion Workshop and Simulator",inspect:"Inside the aircraft — Aircraft Propulsion Workshop and Simulator",heat:"Heat — Aircraft Propulsion Workshop and Simulator",build:"Design workshop — Aircraft Propulsion Workshop and Simulator",fly:"Flight test — Aircraft Propulsion Workshop and Simulator"})[current];
  if(current==="thrust")renderThrust();
  if(current==="heat")renderHeat();
  window.scrollTo({top:0,behavior:"auto"});
  document.dispatchEvent(new CustomEvent("lab:route",{detail:current}));
}
window.addEventListener("hashchange",route);
document.querySelector(".skip").addEventListener("click",event=>{event.preventDefault();$("main").focus();$("main").scrollIntoView();});
let rotorSpeed=0,rotorAngle=0,lastFrame=null;
const maxThrust=staticPoint(1).thrust;
function renderThrust(){
  const throttle=Number($("throttle").value)/100;
  const p=staticPoint(throttle);
  $("throttle-value").textContent=Math.round(throttle*100)+"%";
  $("thrust-value").textContent=p.thrust.toFixed(1);
  $("rpm-value").textContent=Math.round(p.rpm).toLocaleString("en-US");
  const fraction=maxThrust?Math.min(1,p.thrust/maxThrust):0;
  $("thrust-meter").style.width=(fraction*100)+"%";
  $("force-line").setAttribute("d","M161 105H"+(161-120*fraction-10));
  $("force-arrow").style.opacity=throttle===0?"0":String(.35+.65*fraction);
  $("flow-lines").style.opacity=String(fraction===0?0:.2+.8*Math.sqrt(fraction));
  $("flow-lines").setAttribute("stroke-dasharray",throttle?"12 10":"none");
  rotorSpeed=throttle===0?0:180+1250*Math.sqrt(p.rpm/Math.max(1,staticPoint(1).rpm));
  $("thrust-insight").textContent=throttle===0
    ?"No electrical power reaches the motor. The propeller stops, so it creates no thrust in this still-air test."
    :throttle<.45?"The motor spins the propeller. Increasing throttle lets it turn faster and push more air backward."
    :throttle<.85?"Notice that thrust and RPM do not increase in a straight line with throttle. The propeller also puts a load on the motor."
    :"Near full throttle, the propeller demands more torque. The battery, controller and motor must supply that extra power.";
}
$("throttle").addEventListener("input",renderThrust);
$("thrust-compare").addEventListener("click",()=>{
  const a=staticPoint(.35),b=staticPoint(.7);
  $("throttle").value=70;renderThrust();
  $("thrust-comparison").hidden=false;
  $("thrust-comparison").textContent="35% throttle: "+a.thrust.toFixed(1)+" N. At 70%: "+b.thrust.toFixed(1)+" N, or "+(b.thrust/a.thrust).toFixed(2)+" times as much thrust in this example.";
});
function animate(now){
  const dt=lastFrame===null?0:Math.min(.06,(now-lastFrame)/1000);lastFrame=now;
  if(!motion.matches&&!$("thrust").hidden){
    rotorAngle=(rotorAngle+rotorSpeed*dt)%360;
    $("spinning-prop").setAttribute("transform","rotate("+rotorAngle+")");
    $("flow-lines").setAttribute("stroke-dashoffset",String(-rotorAngle/6));
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

const parts={
  battery:{role:"STORE ENERGY",title:"The battery",description:"Like a fuel tank for electricity, the battery stores the energy needed to run the aircraft.",why:"A battery with more usable energy may let the plane fly longer, but it may also weigh more. The load determines how quickly its energy is used."},
  wires:{role:"MOVE ELECTRICITY",title:"The wires",description:"Wires connect the battery, speed controller and motor. They provide a path for current to flow.",why:"Wires have resistance. When a large current flows, some energy is lost as heat. This is why engineers choose wires that can carry the expected current."},
  esc:{role:"CONTROL POWER",title:"The speed controller",description:"The electronic speed controller (ESC) regulates power going into the motor when you move the throttle.",why:"The controller is not perfectly efficient. Some electrical energy becomes heat, so cooling and current ratings matter."},
  motor:{role:"TURN ELECTRICITY INTO ROTATION",title:"The motor",description:"A motor converts electrical energy into rotation. Its shaft turns the propeller.",why:"A propeller resists being spun, just as your bicycle pedals are harder to turn uphill. More load generally requires more motor torque and current."},
  propeller:{role:"CREATE THRUST",title:"The propeller",description:"A propeller is a set of rotating blades that pushes air backward and creates a forward force on the aircraft.",why:"The blade size, pitch, rotational speed and incoming airflow determine how much thrust and torque the propeller produces. A bigger propeller is not automatically a better choice."}
};
const order=Object.keys(parts);
const visited=new Set();
let selected="battery";
export function selectPart(name){
  if(!parts[name])return;
  selected=name;visited.add(name);
  const p=parts[name];
  $("part-role").textContent=p.role;
  $("part-title").textContent=p.title;
  $("part-description").textContent=p.description;
  $("part-why").textContent=p.why;
  all("[data-select-part]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.selectPart===name)));
  all("[data-part]").forEach(g=>{g.dataset.active=String(g.dataset.part===name);g.setAttribute("aria-pressed",g.dataset.active);});
  $("inspection-count").textContent=visited.size+" of "+order.length+" parts inspected";
  $("inspection-meter").style.width=100*visited.size/order.length+"%";
  $("next-part").textContent=visited.size===order.length?"Inspect again →":"Inspect the next part →";
  document.dispatchEvent(new CustomEvent("lab:part",{detail:name}));
}
all("[data-select-part]").forEach(b=>b.addEventListener("click",()=>selectPart(b.dataset.selectPart)));
all("[data-part]").forEach(g=>{
  g.addEventListener("click",()=>selectPart(g.dataset.part));
  g.addEventListener("keydown",e=>{
    if(e.key==="Enter"||e.key===" "){e.preventDefault();selectPart(g.dataset.part);}
  });
});
$("next-part").addEventListener("click",()=>{
  const index=order.indexOf(selected);
  const remaining=order.slice(index+1).concat(order.slice(0,index+1)).find(k=>!visited.has(k));
  selectPart(remaining||order[(index+1)%order.length]);
});
$("shell-toggle").addEventListener("click",()=>{
  const transparent=$("shell-toggle").getAttribute("aria-pressed")==="true";
  $("shell-toggle").setAttribute("aria-pressed",String(!transparent));
  $("shell-toggle").textContent=transparent?"Shell: more opaque":"Shell: transparent";
  $("shell").setAttribute("fill-opacity",transparent?".90":".24");
  document.dispatchEvent(new Event("lab:shell"));
});

const refHeat=batteryHeat(25),maxHeat=batteryHeat(60);
function renderHeat(){
  const amps=Number($("current").value),q=batteryHeat(amps),ratio=q/refHeat;
  $("current-value").textContent=amps+" A";
  $("heat-value").textContent=q.toFixed(1);
  $("heat-ratio").textContent=ratio.toFixed(2)+"×";
  $("heat-bar").setAttribute("width",String(480*q/maxHeat));
  $("reference-bar").setAttribute("width",String(480*refHeat/maxHeat));
  const intensity=q/maxHeat;
  $("heat-halo").setAttribute("opacity",String(intensity*.95));
  $("heat-waves").setAttribute("opacity",String(intensity===0?0:.15+.85*intensity));
  $("heat-cells").setAttribute("fill","rgb("+Math.round(140+intensity*87)+","+Math.round(159-intensity*47)+","+Math.round(127-intensity*66)+")");
  const guess=document.querySelector('input[name="guess"]:checked');
  $("heat-feedback").textContent=amps===50
    ?(guess?(guess.value==="4"?"Correct! ":"Not quite. "):"Notice: ")+"50 A generates 60 W, four times the heating at 25 A. Doubling current does not merely double the heat."
    :amps===25?"This is our reference: 25 A produces 15 W. Try changing the current or test exactly 50 A."
    :amps===0?"No current means no resistive heat generation in this model."
    :amps>25?"Current is above the reference, and heating is increasing faster than current. Look at the orange bar."
    :"Reducing current reduces resistive heat generation by the square of the current ratio.";
}
$("current").addEventListener("input",renderHeat);
all('input[name="guess"]').forEach(r=>r.addEventListener("change",renderHeat));
$("double-current").addEventListener("click",()=>{$("current").value="50";renderHeat();});
function setAircraftView(top){
  $("hero-oblique").hidden=top;
  $("hero-top").hidden=!top;
  // SVG groups do not implement HTMLElement.hidden in all browsers.
  $("hero-oblique").toggleAttribute("hidden",top);
  $("hero-top").toggleAttribute("hidden",!top);
  $("oblique-view").setAttribute("aria-pressed",String(!top));
  $("top-view").setAttribute("aria-pressed",String(top));
  $("hero-aircraft").setAttribute("aria-label",top?"Symmetric top view of the model airplane, with a 1.82 meter wingspan":"Orthographic three-quarter view of a proportioned electric model airplane");
}
$("oblique-view").addEventListener("click",()=>setAircraftView(false));
$("top-view").addEventListener("click",()=>setAircraftView(true));
setAircraftView(false);
const cadToggle=document.getElementById("cad-toggle");cadToggle.addEventListener("click",()=>{const enabled=cadToggle.getAttribute("aria-pressed")!=="true";cadToggle.setAttribute("aria-pressed",String(enabled));document.getElementById("hero-aircraft").classList.toggle("plain-aircraft",!enabled);document.getElementById("hero-stage-label").textContent=enabled?"ASSEMBLY IN PROGRESS":"COMPLETED AIRFRAME";});
selectPart("battery");renderThrust();renderHeat();route();
