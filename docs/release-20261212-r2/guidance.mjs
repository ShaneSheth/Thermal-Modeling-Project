import {MOTORS,BATTERIES,ESCS,thermalRates} from "./system.mjs";
export const WARNING_TEMP=55, LIMIT_TEMP=60;
export function trendLabel(rate){return rate<-.008?"↓ Cooling":rate>.008?"↑ Heating":"→ Stable";}
export function assess(c,s,p,mode="auto",powerMode="speed"){
 const issues=[],load=mode==="auto"?(s.airborne?(powerMode==="direct"?(s.direct?["cruise-power"]:[]):["target-speed","climb-rate"]):[]):["flight-throttle"];
 const t=s.thermal,rates=s.rates||thermalRates(c,t,p,s.speed);
 const add=(id,level,priority,message,controls,metrics)=>issues.push({id,level,priority,message,controls,metrics});
 for(const k of ["motor","esc","battery"]){
  const v=t[k],r=rates[k],title=k==="esc"?"ESC":k[0].toUpperCase()+k.slice(1);
  const impending=v>=48&&r>.008&&(LIMIT_TEMP-v)/r<25;
  if(v>=WARNING_TEMP||impending){
   const level=v>=LIMIT_TEMP?"critical":"warning";
   const advice=k==="battery"?"Reduce power demand; the exposed-component cooling control does not cool the battery.":s.airborne||mode==="manual"?"Lower power demand or increase cooling.":"Increase cooling; autopilot manages takeoff power.";
   add(k,level,v/LIMIT_TEMP+(r>0?.04:0),title+" "+v.toFixed(1)+"°C · "+trendLabel(r)+" ("+(r*60).toFixed(1)+"°C/min). "+advice,k==="battery"?load:[...load,"flight-cooling"],[k,"heat"]);
  }
 }
 const motor=p.motorCurrent/MOTORS[c.motor].max,pack=p.current/Math.min(BATTERIES[c.battery].max,ESCS[c.esc].max),ratio=Math.max(motor,pack);
 if(ratio>=.8)add("current",ratio>=1?"critical":"warning",ratio,"Current is "+(ratio>=1?"above":"near")+" an example rating. "+(load.length?"Reduce power demand while maintaining flight speed.":"Autopilot manages power at this stage; cruise controls take effect after the initial climb."),load,[...(pack>=.8?["current"]:[]),...(motor>=.8?["motor-current"]:[])]);
 const sag=p.ocv-p.voltage;
 if(p.voltage<BATTERIES[c.battery].cells*3.3||sag/BATTERIES[c.battery].cells>.22)add("voltage",p.voltage<BATTERIES[c.battery].cells*3.3?"critical":"warning",1.01,"Voltage sags under load. Reduce power demand when possible; a different battery may be needed.",load,["voltage","sag"]);
 if(t.soc<.35)add("reserve",t.soc<.2?"critical":"warning",.2/Math.max(.01,t.soc),"Battery reserve is low. Lower unnecessary power demand; charge cannot recover during flight.",load,["soc"]);
 return issues.sort((a,b)=>(b.level==="critical")-(a.level==="critical")||b.priority-a.priority);
}
