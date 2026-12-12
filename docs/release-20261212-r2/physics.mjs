// Browser port of the static operating point for the illustrative balanced
// motor / 8S pack / 17×8 propeller in propulsion.py. No measured component data.
// At fixed duty the simple battery sag relationship has a closed-form solution.
export const EXAMPLE=Object.freeze({kv:450,motorR:.055,noLoadA:1.6,escEfficiency:.98,packR:.024,cells:8,diameter:.4318,ct:.110,cp:.054,rho:1.18});
export function staticPoint(throttle,soc=1){
  if(!Number.isFinite(throttle)||throttle<0||throttle>1||!Number.isFinite(soc)||soc<0||soc>1)throw new RangeError("throttle and SOC must be 0–1");
  const p=EXAMPLE,ocv=p.cells*(3.3+.9*soc),kt=60/(2*Math.PI*p.kv);
  if(throttle===0||soc===0)return {rpm:0,thrust:0,current:0,terminalV:ocv,shaftW:0,lossW:0};
  function at(rpm){
    const omega=rpm*2*Math.PI/60,n=rpm/60;
    const im=Math.max(0,(throttle*ocv-kt*omega)/(p.motorR+throttle**2*p.packR/p.escEfficiency));
    const ib=throttle*im/p.escEfficiency,vb=ocv-ib*p.packR;
    const motorTorque=Math.max(0,kt*(im-p.noLoadA));
    const propTorque=p.cp*p.rho*n**2*p.diameter**5/(2*Math.PI);
    return {motorTorque,propTorque,im,ib,vb,omega,n};
  }
  let lo=0,hi=ocv*throttle*p.kv;
  for(let i=0;i<55;i++){
    const mid=(lo+hi)/2,x=at(mid);
    if(x.motorTorque>x.propTorque)lo=mid;else hi=mid;
  }
  const rpm=(lo+hi)/2,x=at(rpm),shaftW=x.motorTorque*x.omega;
  return {rpm,thrust:p.ct*p.rho*x.n**2*p.diameter**4,current:x.ib,terminalV:x.vb,shaftW,lossW:Math.max(0,x.vb*x.ib-shaftW)};
}
export function batteryHeat(amps,resistance=.024){
  if(!Number.isFinite(amps)||amps<0||!Number.isFinite(resistance)||resistance<0)throw new RangeError("current and resistance must be finite and nonnegative");
  return amps*amps*resistance;
}
