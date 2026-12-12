// Small dependency-free 3D scene renderer. All aircraft surfaces share one
// mirrored geometry; perspective projection is used for orbit and chase views.
const rad=Math.PI/180;
const plus=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
export const geometry={span:1.82,rootChord:.36,tipChord:.25,length:1.18,tailSpan:.70};
const stations=[[.105,.032,.031,0],[.15,.066,.06,0],[.24,.075,.075,0],[.47,.075,.075,0],[.61,.058,.06,.004],[.79,.035,.038,.010],[.99,.020,.023,.015],[1.15,.014,.015,.019],[1.18,.006,.009,.019]];
const palette={shell:"#e2e2cd",wing:"#faf5e5",tip:"#b65c3c",tail:"#e5e6d1",motor:"#ca8c59",battery:"#738b66",esc:"#7b8476",wires:"#ad5436",propeller:"#384b3a"};
function mesh(){
 const faces=[];
 const face=(v,c,part="",alpha=1)=>faces.push({v,c,part,alpha});
 function box(x,y,z,dx,dy,dz,color,part){
  const v=[[x,y,z],[x+dx,y,z],[x+dx,y+dy,z],[x,y+dy,z],[x,y,z+dz],[x+dx,y,z+dz],[x+dx,y+dy,z+dz],[x,y+dy,z+dz]];
  for(const [i,f] of [[0,[0,1,2,3]],[1,[4,7,6,5]],[2,[0,4,5,1]],[3,[1,5,6,2]],[4,[2,6,7,3]],[5,[3,7,4,0]]])face(f.map(k=>v[k]),color,part);
 }
 function cylinder(x0,x1,y,z,r,color,part,n=12){
  const rings=[x0,x1].map(x=>Array.from({length:n},(_,i)=>[x,y+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]));
  for(let i=0;i<n;i++)face([rings[0][i],rings[0][(i+1)%n],rings[1][(i+1)%n],rings[1][i]],color,part);
  face(rings[0].slice().reverse(),color,part);face(rings[1],color,part);
 }
 const rings=stations.map(([x,w,h,z])=>Array.from({length:18},(_,i)=>[x,w*Math.cos(i*2*Math.PI/18),z+h*Math.sin(i*2*Math.PI/18)]));
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<18;i++)face([rings[j][i],rings[j][(i+1)%18],rings[j+1][(i+1)%18],rings[j+1][i]],palette.shell,"shell");
 function wing(span,rootLE,tipLE,rootChord,tipChord,z,tz,color){
  for(const sign of [-1,1]){
   const tip=span/2*sign,a=[rootLE,0,z],b=[tipLE,tip,tz],c=[tipLE+tipChord,tip,tz],d=[rootLE+rootChord,0,z];
   const mix=(x,y,t)=>plus(x,mul(sub(y,x),t)),a2=mix(a,b,.84),d2=mix(d,c,.84);
   face([a,a2,d2,d],color);face([a2,b,c,d2],palette.tip);
   const low=v=>plus(v,[0,0,-.018]);
   face([a,a2,low(a2),low(a)],"#a7ad99");face([a2,b,low(b),low(a2)],"#95462e");face([b,c,low(c),low(b)],"#aa684e");face([d,d2,low(d2),low(d)],"#b3b9a5");face([d2,c,low(c),low(d2)],"#9a5c43");
   face([low(a),low(d),low(c),low(b)],"#c3c6b3");
  }
 }
 wing(1.82,.31,.365,.36,.25,.075,.097,palette.wing);
 wing(.70,.94,.99,.20,.15,.033,.04,palette.tail);
 face([[.94,0,.035],[1.035,0,.295],[1.135,0,.295],[1.18,0,.035]],palette.tail);
 face([[1.104,0,.295],[1.135,0,.295],[1.18,0,.035],[1.155,0,.035]],palette.tip);
 cylinder(.028,.105,0,0,.0305,palette.motor,"motor");
 cylinder(.001,.028,0,0,.009,"#6d7568","propeller");
 box(.298,-.023,-.048,.162,.046,.066,palette.battery,"battery");
 box(.214,-.023,-.083,.071,.046,.0315,palette.esc,"esc");
 // Power wires are narrow colored boxes in this model, not literal wire routing.
 box(.106,-.018,-.012,.112,.008,.008,palette.wires,"wires");
 box(.106,.010,-.019,.112,.008,.008,"#4e6050","wires");
 box(.279,-.018,-.045,.030,.008,.008,palette.wires,"wires");
 box(.279,.010,-.052,.030,.008,.008,"#4e6050","wires");
 for(const sign of [-1,1]){
  box(.387,sign*.10-.005,-.194,.009,.010,.14,"#747e6c");
  cylinder(.37,.405,sign*.11,-.204,.031,"#424c40","",12);
 }
 cylinder(1.085,1.115,0,-.057,.014,"#424c40","",12);
 return faces;
}
const baseMesh=mesh();
function rotor(angle=0,r=.2159){
 const blade=(s)=>[[.002,0,0],[.002,-.021*s,.043*s],[.002,-.018*s,r*s],[.002,.008*s,r*s],[.002,.025*s,.052*s]];
 return [-1,1].map(s=>({v:blade(s).map(([x,y,z])=>[x,y*Math.cos(angle)-z*Math.sin(angle),y*Math.sin(angle)+z*Math.cos(angle)]),c:palette.propeller,part:"propeller",alpha:1}));
}
export function airplaneFaces({angle=0,diameter=.4318,transparent=false,selected="",transform=v=>v}={}){
 const visible=baseMesh.filter(f=>transparent||!["battery","wires"].includes(f.part));
 return [...visible,...rotor(angle,diameter/2)].map(f=>{const structure=f.part==="shell"||!f.part;return {...f,v:f.v.map(transform),alpha:transparent&&structure?(f.part==="shell"?.24:.30):1,c:selected&&f.part===selected?"#e9a44c":transparent&&structure?"#b4c5aa":f.c};});
}
function camera(eye,target,width,height,fov=47,roll=0){
 const f=unit(sub(target,eye)),r0=unit(cross([0,0,1],f)),u0=cross(f,r0),r=plus(mul(r0,Math.cos(roll)),mul(u0,-Math.sin(roll))),u=plus(mul(r0,Math.sin(roll)),mul(u0,Math.cos(roll))),focal=height/2/Math.tan(fov*rad/2);
 return p=>{const d=sub(p,eye),z=dot(d,f);if(z<.08)return null;return [width/2+dot(d,r)*focal/z,height/2-dot(d,u)*focal/z,z];};
}
function polygon(ctx,pts,color,alpha=1,stroke=null){
 ctx.globalAlpha=alpha;ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.65;ctx.stroke();}ctx.globalAlpha=1;
}
function drawFaces(ctx,project,faces,outline=true){
 const list=[];
 for(const f of faces){const points=f.v.map(project);if(points.some(p=>!p))continue;list.push({...f,points,depth:points.reduce((sum,p)=>sum+p[2],0)/points.length});}
 list.sort((a,b)=>b.depth-a.depth);
 for(const f of list)polygon(ctx,f.points,f.c,f.alpha,outline?(f.alpha<.5?"#637b61bb":"#66715e55"):null);
 return list;
}
function fit(canvas){const w=Math.max(160,canvas.clientWidth||canvas.width),h=Math.max(120,canvas.clientHeight||canvas.height),d=Math.min(2,window.devicePixelRatio||1);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}const ctx=canvas.getContext("2d");ctx.setTransform(d,0,0,d,0,0);return {ctx,w,h};}
const inside=(p,verts)=>{let result=false;for(let i=0,j=verts.length-1;i<verts.length;j=i++){const a=verts[i],b=verts[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])result=!result;}return result;};
export function orbitViewer(canvas,{select=()=>{},getPart=()=>"",isTransparent=()=>true,diameter=()=>.4318}={}){
 let yaw=-.85,pitch=.55,hit=[],start=null,center=[.59,0,.02],distance=3.15,anim=0;
 const poses={battery:[[.379,0,-.012],1.04,-1.15,.46],esc:[[.25,0,-.065],.86,-1.32,-.12],motor:[[.07,0,0],.74,-2.2,.34],wires:[[.21,0,-.015],.93,-1.55,.38],propeller:[[.005,0,0],1.24,-2.7,.18]};
 function moveTo(part){const dest=poses[part]||[[.59,0,.02],3.15,-.85,.55],from=[center.slice(),distance,yaw,pitch];const version=++anim;const began=performance.now();const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;function tick(now){if(version!==anim)return;const t=reduce?1:Math.min(1,(now-began)/650),k=t*t*(3-2*t);center=from[0].map((v,i)=>v+(dest[0][i]-v)*k);distance=from[1]+(dest[1]-from[1])*k;yaw=from[2]+(dest[2]-from[2])*k;pitch=from[3]+(dest[3]-from[3])*k;render();if(t<1)requestAnimationFrame(tick);}requestAnimationFrame(tick);}
 function render(){
  if(!canvas.isConnected||canvas.offsetWidth===0)return;
  const {ctx,w,h}=fit(canvas);
  ctx.clearRect(0,0,w,h);ctx.fillStyle="#e7ebdc";ctx.fillRect(0,0,w,h);
  const eye=plus(center,[distance*Math.cos(pitch)*Math.cos(yaw),distance*Math.cos(pitch)*Math.sin(yaw),distance*Math.sin(pitch)]);
  const p=camera(eye,center,w,h,36);
  const grid=[];for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)grid.push({v:[[i*.35,j*.35,-.26],[(i+1)*.35,j*.35,-.26],[(i+1)*.35,(j+1)*.35,-.26],[i*.35,(j+1)*.35,-.26]],c:(i+j)%2?"#dce2d0":"#e1e6d5",alpha:1});
  drawFaces(ctx,p,grid,false);
  hit=drawFaces(ctx,p,airplaneFaces({transparent:isTransparent(),selected:getPart(),diameter:diameter()}));
  ctx.fillStyle="#52684d";ctx.font="12px system-ui";ctx.fillText("DRAG TO ROTATE · CLICK A PART",14,20);
 }
 const ro=new ResizeObserver(render);ro.observe(canvas);
 canvas.addEventListener("pointerdown",e=>{start={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener("pointermove",e=>{if(!start)return;anim++;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dx)+Math.abs(dy)>2)start.moved=true;yaw+=dx*.009;pitch=Math.max(-.22,Math.min(1.37,pitch+dy*.009));start.x=e.clientX;start.y=e.clientY;render();});
 canvas.addEventListener("pointerup",e=>{if(start&&!start.moved){const rect=canvas.getBoundingClientRect(),q=[e.clientX-rect.left,e.clientY-rect.top];const f=hit.slice().reverse().find(f=>f.part&&f.part!=="shell"&&inside(q,f.points));if(f)select(f.part);}start=null;render();});
 canvas.addEventListener("pointercancel",()=>{start=null;});
 canvas.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();yaw+=(e.key==="ArrowLeft"?-.16:e.key==="ArrowRight"?.16:0);pitch=Math.max(-.22,Math.min(1.37,pitch+(e.key==="ArrowUp"?.13:e.key==="ArrowDown"?-.13:0)));render();});
 return {render,focus:moveTo,reset(){moveTo("");}};
}
export const GATES=[{x:240,y:0,z:24,r:23},{x:470,y:64,z:34,r:27},{x:700,y:0,z:23,r:27}];
export const runway={start:820,end:1080,half:31};
export function renderFlight(canvas,s,diameter=.4318,{cockpit=false}={}){
 const {ctx,w,h}=fit(canvas),heading=s.heading||0,forward=[Math.cos(heading),Math.sin(heading),0],right=[-Math.sin(heading),Math.cos(heading),0],pos=[s.x,s.y,s.alt+.5];
 const eye=cockpit?plus(plus(pos,mul(forward,.15)),[0,0,.18]):plus(plus(pos,mul(forward,-7.5)),[0,0,3.1]);
 const target=cockpit?plus(plus(eye,mul(forward,24)),[0,0,24*Math.tan(s.pitch||0)]):plus(plus(pos,mul(forward,17)),[0,0,-.6]);
 const p=camera(eye,target,w,h,cockpit?70:55,cockpit?(s.bank||0):0);
 const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,"#dce6d7");sky.addColorStop(.55,"#eef0db");sky.addColorStop(1,"#9fae86");ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 // Horizon ridges in a softly shaded landscape, not flight data.
 ctx.fillStyle="#a5b69a";ctx.beginPath();ctx.moveTo(0,h*.51);
 for(let i=0;i<=20;i++)ctx.lineTo(i*w/20,h*(.41+.045*Math.sin(i*1.71+heading)+.026*Math.cos(i*2.9)));ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();
 const ground=[];const block=65,cx=Math.floor(s.x/block),cy=Math.floor(s.y/block);
 for(let i=cx-3;i<=cx+11;i++)for(let j=cy-8;j<=cy+8;j++){const x=i*block,y=j*block;ground.push({v:[[x,y,0],[x+block,y,0],[x+block,y+block,0],[x,y+block,0]],c:(i+j)%2?"#a6b58a":"#aebd91",alpha:1});}
 drawFaces(ctx,p,ground,false);
 const strip=(a,b)=>({v:[[a,-16,.015],[b,-16,.015],[b,16,.015],[a,16,.015]],c:"#777d6c",alpha:1});
 const surface=[];
 for(const [a,b] of [[-40,190],[runway.start,runway.end]]){
  for(let x=a;x<b;x+=10)surface.push(strip(x,Math.min(x+10,b)));
  for(let x=a+12;x<b-8;x+=20)surface.push({v:[[x,-.55,.03],[x+8,-.55,.03],[x+8,.55,.03],[x,.55,.03]],c:"#faf1da",alpha:1});
 }
 drawFaces(ctx,p,surface,false);
 // Deterministic sparse trees provide recognizable depth and motion cues.
 const trees=[];
 for(let i=cx-2;i<cx+10;i++)for(let j=-6;j<=6;j++){const x=i*65+13+((j*17)%19),y=j*65+25;if(Math.abs(y)<33)continue;
 const height=5+Math.abs((i*7+j*13)%6),base=p([x,y,0]),top=p([x,y,height]);if(!base||!top)continue;trees.push({base,top,depth:base[2]});}
 trees.sort((a,b)=>b.depth-a.depth);
 for(const {base,top} of trees){const r=Math.max(2,Math.min(19,Math.abs(base[1]-top[1])*.42));ctx.strokeStyle="#6e765a";ctx.lineWidth=Math.max(1,r*.18);ctx.beginPath();ctx.moveTo(base[0],base[1]);ctx.lineTo(top[0],top[1]);ctx.stroke();ctx.fillStyle="#627d5b";ctx.beginPath();ctx.ellipse(top[0],top[1]+r*.3,r*.75,r,0,0,2*Math.PI);ctx.fill();}
 GATES.forEach((g,i)=>{if(i<s.gate)return;const pts=Array.from({length:49},(_,k)=>p([g.x,g.y+g.r*Math.cos(k*2*Math.PI/48),g.z+g.r*Math.sin(k*2*Math.PI/48)]));if(pts.some(x=>!x))return;ctx.strokeStyle=i===s.gate?"#db8541":"#f7dfaa";ctx.lineWidth=i===s.gate?4:2;ctx.beginPath();pts.forEach((q,k)=>k?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.stroke();const q=p([g.x,g.y,g.z+g.r+6]);if(q){ctx.font="bold 13px system-ui";ctx.textAlign="center";ctx.fillStyle="#374b36";ctx.fillText("CHECKPOINT "+(i+1),q[0],q[1]);ctx.textAlign="left";}});
 // Use the same dimensioned aircraft mesh, with bank/pitch applied.
 const pitch=s.pitch||0,bank=-(s.bank||0); // positive right turn lowers right wing
 const transform=([x,y,z])=>{
   x-=.48;const yy=y*Math.cos(bank)-z*Math.sin(bank),zz=y*Math.sin(bank)+z*Math.cos(bank),aft=x*Math.cos(pitch)+zz*Math.sin(pitch),up=zz*Math.cos(pitch)-x*Math.sin(pitch);
   return plus(pos,plus(mul(forward,-aft),plus(mul(right,yy),[0,0,up])));
 };
 if(!cockpit)drawFaces(ctx,p,airplaneFaces({angle:s.rotor||0,diameter,transform}),true);
 else{
  // Fixed canopy framing and aircraft nose. The world moves with the pilot camera.
  ctx.fillStyle="#424a40";ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w*.045,0);ctx.lineTo(w*.15,h*.91);ctx.lineTo(w*.10,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(w,0);ctx.lineTo(w*.955,0);ctx.lineTo(w*.85,h*.91);ctx.lineTo(w*.90,h);ctx.lineTo(w,h);ctx.closePath();ctx.fill();
  ctx.fillStyle="#e5e3ce";ctx.beginPath();ctx.ellipse(w/2,h*1.12,w*.28,h*.31,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#b65c3c";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(w*.46,h*.87);ctx.lineTo(w*.54,h*.87);ctx.stroke();
  ctx.fillStyle="#39483a";ctx.fillRect(0,h*.95,w,h*.05);
  ctx.strokeStyle="#f7f5de";ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(w*.46,h*.5);ctx.lineTo(w*.49,h*.5);ctx.lineTo(w*.5,h*.52);ctx.lineTo(w*.51,h*.5);ctx.lineTo(w*.54,h*.5);ctx.stroke();
 }
 // Route pointer is available even if the ring is outside the camera view.
 const g=GATES[s.gate]||{x:(runway.start+runway.end)/2,y:0,z:0},dx=g.x-s.x,dy=g.y-s.y,rel=Math.atan2(dy,dx)-heading;
 const a=Math.atan2(Math.sin(rel),Math.cos(rel));const bx=w/2+Math.max(-w*.38,Math.min(w*.38,a*w*.27));
 ctx.fillStyle="#fffdf0";ctx.strokeStyle="#71826b";ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(bx-66,12,132,38,5);ctx.fill();ctx.stroke();ctx.fillStyle="#3f513d";ctx.font="bold 11px system-ui";ctx.textAlign="center";ctx.fillText((s.gate<GATES.length?"GATE "+(s.gate+1):"LANDING STRIP")+" · "+Math.round(Math.hypot(dx,dy))+" m",bx,28);ctx.font="11px system-ui";ctx.fillText(Math.abs(a)<.12?"straight ahead":a<0?"← steer left":"steer right →",bx,42);ctx.textAlign="left";
}
