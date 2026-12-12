// Synchronized educational cockpit: live instruments, not a separate flight model.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const deg=x=>x*180/Math.PI;
const specs=[
 {id:"airspeed",label:"AIRSPEED",unit:"m/s",max:40,ticks:[0,10,20,30,40],title:"Airspeed indicator",help:"Shows speed relative to the surrounding air. Pilots use it to maintain a safe speed, and engineers use airspeed to estimate drag, propeller loading and cooling airflow."},
 {id:"attitude",label:"ATTITUDE",unit:"",title:"Attitude indicator",help:"The horizon shows pitch (nose up/down) and bank (left/right tilt). Pilots use this instrument to know the aircraft's orientation even when the outside horizon is hard to see."},
 {id:"altitude",label:"ALTIMETER",unit:"m",max:100,ticks:[0,25,50,75,100],title:"Altimeter",help:"Shows altitude above the modeled ground. Real altimeters usually measure altitude relative to a pressure reference. Here it helps you climb to the checkpoint height and descend to land."},
 {id:"heading",label:"HEADING",unit:"°",max:360,ticks:[0,90,180,270],title:"Heading indicator",help:"Shows the direction the aircraft is pointing. 000° is the starting runway direction in this training world, and the value increases as the aircraft turns right."},
 {id:"vertical",label:"VERTICAL SPEED",unit:"m/s",min:-6,max:6,ticks:[-6,-3,0,3,6],title:"Vertical speed indicator",help:"Shows the rate of climb or descent. Positive means gaining altitude; negative means descending. Climbing generally needs additional energy to gain height."},
 {id:"rpm",label:"MOTOR RPM",unit:"rpm",max:15000,ticks:[0,5000,10000,15000],title:"Motor tachometer",help:"Shows how fast the motor and directly driven propeller turn. RPM changes with throttle, battery voltage, airspeed and propeller load. It is a useful measure of propulsion behavior."}
];
function tickAngle(s,v){return -130+260*(v-(s.min??0))/(s.max-(s.min??0));}
function dial(s){
 const tick=s.ticks.map(v=>{const a=tickAngle(s,v)*Math.PI/180,x=48+33*Math.sin(a),y=44-33*Math.cos(a),x2=48+28*Math.sin(a),y2=44-28*Math.cos(a);return '<path d="M'+x+' '+y+'L'+x2+' '+y2+'" stroke="#d0d5be" stroke-width="1.6"/>';}).join("");
 return '<svg viewBox="0 0 96 82" aria-hidden="true"><circle cx="48" cy="44" r="38" fill="#202922" stroke="#819181" stroke-width="2"/><path d="M19 65 A36 36 0 1 1 77 65" fill="none" stroke="#546b52" stroke-width="3"/>'+tick+'<g data-needle="'+s.id+'"><path d="M48 47V15" stroke="#f0cc85" stroke-width="2.6" stroke-linecap="round"/></g><circle cx="48" cy="44" r="3" fill="#d4d7c1"/><text x="48" y="68" text-anchor="middle" fill="#f3f1df" font-size="11" font-weight="600" data-reading="'+s.id+'">0</text></svg>';
}
function attitude(){
 return '<svg viewBox="0 0 96 82" aria-hidden="true"><defs><clipPath id="cockpit-horizon-clip"><circle cx="48" cy="42" r="36"/></clipPath></defs><circle cx="48" cy="42" r="38" fill="#202922" stroke="#819181" stroke-width="2"/><g clip-path="url(#cockpit-horizon-clip)"><g id="instrument-bank"><g id="instrument-pitch"><path d="M-70 -90H166V42H-70Z" fill="#a6baa1"/><path d="M-70 42H166V170H-70Z" fill="#977a57"/><path d="M-70 42H166" stroke="#f6f2dc" stroke-width="2"/><g stroke="#f6f2dc" stroke-width="1.4"><path d="M32 27H64M37 20H59M32 57H64M37 64H59"/></g></g></g></g><path d="M20 42H39L48 48L57 42H76" fill="none" stroke="#f5cc80" stroke-width="2.7"/><path d="M48 5L44 12H52Z" fill="#f5cc80"/><text x="48" y="72" text-anchor="middle" fill="#f3f1df" font-size="9" data-reading="attitude">LEVEL</text></svg>';
}
export function mountCockpit(root,title,help){
 root.innerHTML=specs.map(s=>'<button type="button" class="cockpit-gauge" data-instrument="'+s.id+'" aria-pressed="false" aria-label="'+s.title+' — learn about this instrument"><span>'+s.label+'</span>'+(s.id==="attitude"?attitude():dial(s))+'<small>'+s.unit+'</small></button>').join("");
 const readings=Object.fromEntries(specs.map(s=>[s.id,root.querySelector('[data-reading="'+s.id+'"]')]));
 const needles=Object.fromEntries(specs.filter(s=>s.id!=="attitude").map(s=>[s.id,root.querySelector('[data-needle="'+s.id+'"]')]));
 root.querySelectorAll("[data-instrument]").forEach(b=>b.addEventListener("click",()=>{const s=specs.find(x=>x.id===b.dataset.instrument);root.querySelectorAll("[data-instrument]").forEach(el=>el.setAttribute("aria-pressed",String(el===b)));title.textContent=s.title;help.textContent=s.help;}));
 return {update(s,p){
  const values={airspeed:s.speed,altitude:s.alt,heading:(deg(s.heading)%360+360)%360,vertical:s.verticalSpeed||0,rpm:p.rpm};
  for(const spec of specs){if(spec.id==="attitude")continue;const v=values[spec.id];needles[spec.id].setAttribute("transform","rotate("+tickAngle(spec,clamp(v,spec.min??0,spec.max))+" 48 44)");readings[spec.id].textContent=spec.id==="heading"?String(Math.round(v)%360).padStart(3,"0"):spec.id==="rpm"?String(Math.round(v)):v.toFixed(1);}
  root.querySelector("#instrument-bank").setAttribute("transform","rotate("+(-deg(s.bank||0))+" 48 42)");
  root.querySelector("#instrument-pitch").setAttribute("transform","translate(0 "+clamp(deg(s.pitch||0)*.9,-22,22)+")");
  readings.attitude.textContent=Math.abs(s.bank||0)<.035&&Math.abs(s.pitch||0)<.035?"LEVEL":Math.round(Math.abs(deg(s.bank||0)))+"° BANK";
 }};
}
