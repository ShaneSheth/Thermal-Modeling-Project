import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {DEFAULT,STARTER,point,mission,newState,advance,motorCurve} from "../docs/release-20261212-r2/system.mjs";
import {startFlight,stepFlight,autopilot} from "../docs/release-20261212-r2/flight.mjs";
import {airplaneFaces,GATES,geometry} from "../docs/release-20261212-r2/airframe3d.mjs";
const rows=[];
for(const [motor,battery,prop,esc] of [[1,1,1,1],[0,0,0,0],[2,2,2,2]])for(const [th,v,soc] of [[.8,0,1],[.72,24,.7],[.45,17,.4]])rows.push({motor,battery,prop,esc,th,v,soc});
const py=spawnSync("python",["-c",`import sys
sys.path.insert(0,"tests/reference")
import json,sys
from propulsion import Choice,MOTORS,BATTERIES,PROPELLERS,solve_point
rows=json.loads(sys.stdin.read())
out=[]
for r in rows:
 c=Choice(list(MOTORS)[r["motor"]],list(BATTERIES)[r["battery"]],list(PROPELLERS)[r["prop"]],[.96,.98,.99][r["esc"]])
 p=solve_point(c,r["th"],r["v"],r["soc"])
 out.append([p.rpm,p.thrust_n,p.current_a,p.terminal_v,p.shaft_w,p.motor_heat_w,p.esc_heat_w,p.battery_heat_w])
print(json.dumps(out))`],{input:JSON.stringify(rows),encoding:"utf8"});
assert.equal(py.status,0,py.stderr);
for(const [i,r] of rows.entries()){
 const p=point({...DEFAULT,...r},r.th,r.v,r.soc);
 const actual=[p.rpm,p.thrust,p.current,p.voltage,p.shaft,p.motorHeat,p.escHeat,p.batteryHeat];
 JSON.parse(py.stdout)[i].forEach((v,k)=>assert(Math.abs(actual[k]-v)<Math.max(.003,Math.abs(v)*.001), "Python reference mismatch at "+i+" column "+k));
 assert(Math.abs(p.input+p.batteryHeat-(p.shaft+p.motorHeat+p.escHeat+p.batteryHeat))<.001);
}
const base=mission(DEFAULT),aged=mission({...DEFAULT,health:.7}),hot=mission({...DEFAULT,ambient:40}),cooled=mission({...DEFAULT,cooling:1.5});
assert(base.rows.length===203 && base.state.wh>0 && base.state.soc<1);
assert(aged.state.soc<base.state.soc);
assert(hot.state.peak.motor>base.state.peak.motor);
assert(cooled.state.peak.motor<base.state.peak.motor);
assert(Math.abs(base.phases.reduce((s,p)=>s+p.wh,0)-base.state.wh)<1e-6);
assert(motorCurve(DEFAULT).length===61);
const faces=airplaneFaces(),ys=faces.flatMap(f=>f.v.map(v=>v[1]));
assert.equal(Math.max(...ys)-Math.min(...ys),geometry.span);
assert.equal(Math.max(...ys),-Math.min(...ys));
const flight=startFlight(DEFAULT);
for(let i=0;i<1200&&!flight.airborne&&!flight.done;i++)stepFlight(DEFAULT,flight,{throttle:1,up:flight.speed>=13},.025);
assert(flight.airborne&&!flight.done,"Default design must be able to take off");
const before=flight.heading;stepFlight(DEFAULT,flight,{throttle:1,right:true},.1);assert(flight.heading>before);
const g=GATES[0];Object.assign(flight,{x:g.x,y:g.y,z:g.z,alt:g.z,speed:20,heading:0,pitch:0});
stepFlight(DEFAULT,flight,{throttle:.7},.025);assert.equal(flight.gate,1);
Object.assign(flight,{gate:GATES.length,x:100,y:0,alt:.015,speed:12,pitch:-.15,airborne:true});
stepFlight(DEFAULT,flight,{throttle:.2,down:true},.1);
assert(flight.done&&flight.success,"In-range landing should complete the mission");
assert(flight.thermal.wh>0);
console.log("Coupled model: 9 Python operating points, heat and energy balances, cooling and aging, exact wing symmetry, takeoff/steering/checkpoint/landing passed.");

const auto=startFlight(STARTER);for(let i=0;i<12000&&!auto.done;i++)stepFlight(STARTER,auto,autopilot(STARTER,auto,24),.025);
console.log("Autopilot outcome:",JSON.stringify({success:auto.success,reason:auto.reason,gate:auto.gate,x:auto.x,y:auto.y,alt:auto.alt,speed:auto.speed,peak:auto.thermal.peak,soc:auto.thermal.soc,warnings:auto.thermal.warning}));
assert(auto.success,"Starter autopilot must complete takeoff, gates and landing");
assert.equal(auto.gate,GATES.length);
assert(auto.lastPoint&&auto.peakCurrent>0);
const rightTurn=startFlight(DEFAULT);stepFlight(DEFAULT,rightTurn,{throttle:.6,right:true},.1);assert(rightTurn.heading>0&&rightTurn.bank>0);

import {assess} from "../docs/release-20261212-r2/guidance.mjs";
const live=startFlight(DEFAULT),p=point(DEFAULT,0,20);live.thermal.motor=65;assert(assess(DEFAULT,live,p).some(i=>i.id==="motor"&&i.controls.includes("flight-cooling")));live.thermal.motor=40;assert.equal(assess(DEFAULT,live,p).length,0);

// Fly the starter until a real red motor warning, then use the actual available controls.
const recoverConfig={...STARTER},recover=startFlight(recoverConfig);let changed=false,red=false,cleared=false,changeAt=0;
for(let i=0;i<12000&&!recover.done;i++){
 stepFlight(recoverConfig,recover,autopilot(recoverConfig,recover,changed?18:24),.025);
 const issue=assess(recoverConfig,recover,recover.lastPoint).find(x=>x.id==="motor");
 if(!changed&&recover.airborne&&issue?.level==="critical"){red=true;changed=true;changeAt=recover.thermal.time;recoverConfig.cooling=3;}
 if(changed&&recover.thermal.time>changeAt+2&&!issue)cleared=true;
}
assert(red&&changed&&cleared,"Starter must develop a real critical warning and recover to normal after speed/cooling changes");
assert(recover.success,"Adjusted starter must still land");
assert(recover.thermal.peak.motor>=60,"Historical violation must remain in debrief");
console.log("Live recovery: warning triggered and cleared with actual control changes; course completed.");

{
const directConfig={...STARTER},direct=startFlight(directConfig);let red=false,cleared=false,thermalCleared=false,switched=false,changeTime=0;
for(let i=0;i<12000&&!direct.done;i++){
 stepFlight(directConfig,direct,autopilot(directConfig,direct,24,1,switched?.30:.50),.025);
 const issues=assess(directConfig,direct,direct.lastPoint,"auto","direct");
 if(direct.direct&&issues.some(x=>x.id==="current"&&x.level==="critical"))red=true;
 if(direct.direct&&!switched&&direct.thermal.motor>=60){switched=true;changeTime=direct.thermal.time;directConfig.cooling=3;}
 if(switched&&direct.thermal.time>changeTime+2&&!issues.some(x=>x.id==="current"))cleared=true;
 if(switched&&direct.thermal.time>changeTime+2&&!issues.some(x=>x.id==="motor"))thermalCleared=true;
}
assert(red&&cleared&&thermalCleared&&direct.success,"Direct cruise throttle must induce and clear current/thermal warnings and still land");
console.log("Direct cruise power: electrical and thermal warning recovery passed; landing complete.");

}
