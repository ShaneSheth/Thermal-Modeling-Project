// CPU-rendered perspective view for browsers where WebGL cannot start.
// Uses the same scene objects, camera, liveries, and mission positions as WebGL.
// Deliberately simplified materials, geometry and lighting to keep play responsive.
export function createCanvasRenderer(T){
 const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Canvas 2D is unavailable. Try another browser.');
 domElement.setAttribute('aria-label','Skybound compatibility 3D view');
 domElement.style.touchAction='none';
 const geometryCache=new WeakMap(),sceneCache=new WeakMap(),colorCache=new WeakMap();
 const lowSphere=new T.SphereGeometry(1,9,5),lowCloud=new T.SphereGeometry(1,12,7);
 const matrix=new T.Matrix4(),instance=new T.Matrix4(),color=new T.Color(),v=new T.Vector3(),camDirection=new T.Vector3();
 let width=1,height=1,lastTime=-Infinity,lastScene=null,projectionKey='';
 const near=.35,clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
 function setSize(w,h){const s=Math.min(1,960/Math.max(1,w),720/Math.max(1,h));width=Math.max(1,Math.round(w*s));height=Math.max(1,Math.round(h*s));domElement.width=width;domElement.height=height;lastTime=-Infinity}
 function materialRGB(m,override=null){
  color.copy(m.color||new T.Color('#ffffff'));
  if(override)color.multiply(override);
  color.convertLinearToSRGB();
  let c=[color.r*255,color.g*255,color.b*255];
  if(m.map){
   let sample=colorCache.get(m.map);
   if(!sample){
    const image=m.map.image;
    try{const d=document.createElement('canvas');d.width=d.height=8;const q=d.getContext('2d',{willReadFrequently:true});q.drawImage(image,0,0,8,8);const px=q.getImageData(0,0,8,8).data;let r=0,g=0,b=0;for(let i=0;i<px.length;i+=4){r+=px[i];g+=px[i+1];b+=px[i+2]}sample=[r/64,g/64,b/64]}catch{sample=[160,173,175]}
    colorCache.set(m.map,sample);
   }
   c=c.map((x,i)=>x*sample[i]/255);
  }
  return c;
 }
 function template(g,terrain=false){
  if(geometryCache.has(g))return geometryCache.get(g);
  const p=g.attributes.position,uv=g.attributes.uv,idx=g.index?.array,vc=g.attributes.color;
  let vertices=[],faces=[];
  function add(a,b,c){
   if(terrain&&p.getY(a)<.1&&p.getY(b)<.1&&p.getY(c)<.1)return;
   let rgb=null;
   if(vc){color.setRGB((vc.getX(a)+vc.getX(b)+vc.getX(c))/3,(vc.getY(a)+vc.getY(b)+vc.getY(c))/3,(vc.getZ(a)+vc.getZ(b)+vc.getZ(c))/3);color.convertLinearToSRGB();rgb=[color.r*255,color.g*255,color.b*255]}
   faces.push({a,b,c,rgb});
  }
  for(let i=0;i<p.count;i++)vertices.push([p.getX(i),terrain?Math.max(.12,p.getY(i)):p.getY(i),p.getZ(i)]);
  if(terrain&&g.parameters?.widthSegments){
   const n=g.parameters.widthSegments,m=g.parameters.heightSegments,step=Math.max(1,Math.ceil(n/65)),row=n+1;
   for(let y=0;y<m;y+=step)for(let x=0;x<n;x+=step){
    const xx=Math.min(n,x+step),yy=Math.min(m,y+step),a=y*row+x,b=yy*row+x,c=yy*row+xx,d=y*row+xx;add(a,b,d);add(b,c,d)
   }
   // Remap to only the retained coarse vertices.
   const used=new Map(),compact=[];
   for(const f of faces)for(const k of ['a','b','c']){const i=f[k];if(!used.has(i)){used.set(i,compact.length);compact.push(vertices[i])}f[k]=used.get(i)}vertices=compact;
  }else for(let i=0;i<(idx?.length||p.count);i+=3)add(idx?idx[i]:i,idx?idx[i+1]:i+1,idx?idx[i+2]:i+2);
  const out={vertices,faces,uv:terrain?null:uv};geometryCache.set(g,out);return out;
 }
 function descriptor(o,m,instColor=null,dynamic=false){
  const terrain=!!o.userData.terrain;
  let geo=o.geometry;
  if(!terrain&&geo.type==='SphereGeometry'&&geo.parameters.radius===1)geo=dynamic?lowCloud:lowSphere;
  if(geo.type==='IcosahedronGeometry'&&geo.parameters?.detail>0){
   // Keep the low-poly foliage mesh used by the original world.
  }
  if(!geo.boundingSphere)geo.computeBoundingSphere();
  const d={object:o,material:o.material,template:template(geo,terrain),terrain,dynamic,instColor,geo};
  function update(mat){
   const e=mat.elements,verts=d.template.vertices;
   d.world=verts.map(([x,y,z])=>[e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]]);
   v.copy(geo.boundingSphere.center).applyMatrix4(mat);d.center=[v.x,v.y,v.z];
   d.radius=geo.boundingSphere.radius*Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
   d.rgb=materialRGB(d.material,d.instColor);
  }
  d.update=update;update(m);return d;
 }
 function buildCache(scene){
  const stat=[],dyn=[];scene.updateMatrixWorld(true);
  scene.traverse(o=>{
   if(!o.isMesh||o.material?.isShaderMaterial||!o.geometry?.attributes?.position||Array.isArray(o.material))return;
   let dynamic=false,ancestor=o;while(ancestor){if(ancestor.userData.dynamic){dynamic=true;break}ancestor=ancestor.parent}
   if(o.isInstancedMesh){
    for(let i=0;i<o.count;i++){o.getMatrixAt(i,instance);matrix.multiplyMatrices(o.matrixWorld,instance);const ic=o.instanceColor?(o.getColorAt(i,color),color.clone()):null;stat.push(descriptor(o,matrix,ic,false))}
   }else(dynamic?dyn:stat).push(descriptor(o,o.matrixWorld,null,dynamic));
  });
  const out={stat,dyn};sceneCache.set(scene,out);return out;
 }
 function visible(o){while(o){if(!o.visible)return false;o=o.parent}return true}
 function path(p){ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);ctx.closePath()}
 function clipNear(points){const out=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],av=a[2]>=near,bv=b[2]>=near;if(av)out.push(a);if(av!==bv){const t=(near-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near])}}return out}
 function paintTexture(face){
  // Preserve the architectural window panels on the largest visible faces.
  if(!face.image||face.points.length!==3||!face.uv||face.area<150||face.area>width*height*.28)return;
  const im=face.image,iw=im.width,ih=im.height;
  if(!iw||!ih)return;
  const [a,b,c]=face.points,[u,v,w]=face.uv;
  const x1=u[0]*iw,y1=(1-u[1])*ih,x2=v[0]*iw,y2=(1-v[1])*ih,x3=w[0]*iw,y3=(1-w[1])*ih;
  const den=x1*(y2-y3)+x2*(y3-y1)+x3*(y1-y2);if(Math.abs(den)<1e-7)return;
  function solve(k){const p=a[k],q=b[k],r=c[k];return [(p*(y2-y3)+q*(y3-y1)+r*(y1-y2))/den,(p*(x3-x2)+q*(x1-x3)+r*(x2-x1))/den,(p*(x2*y3-x3*y2)+q*(x3*y1-x1*y3)+r*(x1*y2-x2*y1))/den]}
  const sx=solve(0),sy=solve(1);
  ctx.save();path(face.points);ctx.clip();ctx.transform(sx[0],sy[0],sx[1],sy[1],sx[2],sy[2]);ctx.globalAlpha=.72*(1-face.fog);try{ctx.drawImage(im,0,0)}catch{}ctx.restore();
 }
 function render(scene,camera){
  camera.updateMatrixWorld(true);const key=camera.projectionMatrix.elements.join(',');
  const now=performance.now();if(scene===lastScene&&key===projectionKey&&now-lastTime<39)return;
  lastTime=now;lastScene=scene;projectionKey=key;
  scene.updateMatrixWorld(true);
  const cache=sceneCache.get(scene)||buildCache(scene);
  for(const d of cache.dyn)if(visible(d.object))d.update(d.object.matrixWorld);
  const hangar=!!scene.background,me=camera.matrixWorldInverse.elements,pr=camera.projectionMatrix.elements;
  const cx=width/2,cy=height/2,fx=pr[0]*cx,fy=pr[5]*cy,ox=pr[8]*cx,oy=pr[9]*cy;
  const toView=([x,y,z])=>[me[0]*x+me[4]*y+me[8]*z+me[12],me[1]*x+me[5]*y+me[9]*z+me[13],-(me[2]*x+me[6]*y+me[10]*z+me[14])];
  const project=p=>[cx-ox+fx*p[0]/p[2],cy+oy-fy*p[1]/p[2]];
  const sky=ctx.createLinearGradient(0,0,0,height);sky.addColorStop(0,hangar?'#263d50':'#258cca');sky.addColorStop(.65,hangar?'#1b2e3d':'#bce8f0');sky.addColorStop(1,hangar?'#172734':'#e1efe9');ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  if(!hangar){
   camera.getWorldDirection(camDirection);const horizon=clamp(cy+oy+fy*camDirection.y/Math.max(.05,Math.hypot(camDirection.x,camDirection.z)),0,height);
   const sea=ctx.createLinearGradient(0,horizon,0,Math.max(horizon+1,height));sea.addColorStop(0,'#71c9d7');sea.addColorStop(1,'#147fa8');ctx.fillStyle=sea;ctx.fillRect(0,horizon,width,height-horizon);
  }
  const queue=[];
  for(const d of [...cache.stat,...cache.dyn]){
   if(!visible(d.object)||d.material.opacity===0)continue;
   const cp=toView(d.center),rad=d.radius,z=cp[2];
   if(z+rad<near||z-rad>camera.far)continue;
   if(z>rad+near){const sc=project(cp),rr=Math.max(fx,fy)*rad/Math.max(near,z-rad);if(sc[0]+rr<0||sc[0]-rr>width||sc[1]+rr<0||sc[1]-rr>height)continue;if(rr<.6&&!d.terrain)continue}
   const pv=d.world.map(toView),uv=d.template.uv;
   for(const f of d.template.faces){
    const a=pv[f.a],b=pv[f.b],c=pv[f.c],depth=(a[2]+b[2]+c[2])/3;
    if(Math.max(a[2],b[2],c[2])<near||depth>camera.far)continue;
    const clipped=a[2]>=near&&b[2]>=near&&c[2]>=near?[a,b,c]:clipNear([a,b,c]);if(clipped.length<3)continue;
    const p=clipped.map(project);
    if(p.every(q=>q[0]<0)||p.every(q=>q[0]>width)||p.every(q=>q[1]<0)||p.every(q=>q[1]>height))continue;
    const cross=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);
    if(Math.abs(cross)<.13||(cross>0&&d.material.side!==T.DoubleSide&&!d.terrain))continue;
    const aa=d.world[f.a],bb=d.world[f.b],cc=d.world[f.c],ux=bb[0]-aa[0],uy=bb[1]-aa[1],uz=bb[2]-aa[2],vx=cc[0]-aa[0],vy=cc[1]-aa[1],vz=cc[2]-aa[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,mag=Math.max(1e-9,Math.hypot(nx,ny,nz));
    let light=.72+.34*clamp((-.42*nx+.78*ny+.44*nz)/mag,-.65,1);
    if(d.terrain)light=.95+.11*clamp(ny/mag,-1,1);
    if(d.material.isMeshBasicMaterial)light=1;
    const fog=hangar?clamp((depth-32)/95,0,.6):clamp(1-Math.exp(-Math.max(0,depth-110)*.00029),0,.78),base=f.rgb||d.rgb,haze=hangar?[35,54,67]:[186,216,225],rgb=base.map((v,i)=>Math.round(clamp(v*light*(1-fog)+haze[i]*fog,0,255)));
    const face={points:p,depth,color:'rgb('+rgb.join(',')+')',opacity:d.material.transparent?d.material.opacity:1,area:Math.abs(cross)/2,fog};
    // Ground is drawn first; avoid distant terrain triangles covering nearby buildings.
    if(d.terrain)face.depth+=.4;
    if(d.material.map&&uv&&clipped.length===3&&clipped[0]===a&&clipped[1]===b&&clipped[2]===c&&geoTexturable(d)){face.image=d.material.map.image;face.uv=[f.a,f.b,f.c].map(i=>[uv.getX(i),uv.getY(i)])}
    queue.push(face);
   }
  }
  queue.sort((a,b)=>b.depth-a.depth);
  for(const f of queue){ctx.globalAlpha=f.opacity;ctx.fillStyle=f.color;path(f.points);ctx.fill();if(f.opacity===1){ctx.strokeStyle=f.color;ctx.lineWidth=.55;ctx.stroke()}paintTexture(f)}
  ctx.globalAlpha=1;
 }
 function geoTexturable(d){return d.material.map.image&&d.material.map.image.width>=96&&(d.geo.type==='BoxGeometry'||d.geo.type==='PlaneGeometry')&&d.material.map.repeat?.x<=1.01}
 return {domElement,setSize,render,dispose(){sceneCache.delete(lastScene)}};
}
