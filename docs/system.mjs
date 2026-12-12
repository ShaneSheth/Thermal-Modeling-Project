// Coupled teaching model. Hardware archetypes match the Python reference,
// not manufacturer ratings. All units SI except Wh and Ah.
export const MOTORS=[
 {name:"Low-KV motor",kv:320,r:.075,i0:1.2,max:55},
 {name:"Balanced motor",kv:450,r:.055,i0:1.6,max:65},
 {name:"High-KV motor",kv:600,r:.040,i0:2,max:75}
];
export const BATTERIES=[
 {name:"6S · 3.3 Ah",cells:6,ah:3.3,r:.024,max:65},
 {name:"8S · 3.3 Ah",cells:8,ah:3.3,r:.024,max:65},
 {name:"8S · 5 Ah",cells:8,ah:5,r:.018,max:90}
];
export const PROPS=[
 {name:"15 × 8 in",d:.381,pitch:.2032,ct:.105,cp:.050},
 {name:"17 × 8 in",d:.4318,pitch:.2032,ct:.110,cp:.054},
 {name:"18 × 10 in",d:.4572,pitch:.254,ct:.115,cp:.058}
];
export const ESCS=[{name:"Standard ESC",eta:.96,max:60},{name:"Efficient ESC",eta:.98,max:80},{name:"Low-loss ESC",eta:.99,max:100}];
export const DEFAULT=Object.freeze({motor:1,battery:1,prop:1,esc:1,ambient:25,cooling:1,health:1});
export const STARTER=Object.freeze({...DEFAULT,esc:0,prop:2,ambient:30,cooling:.6});
export const LIMITS={motor:60,esc:60,battery:60}; // classroom limits only
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function point(config,throttle,speed,soc=1){
 const m=MOTORS[config.motor],b=BATTERIES[config.battery],p=PROPS[config.prop],e=ESCS[config.esc],rho=1.18;
 if(!m||!b||!p||!e||!Number.isFinite(throttle)||!Number.isFinite(speed)||!Number.isFinite(soc))throw Error("Invalid propulsion inputs");
 throttle=clamp(throttle,0,1);speed=Math.max(0,speed);soc=clamp(soc,0,1);
 const ocv=b.cells*(3.3+.9*soc),kt=60/(2*Math.PI*m.kv);
 if(throttle===0||soc===0)return {rpm:0,torque:0,thrust:0,current:0,motorCurrent:0,voltage:ocv,ocv,input:0,shaft:0,motorHeat:0,escHeat:0,batteryHeat:0,motorEfficiency:0,propEfficiency:0,useful:0,warning:[]};
 function at(rpm){
  const omega=rpm*2*Math.PI/60,n=rpm/60,j=speed/Math.max(n*p.d,1e-9);
  const ct=p.ct*Math.max(0,1-j/1.10),cp=p.cp*(.72+.28*Math.max(0,1-j));
  const im=Math.max(0,(throttle*ocv-kt*omega)/(m.r+throttle**2*b.r/e.eta));
  const ib=throttle*im/e.eta,v=ocv-ib*b.r,torque=Math.max(0,kt*(im-m.i0));
  return {omega,n,im,ib,v,torque,load:cp*rho*n*n*p.d**5/(2*Math.PI),thrust:ct*rho*n*n*p.d**4};
 }
 let lo=0,hi=ocv*throttle*m.kv;
 for(let i=0;i<42;i++){const x=(lo+hi)/2,a=at(x);if(a.torque>a.load)lo=x;else hi=x;}
 const rpm=(lo+hi)/2,a=at(rpm),input=a.v*a.ib,shaft=a.torque*a.omega,motorIn=throttle*a.v*a.im;
 const useful=Math.min(shaft,a.thrust*speed),warning=[];
 if(a.im>m.max)warning.push("Motor current above example rating");
 if(a.ib>b.max)warning.push("Battery current above example rating");
 if(a.ib>e.max)warning.push("ESC current above example rating");
 if(a.v<b.cells*3.3)warning.push("Pack voltage below example threshold");
 return {rpm,torque:a.torque,thrust:a.thrust,current:a.ib,motorCurrent:a.im,voltage:a.v,ocv,input,shaft,motorHeat:Math.max(0,motorIn-shaft),escHeat:Math.max(0,input-motorIn),batteryHeat:a.ib*a.ib*b.r,motorEfficiency:motorIn?shaft/motorIn:0,propEfficiency:shaft?useful/shaft:0,useful,warning};
}
export function motorCurve(c,duty=.65,count=61){
 const m=MOTORS[c.motor],b=BATTERIES[c.battery],v=b.cells*4.2*duty,kt=60/(2*Math.PI*m.kv);
 return Array.from({length:count},(_,i)=>{const rpm=i/(count-1)*m.kv*v,current=Math.max(0,(v-rpm/m.kv)/m.r),torque=kt*Math.max(0,current-m.i0),power=torque*rpm*2*Math.PI/60;return {rpm,torque,power,current,eff:current&&v?power/(current*v):0};});
}
export function coolingH(speed,length){return .664*Math.sqrt(1.18*Math.max(0,speed)*length/1.85e-5)*.71**(1/3)*.026/length;}
export function thermalRates(c,state,p,v){return {motor:(p.motorHeat-coolingH(v,.067)*c.cooling*.0183*(state.motor-c.ambient))/(.595*600),esc:(p.escHeat-coolingH(v,.071)*c.cooling*.0065*(state.esc-c.ambient))/(.150*700),battery:(p.batteryHeat-5*.04236*(state.battery-c.ambient))/(1.04*1000)};}
export function newState(c,soc=1){return {time:0,soc,wh:0,motor:c.ambient,esc:c.ambient,battery:c.ambient,peak:{motor:c.ambient,esc:c.ambient,battery:c.ambient},warning:[]};}
export function advance(c,s,p,v,dt){
 const b=BATTERIES[c.battery];
 // Bound the duration at the depletion boundary rather than spend nonexistent energy.
 const powered=p.current>0?Math.min(dt,s.soc*b.ah*c.health*3600/p.current):dt;
 s.soc=clamp(s.soc-p.current*powered/(3600*b.ah*c.health),0,1);
 s.wh+=p.input*powered/3600;s.time+=dt;
 const props=[["motor",.595*600,.0183,coolingH(v,.067)*c.cooling,p.motorHeat],
 ["esc",.150*700,.0065,coolingH(v,.071)*c.cooling,p.escHeat],
 ["battery",1.04*1000,.04236,5,p.batteryHeat]];
 for(const [k,cap,area,h,q] of props){
   const kCool=h*area/cap,heat=q*powered/Math.max(dt,1e-9);
   s[k]=kCool>1e-9?c.ambient+heat/(h*area)+(s[k]-c.ambient-heat/(h*area))*Math.exp(-kCool*dt):s[k]+heat*dt/cap;
   s.peak[k]=Math.max(s.peak[k],s[k]);
 }
 s.warning=[...new Set([...s.warning,...p.warning])];
 return s;
}
export const PHASES=[
 {name:"Takeoff",seconds:12,speed:14,duty:.58},
 {name:"Climb",seconds:35,speed:20,duty:.55},
 {name:"Cruise",seconds:120,speed:24,duty:.50},
 {name:"Approach",seconds:35,speed:17,duty:.40}
];
export function mission(c,cruise=.50){
 const s=newState(c),rows=[{...s,peak:{...s.peak},speed:0,current:0,voltage:BATTERIES[c.battery].cells*4.2}],phases=[];
 for(const ph of PHASES){
  const start=s.wh,th=ph.name==="Cruise"?cruise:ph.duty;let thrust=0;
  for(let i=0;i<ph.seconds;i++){
   const p=point(c,th,ph.speed,s.soc);advance(c,s,p,ph.speed,1);thrust+=p.thrust;
   rows.push({...s,peak:{...s.peak},speed:ph.speed,current:p.current,voltage:p.voltage});
  }
  phases.push({...ph,duty:th,wh:s.wh-start,meanThrust:thrust/ph.seconds});
 }
 const p=point(c,cruise,24,Math.max(.2,s.soc));
 const reserveWh=Math.max(0,s.soc-.2)*BATTERIES[c.battery].ah*c.health*BATTERIES[c.battery].cells*3.75;
 const endurance=p.input>0?reserveWh/p.input*60:0;
 return {rows,phases,state:s,reserveWh,endurance};
}
