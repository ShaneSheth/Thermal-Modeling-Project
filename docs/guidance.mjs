import {MOTORS,BATTERIES,ESCS} from "./system.mjs";
// Live conditions, separate from irreversible historical mission violations.
export function assess(c,s,p,mode="auto"){
 const issues=[],load=mode==="auto"?["target-speed","climb-rate"]:["flight-throttle"];
 const add=(id,ratio,warning,critical,message,controls,metrics)=>{
  if(ratio>=warning)issues.push({id,level:ratio>=critical?"critical":"warning",priority:ratio/critical,message,controls,metrics});
 };
 const t=s.thermal;
 for(const k of ["motor","esc","battery"]){
  const v=t[k],title=k==="esc"?"ESC":k[0].toUpperCase()+k.slice(1);
  add(k,v,52,60,title+" temperature is "+v.toFixed(1)+"°C. "+(k==="battery"?"Reduce electrical load; exposed-component airflow does not cool the battery.":"Reduce electrical load or increase cooling airflow; temperature takes time to respond."),k==="battery"?load:[...load,"flight-cooling"],[k,"heat"]);
 }
 add("current",Math.max(p.motorCurrent/MOTORS[c.motor].max,p.current/Math.min(BATTERIES[c.battery].max,ESCS[c.esc].max)),.8,1,"Current is near or above an example component rating. "+(mode==="auto"?"Reduce cruise speed or climb response when those commands are active.":"Reduce throttle while maintaining enough airspeed."),load,["current","motor-current"]);
 const sag=p.ocv-p.voltage;
 if(p.voltage<BATTERIES[c.battery].cells*3.3||sag/BATTERIES[c.battery].cells>.22)issues.push({id:"voltage",level:p.voltage<BATTERIES[c.battery].cells*3.3?"critical":"warning",priority:1.01,message:"Voltage is sagging under load. Reduce power demand; a different battery may be needed.",controls:load,metrics:["voltage","sag"]});
 if(t.soc<.35)issues.push({id:"reserve",level:t.soc<.2?"critical":"warning",priority:.2/Math.max(.01,t.soc),message:"Battery reserve is low. Reduce unnecessary power demand; charge cannot recover in flight.",controls:load,metrics:["soc"]});
 return issues.sort((a,b)=>(b.level==="critical")-(a.level==="critical")||b.priority-a.priority).slice(0,2);
}
