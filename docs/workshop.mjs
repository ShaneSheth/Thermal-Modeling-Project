import {DEFAULT,STARTER,MOTORS,BATTERIES,PROPS,ESCS,LIMITS,point,motorCurve,mission} from "./system.mjs";
import {orbitViewer} from "./airframe3d.mjs";
import {mountFlight,flightHint} from "./flight.mjs";
import {selectPart} from "./studio.js";
import {mountCockpit} from "./cockpit.mjs";
import {GATES,courseProgress,stageIndex,drawCourseMap} from "./course.mjs";
import {assess,trendLabel} from "./guidance.mjs";
const $=id=>document.getElementById(id);
const fmt=(x,d=1)=>Number(x).toFixed(d);
const C={motor:"#b65c3c",esc:"#71846b",battery:"#b99b52",ink:"#344b38",grid:"#d0d7c4"};
let config={...STARTER},cruise=.50,step=0,selected="battery",lastResult=null,dirty=true;
try{
 const stored=JSON.parse(localStorage.getItem("propulsion-design-v3")||"null");
 if(stored&&["motor","battery","prop","esc"].every((k,i)=>Number.isInteger(stored[k])&&stored[k]>=0&&stored[k]<3)){
  for(const k of ["motor","battery","prop","esc"])config[k]=stored[k];
  for(const [k,min,max] of [["ambient",10,45],["cooling",.5,1.5],["health",.7,1]])if(Number.isFinite(stored[k])&&stored[k]>=min&&stored[k]<=max)config[k]=stored[k];
  if(Number.isFinite(stored.cruise)&&stored.cruise>=.4&&stored.cruise<=1)cruise=stored.cruise;
 }
}catch{}
function save(){try{localStorage.setItem("propulsion-design-v3",JSON.stringify({...config,cruise}));}catch{}}
const inspector=orbitViewer($("inspection-canvas"),{select:selectPart,getPart:()=>selected,isTransparent:()=>$("shell-toggle").getAttribute("aria-pressed")==="true"});
function inspectionView(orbit){
 $("inspection-svg").toggleAttribute("hidden",orbit);$("inspection-canvas").hidden=!orbit;
 $("view-flat").setAttribute("aria-pressed",String(!orbit));$("view-orbit").setAttribute("aria-pressed",String(orbit));if(orbit)requestAnimationFrame(inspector.render);
}
$("view-flat").addEventListener("click",()=>inspectionView(false));
$("view-orbit").addEventListener("click",()=>{inspectionView(true);inspector.reset();});
document.addEventListener("lab:part",e=>{selected=e.detail;inspector.focus(selected);});
$("view-overview").addEventListener("click",()=>{inspectionView(true);inspector.reset();});
document.addEventListener("lab:shell",inspector.render);
$("starter-description").textContent="Balanced 450 KV motor · 8S 3.3 Ah battery · standard 96% ESC · 18 × 10 in propeller. Warm 30°C day and restricted cooling (60%). The larger propeller and restricted airflow are deliberate stresses. See which limits this design actually reaches.";
const stages=[
 {key:"battery",name:"Battery",title:"Choose your energy source.",text:"A battery's voltage sets how much electrical pressure is available; capacity tells you how much charge it stores. Try a different pack and see how the same motor responds.",options:BATTERIES,notes:["Lower voltage, same 3.3 Ah capacity","Balanced starting point: 8 cells, 3.3 Ah","More usable charge and lower example resistance"],spec:p=>p.cells+" cells · "+p.ah+" Ah"},
 {key:"esc",name:"ESC",title:"Choose how you control power.",text:"The ESC regulates the power sent to the motor. Some of that power becomes heat. Try a more efficient controller and compare its electrical losses.",options:ESCS,notes:["More electrical loss at the same load","Balanced efficiency","Lower modeled heat loss"],spec:p=>Math.round(p.eta*100)+"% efficiency · "+p.max+" A example rating"},
 {key:"motor",name:"Motor",title:"Choose a motor.",text:"A motor's KV describes how fast it tends to spin per volt when unloaded. A propeller puts load on the motor, so a high KV does not guarantee high loaded speed or efficiency.",options:MOTORS,notes:["Lower speed per volt","Middle speed per volt","Higher speed per volt"],spec:p=>p.kv+" rpm/V · "+p.max+" A example rating"},
 {key:"prop",name:"Propeller",title:"Choose what pushes the air.",text:"A wider or higher-pitch propeller changes how much air it moves and how much torque the motor must provide. Compare static thrust and forward-flight thrust; a bigger propeller is not automatically better.",options:PROPS,notes:["Smaller diameter","Medium diameter","Larger diameter and pitch"],spec:p=>fmt(p.d*100,1)+" cm diameter · "+fmt(p.pitch*100,1)+" cm pitch"},
 {key:"test",name:"Test",title:"Choose your flight conditions.",text:"What if the day is hotter, cooling is poorer, or you use more throttle during cruise? Set the conditions, then run the complete propulsion and thermal test."}
];
const builder=orbitViewer($("build-canvas"),{getPart:()=>({prop:"propeller"}[stages[step].key]||stages[step].key),isTransparent:()=>true,diameter:()=>PROPS[config.prop].d,select:name=>{const i=stages.findIndex(s=>s.key===(name==="propeller"?"prop":name));if(i>=0){step=i;renderBuild();}}});
function markDirty(){dirty=true;lastResult=null;$("bench-results").hidden=true;save();flight?.reset();}
function feedback(){
 const a=point(config,.85,0),b=point(config,cruise,24),base=point(DEFAULT,.85,0);
 const st=stages[step].key;
 const val=st==="battery"?["Voltage under load",fmt(b.voltage)+" V","Open circuit "+fmt(b.ocv)+" V; load causes "+fmt(b.ocv-b.voltage,2)+" V of sag."]:
 st==="esc"?["Controller heat at cruise",fmt(b.escHeat)+" W","The controller receives "+fmt(b.input,0)+" W from the battery and passes "+fmt(b.input-b.escHeat,0)+" W to the motor."]:
 st==="motor"?["Loaded motor speed",fmt(b.rpm,0)+" rpm","Motor torque "+fmt(b.torque,2)+" N·m; modeled motor efficiency "+fmt(b.motorEfficiency*100,0)+"%."]:
 st==="prop"?["Static thrust at 85% throttle",fmt(a.thrust)+" N","Forward-flight thrust at your cruise setting: "+fmt(b.thrust)+" N at 24 m/s."]:
 ["Cruise electrical power",fmt(b.input,0)+" W","More power can drain the battery and create heat. Run the complete test to see the time history."];
 $("build-feedback").innerHTML='<div class="bench-live"><span>'+val[0]+'</span><strong>'+val[1]+'</strong><p>'+val[2]+'</p></div>'+((a.warning.length||b.warning.length)?'<p class="warning-note">Check example ratings: '+[...new Set([...a.warning,...b.warning])].join("; ")+'.</p>':'');
}
function renderBuild(){
 const st=stages[step];
 $("build-progress").innerHTML=stages.map((a,i)=>'<button class="step-pill" data-step="'+i+'" '+(i===step?'aria-current="step"':'')+'><span>'+String(i+1).padStart(2,"0")+'</span> '+a.name+'</button>').join("");
 $("build-progress").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{step=Number(b.dataset.step);renderBuild();}));
 $("build-kicker").textContent="STEP "+(step+1)+" OF "+stages.length;
 $("build-title").textContent=st.title;$("build-explain").textContent=st.text;
 $("build-figure-label").textContent=step===4?"YOUR COMPLETE AIRCRAFT":"SELECTING "+st.name.toUpperCase();
 $("build-options").hidden=!st.options;$("build-tuning").hidden=step!==4;
 $("build-options").innerHTML=st.options?st.options.map((o,i)=>'<button class="option-choice" data-option="'+i+'" aria-pressed="'+(config[st.key]===i)+'"><span><strong>'+o.name+'</strong><small>'+st.notes[i]+'</small></span><span class="option-spec">'+st.spec(o)+'</span></button>').join(""):"";
 $("build-options").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{config[st.key]=Number(b.dataset.option);markDirty();renderBuild();}));
 $("build-back").disabled=step===0;$("build-next").textContent=step===4?"Run flight test →":"Next part →";
 $("build-ambient").value=config.ambient;$("build-cooling").value=Math.round(config.cooling*100);$("build-cruise").value=Math.round(cruise*100);$("build-health").value=Math.round(config.health*100);
 $("ambient-display").textContent=config.ambient+"°C";$("cooling-display").textContent=Math.round(config.cooling*100)+"%";$("cruise-display").textContent=Math.round(cruise*100)+"%";$("health-display").textContent=Math.round(config.health*100)+"%";
 feedback();requestAnimationFrame(builder.render);
}
for(const [id,key,scale] of [["build-ambient","ambient",1],["build-cooling","cooling",100],["build-cruise","cruise",100],["build-health","health",100]]){
 $(id).addEventListener("input",()=>{const v=Number($(id).value)/scale;if(key==="cruise")cruise=v;else config[key]=v;markDirty();$("ambient-display").textContent=config.ambient+"°C";$("cooling-display").textContent=Math.round(config.cooling*100)+"%";$("cruise-display").textContent=Math.round(cruise*100)+"%";$("health-display").textContent=Math.round(config.health*100)+"%";feedback();});
}
$("build-back").addEventListener("click",()=>{step=Math.max(0,step-1);renderBuild();});
$("build-next").addEventListener("click",()=>{if(step<4){step++;renderBuild();}else runBench();});
$("bench-edit").addEventListener("click",()=>{$("build-progress").scrollIntoView({behavior:"smooth",block:"start"});});
function metric(label,value,sub=""){return '<div><small>'+label+'</small><strong>'+value+'</strong>'+(sub?'<p>'+sub+'</p>':'')+'</div>';}
function lineChart(id,title,xlabel,ylabel,series,{minY=null,maxY=null,limit=null}={}){
 const W=680,H=260,L=58,R=16,T=22,B=44,PW=W-L-R,PH=H-T-B;
 const xs=series.flatMap(s=>s.values.map(p=>p[0])),ys=series.flatMap(s=>s.values.map(p=>p[1]));
 if(!xs.length||!ys.length)return;
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=minY??Math.min(...ys,0),y1=maxY??Math.max(...ys,limit??-Infinity)*1.08;
 const px=x=>L+PW*(x-x0)/Math.max(1e-9,x1-x0),py=y=>T+PH*(1-(y-y0)/Math.max(1e-9,y1-y0));
 let content='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+title+'">';
 for(let i=0;i<=4;i++){const y=T+PH*i/4,v=y1-(y1-y0)*i/4;content+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" stroke="'+C.grid+'"/><text x="'+(L-7)+'" y="'+(y+4)+'" text-anchor="end" class="axis">'+fmt(v,Math.abs(y1-y0)<5?1:0)+'</text>';}
 for(let i=0;i<=4;i++){const x=L+PW*i/4;content+='<text x="'+x+'" y="'+(H-26)+'" text-anchor="middle" class="axis">'+fmt(x0+(x1-x0)*i/4,0)+'</text>';}
 if(limit!==null&&limit>=y0&&limit<=y1)content+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+py(limit)+'" y2="'+py(limit)+'" stroke="#b65c3c" stroke-dasharray="5 4"/>';
 for(const s of series){content+='<polyline fill="none" stroke="'+s.color+'" stroke-width="2.5" stroke-linejoin="round" points="'+s.values.map(([x,y])=>fmt(px(x),2)+","+fmt(py(y),2)).join(" ")+'"/>';}
 content+='<text x="'+(L+PW/2)+'" y="'+(H-6)+'" text-anchor="middle" class="axis">'+xlabel+'</text><text x="8" y="13" class="axis">'+ylabel+'</text></svg>';
 $(id).innerHTML='<h4>'+title+'</h4>'+content+'<div class="chart-legend">'+series.map(s=>'<span><i style="background:'+s.color+'"></i>'+s.name+'</span>').join("")+'</div>';
}
function phaseBars(r){
 const max=Math.max(...r.phases.map(p=>p.wh),1e-9);
 $("phase-chart").innerHTML=r.phases.map(p=>'<div class="bar-row"><span>'+p.name+' <small>'+p.seconds+' s</small></span><div class="bar-track"><i style="width:'+100*p.wh/max+'%"></i></div><strong>'+fmt(p.wh,1)+' Wh</strong></div>').join("");
}
function efficiencyMap(){
 const duties=[.25,.4,.55,.7,.85,1],n=24,topRPM=MOTORS[config.motor].kv*BATTERIES[config.battery].cells*4.2;
 let html='<h4>Idealized motor efficiency map</h4><div class="eff-map" role="img" aria-label="Motor efficiency versus voltage setting and RPM; pale cells mean low efficiency, green cells mean high efficiency">';
 for(const th of duties.slice().reverse()){
  const curve=motorCurve(config,th,n);
  html+='<span>'+Math.round(th*100)+'%</span>';
  for(let i=0;i<n;i++){const rpm=topRPM*i/(n-1),idx=Math.round(rpm/(topRPM*th)*(n-1)),q=curve[idx],eff=q?.eff||0,shade=Math.max(0,Math.min(1,eff));html+='<i title="'+Math.round(rpm)+' rpm, '+fmt(eff*100,0)+'% modeled efficiency" style="background:hsl(105 24% '+(92-48*shade)+'%)"></i>';}
 }
 html+='</div><div class="chart-legend"><span>0 RPM</span><span>'+fmt(topRPM,0)+' RPM</span><span>Dark green = higher modeled efficiency</span></div>';
 $("efficiency-map").innerHTML=html;
}
function compareDesign(r){const b=mission(STARTER,.50).state,s=r.state;const delta=(v,u)=>((v-u)>=0?"+":"")+fmt(v-u,1);$("baseline-comparison").innerHTML="<h3>Starter versus your design</h3><p>Same prescribed phase speeds; your selected throttle, temperature and cooling settings may differ.</p><div class=\"comparison-row\"><span>Energy used</span><strong>"+fmt(b.wh)+" → "+fmt(s.wh)+" Wh ("+delta(s.wh,b.wh)+")</strong></div><div class=\"comparison-row\"><span>Battery reserve</span><strong>"+fmt(b.soc*100)+"% → "+fmt(s.soc*100)+"%</strong></div>"+["motor","esc","battery"].map(k=>"<div class=\"comparison-row\"><span>"+k+" peak</span><strong>"+fmt(b.peak[k])+" → "+fmt(s.peak[k])+"°C</strong></div>").join("");}
function runBench(){
 const r=mission(config,cruise);lastResult=r;dirty=false;
 const s=r.state,b=BATTERIES[config.battery],hottest=Object.entries(s.peak).sort((a,b)=>b[1]-a[1])[0],pc=point(config,cruise,24,Math.max(s.soc,.2)),staticP=point(config,cruise,0);
 $("bench-summary").innerHTML=metric("Energy used",fmt(s.wh)+" Wh","Example mission")+metric("Charge remaining",fmt(s.soc*100,0)+"%","Goal: at least 20%")+metric("Hottest component",fmt(hottest[1])+"°C",hottest[0])+metric("Extra cruise time",fmt(r.endurance,1)+" min","Above 20% reserve at estimated cruise draw");
 const notes=[];
 if(s.soc<.2)notes.push("The battery reserve is too low. Try a larger capacity pack or lower cruise throttle.");
 if(hottest[1]>60)notes.push("The "+hottest[0]+" exceeds the example thermal limit. Reduce load or improve exposed-component cooling.");
 if(s.warning.length)notes.push(s.warning.join(". ")+".");
 if(!notes.length)notes.push("This example meets the reserve and temperature goals. Try changing one component and compare its energy use and peak temperatures.");
 $("bench-advice").textContent=notes.join(" ");
 phaseBars(r);compareDesign(r);
 const heavy=r.phases.reduce((a,b)=>a.wh>b.wh?a:b);
 $("energy-explanation").textContent=heavy.name+" uses the most energy in this profile. The climb example assumes 35 seconds at 20 m/s and 55% throttle; energy to gain altitude is not modeled independently in this prescribed-speed bench.";
 const temperatures=["motor","esc","battery"].map(k=>({name:k[0].toUpperCase()+k.slice(1),color:C[k],values:r.rows.map(p=>[p.time,p[k]])}));
 lineChart("thermal-chart","Predicted temperature history","Flight time (s)","°C",temperatures,{minY:Math.min(config.ambient,20),limit:60});
 lineChart("battery-chart","Remaining battery charge","Flight time (s)","%",[{name:"Charge",color:C.battery,values:r.rows.map(p=>[p.time,p.soc*100])}],{minY:0,maxY:100,limit:20});
 lineChart("voltage-chart","Battery terminal voltage","Flight time (s)","V",[{name:"Voltage under load",color:C.ink,values:r.rows.map(p=>[p.time,p.voltage])}],{minY:0});
 $("battery-explanation").textContent="At the estimated cruise operating point, current is "+fmt(pc.current)+" A and voltage sag is "+fmt(pc.ocv-pc.voltage,2)+" V. Approximate nominal energy remaining above the 20% reserve: "+fmt(r.reserveWh)+" Wh. Capacity retained: "+fmt(config.health*100,0)+"%. Battery discharge uses a linear open-circuit voltage estimate, not measured chemistry data.";
 const curve=motorCurve(config,cruise);
 lineChart("torque-chart","Torque versus RPM","Motor speed (rpm)","N·m",[{name:"Torque",color:C.motor,values:curve.map(p=>[p.rpm,p.torque])}]);
 lineChart("power-chart","Shaft power versus RPM","Motor speed (rpm)","W",[{name:"Shaft power",color:C.ink,values:curve.map(p=>[p.rpm,p.power])}]);
 efficiencyMap();
 const ps=Array.from({length:41},(_,i)=>[i,point(config,cruise,i)]);
 lineChart("prop-chart","Thrust versus airspeed","Airspeed (m/s)","N",[{name:"Thrust",color:C.motor,values:ps.map(([v,p])=>[v,p.thrust])}]);
 lineChart("prop-eff-chart","Propeller efficiency versus airspeed","Airspeed (m/s)","%",[{name:"Useful thrust power / shaft power",color:C.esc,values:ps.map(([v,p])=>[v,p.propEfficiency*100])}],{minY:0,maxY:100});
 const power=[["Battery internal heat",pc.batteryHeat,C.battery],["ESC heat",pc.escHeat,C.esc],["Motor heat",pc.motorHeat,C.motor],["Propeller wake / other",Math.max(0,pc.shaft-pc.useful),"#9daa88"],["Useful thrust power",pc.useful,"#415f40"]];
 const sum=pc.input+pc.batteryHeat;
 $("power-flow").innerHTML='<h4>Cruise energy flow · '+fmt(sum,0)+' W chemical power</h4><div class="stacked-flow">'+power.map(([n,v,c])=>'<i title="'+n+': '+fmt(v)+' W" style="width:'+(sum?100*v/sum:0)+'%;background:'+c+'"></i>').join("")+'</div>'+power.map(([n,v,c])=>'<div class="flow-row"><span><i style="background:'+c+'"></i>'+n+'</span><strong>'+fmt(v,1)+' W</strong></div>').join("")+'<p class="chart-note">Motor efficiency '+fmt(pc.motorEfficiency*100,0)+'% · ESC efficiency '+fmt(ESCS[config.esc].eta*100,0)+'% · propeller efficiency '+fmt(pc.propEfficiency*100,0)+'% · loaded propeller speed '+fmt(pc.rpm,0)+' RPM. At the same throttle, static thrust is '+fmt(staticP.thrust)+' N.</p>';
 $("bench-results").hidden=false;$("bench-results").scrollIntoView({behavior:"smooth",block:"start"});
}
let flight=null,flightMode="auto",powerMode="direct";
const cockpit=mountCockpit($("cockpit-gauges"),$("instrument-title"),$("instrument-help"));
function renderGuidance(s,p,effective){
 const issues=s.done?[]:assess(effective,s,p,flightMode,powerMode);
 const section=$("fly");
 section.querySelectorAll("[data-alert]").forEach(el=>el.removeAttribute("data-alert"));
 const rows=$("flight-telemetry").querySelectorAll(".comparison-row"),targets=$("flight-targets").querySelectorAll(".comparison-row");
 const metricEls={motor:[$("flight-motor").parentElement,targets[3]],esc:[$("flight-other").parentElement,targets[4]],battery:[$("flight-other").parentElement,targets[5]],heat:[rows[6]],current:[rows[3],targets[6]],"motor-current":[$("motor-current-row"),targets[6]],voltage:[rows[4]],sag:[rows[5]],soc:[$("flight-soc").parentElement,targets[2]]};
 const highlight=(el,level)=>{if(el&&el.dataset.alert!=="critical")el.dataset.alert=level;};
 for(const issue of issues){for(const key of issue.metrics)for(const el of metricEls[key]||[])highlight(el,issue.level);}
 for(const issue of issues.slice(0,2)){for(const id of issue.controls)highlight($(id).closest(".flight-control"),issue.level);}
 const panel=$("live-coach");panel.dataset.coach=issues[0]?.level||"normal";
 panel.innerHTML=issues.length?'<strong>Adjust now</strong>'+issues.slice(0,2).map(i=>'<p>'+i.message+'</p>').join(""):'<strong>'+(s.done?"Flight complete":"Live readings in range")+'</strong><p>'+(s.done?"Review the debrief for any earlier limit violations.":"Watch the outlined telemetry and controls when a reading needs attention.")+'</p>';
}
function onFlightUpdate(s,playing,effective=config){
 $("flight-stage").textContent=s.done?"MISSION ENDED":s.airborne?(s.gate===GATES.length?"LANDING APPROACH":courseProgress(s).toUpperCase()):playing?"TAKEOFF ROLL":"READY ON RUNWAY";
 $("flight-clock").textContent=fmt(s.thermal.time,0)+" s";
 $("flight-checkpoints").textContent="Stage "+(stageIndex(s)+1)+" / 7";
 $("flight-speed").textContent=fmt(s.speed,1)+" m/s";$("flight-alt").textContent=fmt(s.alt,0)+" m";
 $("flight-soc").textContent=fmt(s.thermal.soc*100,0)+"%";
 $("flight-motor").textContent=fmt(s.thermal.motor,1)+"°C";$("flight-other").textContent=fmt(s.thermal.esc,0)+" / "+fmt(s.thermal.battery,0)+"°C";
 $("flight-energy").textContent=fmt(s.thermal.wh,2)+" Wh";
 const hint=flightMode==="auto"&&!s.done?(s.airborne?"Autopilot: "+flightHint(s):"Autopilot manages acceleration and takeoff. Change the cruise target to experiment."):flightHint(s);
 if($("flight-hint").textContent!==hint)$("flight-hint").textContent=hint;$("flight-start").textContent=s.done?"Start again":playing?"Pause flight":s.thermal.time>0?"Resume flight":"Start flight";
 const p=s.lastPoint||point(config,0,s.speed,s.thermal.soc),t=s.thermal;
 cockpit.update(s,p);$("cockpit-power").textContent=fmt((s.throttle||0)*100,0)+"%";
 const hot=["motor","esc","battery"].some(k=>t[k]>60),electrical=p.warning.length>0,low=t.soc<.2;
 $("cockpit-warning").textContent=hot?"TEMP LIMIT":low?"LOW RESERVE":electrical?"CURRENT ALERT":"SYSTEMS NORMAL";$("cockpit-warning").classList.toggle("alert",hot||low||electrical);
 $("power-authority").textContent=s.direct?"YOU HAVE POWER CONTROL · route assisted":s.done?"Flight ended":s.cruiseReady&&s.gate===GATES.length?"AUTOMATIC LANDING · throttle managed":"AUTOMATIC TAKEOFF / CLIMB · throttle will transfer";
 $("flight-telemetry").innerHTML=[["Throttle",fmt((s.throttle||0)*100,0)+"%"],["Motor RPM",fmt(p.rpm,0)],["Thrust",fmt(p.thrust)+" N"],["Battery current",fmt(p.current)+" / "+Math.min(BATTERIES[effective.battery].max,ESCS[effective.esc].max)+" A"],["Terminal voltage",fmt(p.voltage,2)+" V"],["Voltage sag",fmt(p.ocv-p.voltage,2)+" V"],["Motor / ESC / battery heat",fmt(p.motorHeat,0)+" / "+fmt(p.escHeat,0)+" / "+fmt(p.batteryHeat,0)+" W"],["Shaft / electrical power",fmt(p.shaft,0)+" / "+fmt(p.input,0)+" W"],["Motor efficiency",fmt(p.motorEfficiency*100,0)+"%"],["Motor current",fmt(p.motorCurrent)+" / "+MOTORS[effective.motor].max+" A"]].map(([k,v],i)=>"<div class=\"comparison-row\""+(i===9?" id=\"motor-current-row\"":"")+"><span>"+k+"</span><strong>"+v+"</strong></div>").join("");
 $("flight-targets").innerHTML=[["Course",courseProgress(s)+(s.success?" · landed":"")],["Speed / active target",fmt(s.speed)+" / "+(s.commandTarget===null||s.commandTarget===undefined?(flightMode==="auto"?(powerMode==="direct"?"throttle":$("target-speed").value):"manual"):fmt(s.commandTarget,0))+" m/s"],["Reserve ≥ 20%",fmt(t.soc*100,0)+"%"],...["motor","esc","battery"].map(k=>[k+" ≤ 60°C",fmt(t[k])+"°C · "+trendLabel(s.rates?.[k]||0)]),["Electrical ratings",p.warning.length?p.warning.join("; "):"Within example ratings"],["Energy used (minimize)",fmt(t.wh,2)+" Wh"]].map(([k,v],i)=>{const alert=(i===2&&low)||(i>=3&&i<=5&&t[["motor","esc","battery"][i-3]]>60)||(i===6&&electrical);return "<div class=\"comparison-row"+(alert?" target-alert":"")+"\"><span>"+k+"</span><strong>"+v+"</strong></div>";}).join("");
 renderGuidance(s,p,effective);$("course-map").innerHTML=drawCourseMap(s);
 $("flight-hardware").textContent=BATTERIES[config.battery].name+" · "+MOTORS[config.motor].name+" · "+PROPS[config.prop].name+" · "+ESCS[config.esc].name;
}
function onFlightFinish(s,c){
 const t=s.thermal,thermal=Object.keys(LIMITS).every(k=>t.peak[k]<=LIMITS[k]),reserve=t.soc>=.2,win=s.success&&thermal&&reserve&&!t.warning.length;
 $("debrief-title").textContent=win?"Mission accomplished.":s.success?"You landed. Now improve the design.":s.reason;
 $("debrief-metrics").innerHTML=metric("Energy used",fmt(t.wh,2)+" Wh")+metric("Charge remaining",fmt(t.soc*100,0)+"%")+metric("Energy per distance",fmt(t.wh/Math.max(.001,s.dist/1000),2)+" Wh/km")+metric("Flight time",fmt(t.time,0)+" s");
 const obj=[["Complete the course and land",s.success],["Retain at least 20% charge",reserve],...Object.keys(LIMITS).map(k=>["Keep "+k+" peak at or below 60°C ("+fmt(t.peak[k])+"°C)",t.peak[k]<=LIMITS[k]])];
 obj.push(["Stay within example electrical ratings",!t.warning.length]);
 $("debrief-objectives").innerHTML=obj.map(([n,ok])=>'<div><b class="'+(ok?"met":"missed")+'">'+(ok?"✓":"—")+'</b>'+n+'</div>').join("");
 const advice=[];
 if(!s.success)advice.push("Use the gate direction and altitude hints; align with the runway before descending.");
 if(!reserve)advice.push("Try more battery capacity, a more efficient configuration, or less throttle.");
 if(!thermal)advice.push("Reduce propulsion load, select lower-loss components, or improve exposed-component cooling.");
 if(!advice.length)advice.push("Try again with a lower-energy route and compare Wh/km among successful missions.");
 if(t.warning.length)advice.push("Electrical limits were exceeded; compare the measured-in-simulation peak currents with the example component ratings below.");
 $("debrief-advice").textContent=advice.join(" ");
 const details=[["Course",s.reason+"; "+s.gate+" of "+GATES.length+" course waypoints cleared."],["Battery",fmt(t.soc*100,1)+"% remaining; peak pack current "+fmt(s.peakCurrent||0)+" A versus "+BATTERIES[c.battery].max+" A example rating. Internal resistance converts current into I²R heat."],["Motor","Peak motor current "+fmt(s.peakMotorCurrent||0)+" A versus "+MOTORS[c.motor].max+" A; motor loss energy "+fmt(s.lossWh?.motor||0,2)+" Wh."],["ESC","Example efficiency "+fmt(ESCS[c.esc].eta*100,0)+"%; heat loss "+fmt(s.lossWh?.esc||0,2)+" Wh."],...["motor","esc","battery"].map(k=>[k+" temperature",fmt(t.peak[k])+"°C peak"+(s.firstLimit?.[k]!==undefined?"; crossed 60°C at "+fmt(s.firstLimit[k],1)+" s. Heat input exceeded removal.":"; within the example limit.")])];
 $("debrief-diagnosis").innerHTML="<h3>What happened, and why?</h3>"+details.map(([k,v])=>"<div><strong>"+k+"</strong><p>"+v+"</p></div>").join("");
 const ref=mission(c,.50).state;const variants=[["Smaller 15 × 8 propeller",{prop:0}],["Lower-KV motor",{motor:0}],["5 Ah battery",{battery:2}],["99% efficient ESC",{esc:2}],["More exposed-component cooling",{cooling:1.5}]];
 $("debrief-changes").innerHTML="<h3>Which change should you try?</h3><p>One-at-a-time comparisons on the same prescribed bench profile, not a replay of your flown route. Lower peaks and energy use may trade off against thrust.</p>"+variants.filter(([,change])=>Object.entries(change).some(([k,v])=>c[k]!==v)).map(([label,change])=>{const next={...c,...change},a=mission(next,.50).state;const oldTh=point(c,.5,24).thrust,newTh=point(next,.5,24).thrust;return "<div class=\"comparison-row\"><span>"+label+"</span><strong>"+fmt(a.peak.motor-ref.peak.motor)+"°C motor · "+fmt(a.peak.esc-ref.peak.esc)+"°C ESC · "+fmt((a.soc-ref.soc)*100)+" pp reserve · "+fmt(newTh-oldTh)+" N cruise thrust</strong></div>";}).join("");
 lineChart("flight-temp-chart","Temperatures during your flight","Time (s)","°C",["motor","esc","battery"].map(k=>({name:k,color:C[k],values:s.samples.map(p=>[p.time,p[k]])})),{minY:Math.min(c.ambient,20),limit:60});
 $("flight-debrief").hidden=false;$("debrief-jump").hidden=false;
}
flight=mountFlight($("flight-canvas"),{getConfig:()=>({...config}),onUpdate:onFlightUpdate,onFinish:onFlightFinish,cockpit:$("cockpit-canvas")});
function resetFlight(){flight.reset();$("cruise-power").value=50;$("cruise-power-value").textContent="50%";flight.setCruisePower(.5);setPowerMode("direct");$("target-speed").value=24;$("target-speed-value").textContent="24 m/s";flight.setTarget(24);$("climb-rate").value=100;$("climb-value").textContent="Normal";flight.setClimb(1);$("control-experiment").innerHTML="<strong>Try this:</strong> Let the starter reach cruise at 50% throttle. Reduce to 30% when current turns red, then increase cooling if needed.";$("debrief-jump").hidden=true;$("flight-cooling").value=Math.round(config.cooling*100);$("flight-cooling-value").textContent=Math.round(config.cooling*100)+"%";flight.setCooling(config.cooling);$("flight-debrief").hidden=true;$("flight-throttle").value=60;$("flight-throttle-value").textContent="60%";flight.setThrottle(.6);}
function setMode(mode){if(mode==="manual"&&flightMode==="auto"&&flight.getState().thermal.time>0){const n=Math.round((flight.getState().throttle||0)*100/5)*5;$("flight-throttle").value=n;$("flight-throttle-value").textContent=n+"%";flight.setThrottle(n/100);}flightMode=mode;flight.setMode(mode);$("cockpit-ap").setAttribute("aria-pressed",String(mode==="auto"));$("cockpit-ap-state").textContent=mode==="auto"?"ON":"OFF";$("cockpit-mode-label").textContent=mode==="auto"?"AP ENGAGED":"MANUAL";$("mode-help").textContent=mode==="auto"?"Autopilot handles navigation. You command cruise throttle directly, or switch to speed hold.":"You steer, climb and set throttle. The same propulsion and heat model stays active.";$("mode-auto").setAttribute("aria-pressed",String(mode==="auto"));$("mode-manual").setAttribute("aria-pressed",String(mode==="manual"));$("auto-controls").hidden=mode!=="auto";$("manual-controls").hidden=mode!=="manual";}
$("cockpit-ap").addEventListener("click",()=>setMode(flightMode==="auto"?"manual":"auto"));
$("debrief-jump").addEventListener("click",e=>{e.preventDefault();$("flight-debrief").scrollIntoView({behavior:"smooth"});});
$("mode-auto").addEventListener("click",()=>setMode("auto"));$("mode-manual").addEventListener("click",()=>setMode("manual"));
function showImpact(change,label){const {before,after}=change;const delta=after.rates.motor-before.rates.motor,amps=after.current-before.current,motorAmps=after.motorCurrent-before.motorCurrent;const msg=Math.abs(delta)<.001&&Math.abs(amps)<.05?"Little immediate effect at this flight stage.":(delta<-.001||amps<-.05)?"Lower load or heating rate — improvement.": "Higher load or heating rate — watch the limits.";const signed=n=>(n>=0?"+":"")+fmt(n,1);$("control-experiment").innerHTML="<strong>"+label+" · "+msg+"</strong><br>Estimated immediate change at current flight state: motor heating "+signed(delta*60)+"°C/min; pack current "+signed(amps)+" A; motor current "+signed(motorAmps)+" A. Actual temperature changes over time.";$("control-experiment").dataset.impact=delta<-.001||amps<-.05?"better":delta>.001||amps>.05?"worse":"neutral";}
function setPowerMode(mode){powerMode=mode;const change=flight.setPowerMode(mode);$("power-direct").setAttribute("aria-pressed",String(mode==="direct"));$("power-speed").setAttribute("aria-pressed",String(mode==="speed"));$("direct-controls").hidden=mode!=="direct";$("speed-controls").hidden=mode!=="speed";return change;}
$("power-direct").addEventListener("click",()=>showImpact(setPowerMode("direct"),"Direct throttle"));
$("power-speed").addEventListener("click",()=>showImpact(setPowerMode("speed"),"Speed hold"));
$("cruise-power").addEventListener("input",()=>{const n=Number($("cruise-power").value);$("cruise-power-value").textContent=n+"%";showImpact(flight.setCruisePower(n/100),"Cruise throttle");});
$("target-speed").addEventListener("input",()=>{const n=Number($("target-speed").value);$("target-speed-value").textContent=n+" m/s";showImpact(flight.setTarget(n),"Cruise speed");});
$("climb-rate").addEventListener("input",()=>{const n=Number($("climb-rate").value);$("climb-value").textContent=n<90?"Gentle":n>110?"Aggressive":"Normal";showImpact(flight.setClimb(n/100),"Climb response");});
$("flight-cooling").addEventListener("input",()=>{const n=Number($("flight-cooling").value);$("flight-cooling-value").textContent=n+"%";showImpact(flight.setCooling(n/100),"Cooling");});
function loadStarter(){config={...STARTER};cruise=.50;step=0;markDirty();renderBuild();resetFlight();setMode("auto");}
$("load-starter").addEventListener("click",loadStarter);$("fly-starter").addEventListener("click",loadStarter);
$("flight-start").addEventListener("click",()=>{if(flight.getState().done)resetFlight();flight.toggle();});
$("flight-reset").addEventListener("click",resetFlight);$("fly-again").addEventListener("click",()=>{resetFlight();$("flight-canvas").scrollIntoView({behavior:"smooth"});});
$("flight-throttle").addEventListener("input",()=>{const n=Number($("flight-throttle").value);$("flight-throttle-value").textContent=n+"%";showImpact(flight.setThrottle(n/100),"Throttle");});
document.addEventListener("lab:route",e=>{if(e.detail==="build")renderBuild();if(e.detail==="inspect"){inspectionView(true);inspector.reset();}if(e.detail==="fly")requestAnimationFrame(flight.show);else flight.pause();});
renderBuild();resetFlight();setMode("auto");inspectionView(true);
