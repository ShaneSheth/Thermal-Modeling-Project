// Illustrative DBF-style course, not official field dimensions.
const R=150,Z=24;
export const runway={start:-40,end:190,half:16};
export const STAGES=["Departure","First 180° turn","Outbound straight","360° turn","Return straight","Second 180° turn","Approach & landing"];
const gates=[];
function gate(x,y,stage){gates.push({x,y,z:Z,r:23,stage});}
gate(300,0,0);
for(let i=1;i<=6;i++){const a=i*Math.PI/6;gate(300+R*Math.sin(a),R*(1-Math.cos(a)),1);}
gate(0,300,2);
for(let i=1;i<=12;i++){const a=i*Math.PI/6;gate(-R*Math.sin(a),300+R*(1-Math.cos(a)),3);}
gate(-300,300,4);
for(let i=1;i<=6;i++){const a=i*Math.PI/6;gate(-300-R*Math.sin(a),150+R*Math.cos(a),5);}
export const GATES=Object.freeze(gates);
export function stageIndex(s){return GATES[s.gate]?.stage??6;}
export function courseProgress(s){return STAGES[stageIndex(s)];}
export function drawCourseMap(s){
 const p=(x,y)=>[160+x*.29,184-y*.25];
 const route=[[0,0],...GATES.map(g=>[g.x,g.y]),[110,0]];
 const points=route.map(([x,y])=>p(x,y).join(",")).join(" ");
 const travelled=route.slice(0,Math.min(route.length,s.gate+1)).map(([x,y])=>p(x,y).join(",")).join(" ");
 const [x,y]=p(s.x,s.y),[a,b]=p(runway.start,0),[d]=p(runway.end,0);
 return '<svg viewBox="0 0 320 200" role="img" aria-label="Top-down DBF course and aircraft position"><rect width="320" height="200" rx="5" fill="#e7ebdc"/><path d="M15 40H305M15 80H305M15 120H305M15 160H305M40 10V190M80 10V190M120 10V190M160 10V190M200 10V190M240 10V190M280 10V190" stroke="#cbd3bf" stroke-width=".6"/><polyline points="'+points+'" fill="none" stroke="#8d9e85" stroke-width="2.5" stroke-dasharray="4 3" stroke-linejoin="round"/><polyline points="'+travelled+'" fill="none" stroke="#466945" stroke-width="3" stroke-linejoin="round"/><rect x="'+a+'" y="'+(b-4)+'" width="'+(d-a)+'" height="8" fill="#747b69"/><path d="M'+a+' '+b+'H'+d+'" stroke="#fffdf1" stroke-dasharray="4 3"/><g font-size="9" fill="#4c6047" text-anchor="middle"><text x="160" y="21">360°</text><text x="295" y="111">180°</text><text x="25" y="111">180°</text><text x="160" y="196">RUNWAY</text></g><g transform="translate('+Math.max(4,Math.min(316,x))+' '+Math.max(4,Math.min(196,y))+') rotate('+(-s.heading*180/Math.PI)+')"><path d="M9 0L-5 -5L-2 0L-5 5Z" fill="#b65c3c" stroke="#fffdf1" stroke-width="1"/></g></svg>';
}
