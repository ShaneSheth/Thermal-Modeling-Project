import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {staticPoint,batteryHeat} from "../docs/release-20261212-r2/physics.mjs";

assert.equal(batteryHeat(25),15);
assert.equal(batteryHeat(50),60);
assert.equal(batteryHeat(0),0);
assert.throws(()=>batteryHeat(-1),RangeError);
assert.throws(()=>staticPoint(1.01),RangeError);
assert.equal(staticPoint(0).thrust,0);
assert.equal(staticPoint(1,0).rpm,0);
const settings=[0,.15,.35,.5,.7,1];
let last=-1;
for(const t of settings){
 const p=staticPoint(t);
 assert(Object.values(p).every(Number.isFinite));
 assert(p.thrust>=last,"Static thrust should increase on this example operating curve");
 assert(p.current>=0 && p.shaftW>=0 && p.lossW>=0);
 last=p.thrust;
}
// Compare with the existing Python educational propulsion implementation.
const py=spawnSync("python",["-c",`import sys
sys.path.insert(0,"tests/reference")
import json
from propulsion import Choice,solve_point
rows=[]
for t in [0,.15,.35,.5,.7,1]:
 p=solve_point(Choice(),t,0.,1.)
 rows.append(dict(rpm=p.rpm,thrust=p.thrust_n,current=p.current_a,terminalV=p.terminal_v,shaftW=p.shaft_w))
print(json.dumps(rows))`],{encoding:"utf8"});
assert.equal(py.status,0,py.stderr);
const expected=JSON.parse(py.stdout);
for(const [i,t] of settings.entries()){
 const actual=staticPoint(t);
 for(const [k,v] of Object.entries(expected[i])){
  assert(Math.abs(actual[k]-v)<=Math.max(1e-5,Math.abs(v)*.0002),t+" throttle: "+k+" differs from reference "+v+" vs "+actual[k]);
 }
}
console.log("Physics checks passed: I²R, monotonic static thrust, six operating points agree with the Python reference.");
