// SKYBOUND visual world. All environment meshes and textures are procedural.
// The displayed aircraft is a stylized game asset, not a scaled engineering CAD model.
import * as T from './vendor/three.module.min.js';
export {T};
import {createCanvasRenderer} from './canvas-renderer.js';
import {EXTENT,LANDMARKS,clamp,smooth,bump,groundHeight} from './terrain.js';
export {EXTENT,LANDMARKS,groundHeight};
export const obstacles=[];
function landColor(x,z,h){
 if(h<1)return new T.Color('#dbbf86');
 if(h<5)return new T.Color('#ffdc94');
 const dry=smooth(.13,.64,bump(x,z,700,-680,440,360));
 let c=new T.Color('#72ae42').lerp(new T.Color('#d48d4c'),dry);
 c.lerp(new T.Color('#2f7850'),smooth(42,102,h));
 c.lerp(new T.Color('#888679'),smooth(103,145,h));
 c.lerp(new T.Color('#e9e1d0'),smooth(146,175,h));
 return c.multiplyScalar(.91+.12*Math.sin(x*.036+z*.019)+.09*Math.cos(z*.045)+.045*Math.sin(x*.13-z*.17));
}
const mat=(color,roughness=.82,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const asphalt=mat('#444d53'),concrete=mat('#b1aaa0'),white=mat('#f9f2d7'),yellow=mat('#f8b842');
const commonBox=new T.BoxGeometry(1,1,1),commonSphere=new T.SphereGeometry(1,16,12);
function box(parent,w,h,d,x,y,z,m,shadow=true){const o=new T.Mesh(commonBox,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
function ball(parent,rx,ry,rz,x,y,z,m,shadow=true){const o=new T.Mesh(commonSphere,m);o.scale.set(rx,ry,rz);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
function cyl(parent,rt,rb,h,x,y,z,m,n=12){const o=new T.Mesh(new T.CylinderGeometry(rt,rb,h,n),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function beam(parent,a,b,r,m){const va=new T.Vector3(...a),vb=new T.Vector3(...b),v=vb.clone().sub(va),o=cyl(parent,r,r,v.length(),0,0,0,m,8);o.position.copy(va.add(vb).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o}
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function surface(parent,w,d,x,z,m,y=groundHeight(x,z)+.18){return box(parent,w,.32,d,x,y,z,m,false)}
function texture(draw,w=256,h=256){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function facade(base,windows,seed){
 const random=rng(seed);
 return new T.MeshStandardMaterial({map:texture((c,w,h)=>{
 c.fillStyle=base;c.fillRect(0,0,w,h);
 for(let row=0;row<8;row++)for(let col=0;col<5;col++){
  const x=7+col*50,y=6+row*32;
  c.fillStyle='rgba(10,28,40,.19)';c.fillRect(x-2,y-2,42,25);
  const gr=c.createLinearGradient(x,y,x+35,y+22);gr.addColorStop(0,windows);gr.addColorStop(1,random()>.86?'#e7c88d':'#2f5368');c.fillStyle=gr;c.fillRect(x,y,38,20);
  c.fillStyle='rgba(220,244,242,.36)';c.fillRect(x,y,2,20);c.fillRect(x+19,y,1,20);c.fillStyle='rgba(241,255,255,.16)';c.fillRect(x+3,y+2,12,3);
  c.fillStyle='rgba(250,246,228,.28)';c.fillRect(x-2,y+21,42,2);
 }
 c.fillStyle='rgba(39,54,52,.12)';for(let j=0;j<5;j++)c.fillRect(j*51,0,3,h)
 }),roughness:.59,metalness:.04});
}
function makeSky(scene){
 const sky=new T.Mesh(new T.SphereGeometry(4400,40,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color('#237dcc')},horizon:{value:new T.Color('#d7f0f5')},sun:{value:new T.Vector3(-.48,.72,.4).normalize()}},
 vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 vDir; uniform vec3 top; uniform vec3 horizon; uniform vec3 sun; void main(){vec3 d=normalize(vDir);float h=max(d.y,0.);vec3 col=mix(horizon,top,pow(h,.53));float s=pow(max(dot(d,sun),0.),30.);col+=vec3(1.,.71,.35)*s*.22;col=mix(col,vec3(1.,.96,.78),smoothstep(.9991,.9996,dot(d,sun)));gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
 }));sky.renderOrder=-10;scene.add(sky);
 const cloud=mat('#ffffff',1),shade=mat('#e1ecf1',1),random=rng(13);
 const cloudGroup=new T.Group();scene.add(cloudGroup);
 for(let i=0;i<28;i++){const a=random()*Math.PI*2,r=850+random()*1800,x=Math.cos(a)*r,z=Math.sin(a)*r,y=260+random()*190;
  for(let j=0;j<6;j++)ball(cloudGroup,60+random()*85,22+random()*27,39+random()*40,x+(j-2.5)*49,y+Math.sin(j*.9)*19,z+(random()-.5)*60,j===0?shade:cloud,false);
 }
 return cloudGroup;
}
function makeWater(scene){
 const material=new T.ShaderMaterial({uniforms:{time:{value:0},shallow:{value:new T.Color('#20b9ba')},deep:{value:new T.Color('#075e9f')},extent:{value:1400}},vertexShader:'varying vec3 vP; void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',fragmentShader:'varying vec3 vP;uniform float time;uniform vec3 shallow;uniform vec3 deep;uniform float extent;void main(){float r=length(vP.xz/vec2(1290.,1130.));float k=smoothstep(.9,1.85,r);vec3 c=mix(shallow,deep,k);float w=sin(vP.x*.043+vP.z*.016+time*.9)*sin(vP.z*.053-vP.x*.019-time*.65);float w2=sin(vP.x*.091+vP.z*.075-time*.7);c+=vec3(.08,.13,.13)*w*.18+vec3(.14,.18,.16)*pow(max(w*w2,0.),7.)*.6;float haze=smoothstep(1400.,3800.,distance(cameraPosition.xz,vP.xz));c=mix(c,vec3(.38,.66,.76),haze*.55);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 const o=new T.Mesh(new T.PlaneGeometry(10000,10000),material);o.rotation.x=-Math.PI/2;o.position.y=.1;scene.add(o);return material;
}
function makeTerrain(scene){
 const geo=new T.PlaneGeometry(3500,3500,210,210);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,colors=[];
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),h=groundHeight(x,z);p.setY(i,h);const c=landColor(x,z,h);colors.push(c.r,c.g,c.b)}
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 const o=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));o.receiveShadow=true;o.userData.terrain=true;scene.add(o);
}
const cityGrid={minX:-20,minZ:-10,step:105,count:7};
const buildingLayouts=[];
function makeCity(scene){
 const g=new T.Group();scene.add(g);const random=rng(821),facades=[facade('#b4b7b6','#91c9e0',2),facade('#ead6b2','#94b5bc',3),facade('#9c9aa0','#85bace',4),facade('#c67c5b','#c6d8d7',5),facade('#789da8','#a3e1f1',6),facade('#e7e3d1','#87bdd2',7)];
 const roofs=['#8b938f','#b1a496','#b0c1c3','#c7c5ad'].map(x=>mat(x));
 const sidewalk=mat('#d3c7af'),park=mat('#7da75b'),y=7.2;
 const {minX,minZ,step,count}=cityGrid;
 const len=count*step;
 surface(g,len+20,len+20,minX+len/2,minZ+len/2,sidewalk,y+.04);
 for(let i=0;i<=count;i++){const x=minX+i*step,z=minZ+i*step;surface(g,14,len+20,x,minZ+len/2,asphalt,y+.32);surface(g,len+20,14,minX+len/2,z,asphalt,y+.33);
  for(let j=0;j<count;j++)for(let k=0;k<5;k++){surface(g,.55,8,x,minZ+j*step+18+k*17,white,y+.54);surface(g,8,.55,minX+j*step+18+k*17,z,white,y+.55)}
 }
 for(let i=0;i<count;i++)for(let j=0;j<count;j++){
  const bx=minX+(i+.5)*step,bz=minZ+(j+.5)*step;
  if((i===3&&j===2)||(i===1&&j===4)||(i===5&&j===4)){
    surface(g,82,82,bx,bz,park,y+.27);
    surface(g,72,4,bx,bz,sidewalk,y+.51);surface(g,4,72,bx,bz,sidewalk,y+.51);
    for(let a of [-29,29])for(let b of [-29,29])treeAt(g,bx+a,bz+b,y+.55,1.1,random());
    if(i===3){cyl(g,13,13,1,bx,y+1,bz,concrete,24);cyl(g,11,11,.3,bx,y+1.8,bz,mat('#63c8cf'),24);cyl(g,2.7,4,8,bx,y+5,bz,white,12)}
    continue;
  }
  const center=Math.hypot(i-3,j-3)<2.4,n=center?2:3;
  for(let k=0;k<n;k++){
   const ox=(k===0?-21:k===1?21:0),oz=k===2?24:(center?0:-19);
   const w=25+random()*13,d=26+random()*18,h=(center?42+random()*72:12+random()*37);
   const x=bx+ox,z=bz+oz,m=facades[Math.floor(random()*facades.length)],roof=roofs[Math.floor(random()*roofs.length)];
   box(g,w,h,d,x,y+h/2,z,m);box(g,w+1.5,1.6,d+1.5,x,y+h+.8,z,roof);box(g,w*.33,3.5,d*.36,x+w*.18,y+h+3.1,z-d*.16,roof);
   if(h>80){cyl(g,.35,.5,8,x,y+h+7,z,white,8);ball(g,.8,.8,.8,x,y+h+11,z,mat('#ff563e',.4),false)}
   obstacles.push({x,z,w,d,top:y+h+2});buildingLayouts.push({x,z,w,d,h});
  }
  for(const k of [-1,1])treeAt(g,bx+k*37,bz-37,y+.5,.73,random());
 }
 // Small moving traffic, lamp posts and a continuous coastal boulevard.
 const cars=[],carMats=['#faad44','#ec6a50','#49a7c2','#eee8d8','#618685','#9d80bd'].map(c=>mat(c,.42));
 const dark=mat('#28424d',.35),black=mat('#273034');
 for(let i=0;i<28;i++){
  const car=new T.Group(),m=carMats[i%carMats.length];
  box(car,3,1.35,5.8,0,1,0,m);box(car,2.45,1.05,2.9,0,2,.1,dark);for(let a of [-1.4,1.4])for(let b of [-1.8,1.8]){const o=cyl(car,.47,.47,.34,a,.55,b,black,8);o.rotation.z=Math.PI/2}
  const lane=i%7,x=minX+lane*step+(i%2?3.6:-3.6);car.position.set(x,y+.5,minZ+random()*len);if(i%2)car.rotation.y=Math.PI;g.add(car);cars.push({mesh:car,dir:i%2?-1:1,speed:9+random()*7});
 }
 const pole=mat('#4a5659'),lamp=new T.MeshStandardMaterial({color:'#ffe9bc',emissive:'#ffe2aa',emissiveIntensity:.3});
 for(let i=0;i<count;i++)for(let j=0;j<count;j++){const x=minX+i*step+10,z=minZ+j*step+10;cyl(g,.24,.28,10,x,y+5,z,pole,8);beam(g,[x,y+9.7,z],[x+3,y+9.7,z],.22,pole);box(g,2.8,.5,1.2,x+3,y+9.5,z,lamp,false)}
 // Landmark observation tower and waterfront hotel.
 const towerX=340,towerZ=755,towerY=groundHeight(towerX,towerZ);
 cyl(g,4,6,68,towerX,towerY+34,towerZ,white,16);cyl(g,14,8,8,towerX,towerY+70,towerZ,mat('#4b8a98',.3,.25),20);cyl(g,16,16,1,towerX,towerY+75,towerZ,white,20);cyl(g,.4,.6,14,towerX,towerY+82,towerZ,yellow,8);obstacles.push({x:towerX,z:towerZ,w:28,d:28,top:towerY+89});
 return {cars,minZ,len};
}
const treeTrunk=mat('#8e6947'),treeLeaf=[mat('#3e7b51'),mat('#528e57'),mat('#79a75a'),mat('#326c51')];
function treeAt(g,x,z,y,scale=1,variant=0){
 const k=Math.floor(variant*4)%4,m=treeLeaf[k];
 cyl(g,.55*scale,.9*scale,6*scale,x,y+3*scale,z,treeTrunk,7);
 ball(g,4.8*scale,5.8*scale,4.4*scale,x,y+8.1*scale,z,m);
 ball(g,3.4*scale,3.7*scale,3.3*scale,x-2.4*scale,y+6.8*scale,z+1.8*scale,treeLeaf[(k+1)%4]);
}
function makeNature(scene){
 const r=rng(244),trees=[],rocks=[],palms=[];
 for(let i=0;i<1500;i++){
  const x=(r()-.5)*2640,z=(r()-.5)*2300,h=groundHeight(x,z);
  if(h<8||h>154||Math.abs(x+480)<290&&Math.abs(z+790)<380||x>-90&&x<790&&z>-80&&z<790||Math.abs(x-690)<240&&Math.abs(z+680)<240||Math.abs(x-970)<190&&Math.abs(z-480)<230)continue;
  if(bump(x,z,650,-650,440,390)>.35){if(r()<.3)rocks.push([x,h,z,2+r()*5]);continue}
  if(h<22&&r()<.4){palms.push([x,h,z,1+r()*.7]);continue}
  trees.push([x,h,z,.65+r()*1.3,r()]);
 }
 // Batched scenery keeps the open world responsive.
 const o=new T.Object3D();const tr=new T.InstancedMesh(new T.CylinderGeometry(.45,.8,6,7),treeTrunk,trees.length),le=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat('#ffffff'),trees.length);
 for(let i=0;i<trees.length;i++){const [x,y,z,s,v]=trees[i];o.position.set(x,y+3*s,z);o.rotation.set(0,0,0);o.scale.setScalar(s);o.updateMatrix();tr.setMatrixAt(i,o.matrix);o.position.set(x,y+8*s,z);o.rotation.y=v*6;o.scale.set(4.9*s,6.5*s*(y>90?1.24:1),4.6*s);o.updateMatrix();le.setMatrixAt(i,o.matrix);le.setColorAt(i,new T.Color(['#226a43','#398b42','#76af39','#2b7048'][Math.floor(v*4)]))}
 tr.castShadow=true;le.castShadow=true;le.receiveShadow=true;scene.add(tr,le);
 const ro=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat('#b6a28b'),rocks.length);for(let i=0;i<rocks.length;i++){const [x,y,z,s]=rocks[i];o.position.set(x,y+s*.25,z);o.scale.set(s,s*.6,s*.8);o.rotation.set(r(),r(),r());o.updateMatrix();ro.setMatrixAt(i,o.matrix)}scene.add(ro);
 const pg=new T.Group();scene.add(pg);const leaf=mat('#41874f'),trunk=mat('#ad8b5d');
 for(let i=0;i<Math.min(palms.length,90);i++){const [x,y,z,s]=palms[i];beam(pg,[x,y,z],[x+1.5*s,y+12*s,z],.55*s,trunk);for(let j=0;j<7;j++){const a=j*Math.PI*2/7;const l=ball(pg,4.3*s,.38*s,1.1*s,x+1.5*s+Math.cos(a)*3*s,y+11.8*s,z+Math.sin(a)*3*s,leaf,false);l.rotation.y=-a;l.rotation.z=-.16}}
}
function textTexture(str,background='#47545d',color='#f1e7c7'){
 return texture((c,w,h)=>{c.fillStyle=background;c.fillRect(0,0,w,h);c.strokeStyle='#fff7d173';c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);c.fillStyle=color;c.font='bold 38px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(str,w/2,h/2,w-18)},512,96);
}
function sign(g,str,w,h,x,y,z,rot=0){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:textTexture(str),side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.y=rot;g.add(m);return m}
function makeRoads(scene){
 const group=new T.Group();scene.add(group);
 const paths=[
 [[-480,-790],[-260,-550],[-190,-170],[0,100]],
 [[710,305],[825,360],[970,480]],
 [[-20,410],[-200,500],[-430,600],[-730,660]],
 [[500,-10],[565,-240],[610,-450],[690,-680]]
 ];
 for(const route of paths)for(let i=1;i<route.length;i++){
 const [ax,az]=route[i-1],[bx,bz]=route[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/15);
 for(let j=0;j<n;j++){const f=j/n,g=(j+1)/n,x1=ax+(bx-ax)*f,z1=az+(bz-az)*f,x2=ax+(bx-ax)*g,z2=az+(bz-az)*g;
 const y1=groundHeight(x1,z1)+.35,y2=groundHeight(x2,z2)+.35,dx=x2-x1,dy=y2-y1,dz=z2-z1,len=Math.hypot(dx,dy,dz);
 const o=box(group,9,.4,len+.7,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,asphalt,false);o.rotation.y=Math.atan2(dx,dz);o.rotateX(-Math.atan2(dy,Math.hypot(dx,dz)));
 if(j%2===0){const l=box(group,.55,.05,len*.55,o.position.x,o.position.y+.24,o.position.z,white,false);l.rotation.copy(o.rotation)}
 }
 }
}
function makeAirport(scene){
 const g=new T.Group();scene.add(g);const {x,z}=LANDMARKS.home,y=7.6;
 surface(g,280,430,x,z,mat('#8ea465'),y-.2);surface(g,32,360,x,z,asphalt,y+.3);surface(g,17,350,x+75,z,asphalt,y+.32);surface(g,110,18,x+38,z-145,asphalt,y+.32);surface(g,110,18,x+38,z+145,asphalt,y+.32);surface(g,115,120,x+138,z+50,concrete,y+.32);
 const paint=(w,d,xx,zz)=>box(g,w,.018,d,xx,y+.474,zz,white,false);
 for(let i=-150;i<=150;i+=24)paint(1.4,12,x,z+i);
 for(let k of [-1,1]){paint(.85,356,x+k*14,z);for(let i=0;i<7;i++)paint(2.1,13,x-11+i*3.7,z+k*162)}
 for(let i=0;i<3;i++){let xx=x+120+i*44,zz=z+90;box(g,37,14,43,xx,y+7,zz,mat(i===1?'#668c9b':'#c5c0ab'));box(g,38,2,45,xx,y+14.8,zz,mat('#566b72'));box(g,23,10,.6,xx,y+5.2,zz-21.8,mat('#354b55'));sign(g,'HANGAR '+(i+1),24,4,xx,y+12,zz-22.2,Math.PI)}
 cyl(g,5,6,25,x+118,y+12.5,z-82,concrete,12);box(g,16,6,16,x+118,y+28,z-82,mat('#56868e',.35));box(g,18,1.5,18,x+118,y+31.7,z-82,white);
 sign(g,'SOLARA AIR SERVICE',44,7,x+135,y+10,z+27,Math.PI);
 for(let i=0;i<10;i++){let zz=z-153+i*34;for(let a of [-17,17])ball(g,.6,.5,.6,x+a,y+.6,zz,new T.MeshBasicMaterial({color:'#a0ddff'}),false)}
}
function makeHarbor(scene){
 const g=new T.Group();scene.add(g);const x=LANDMARKS.harbor.x,z=LANDMARKS.harbor.z,y=8.5;
 surface(g,210,160,x,z,concrete,y);surface(g,130,33,x+110,z+48,concrete,y);surface(g,100,31,x+112,z-43,concrete,y);
 const containerM=['#c75a45','#efad45','#5a929d','#568677','#c6c5a3'].map(c=>mat(c)),steel=mat('#e7ad49'),dark=mat('#34434b');
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){let cx=x-68+i*29,cz=z-55+j*29;box(g,24,8,11,cx,y+4,cz,containerM[(i+j)%5]);if((i+j)%3===0)box(g,24,8,11,cx,y+12,cz,containerM[(i+j+2)%5])}
 for(let j=0;j<2;j++){const cx=x+48,cz=z-43+j*91;
  for(let k of [-9,9]){beam(g,[cx-12,y,cz+k],[cx-8,y+42,cz+k],1.6,steel);beam(g,[cx+13,y,cz+k],[cx+7,y+42,cz+k],1.6,steel)}
  box(g,75,3.5,4,cx+18,y+45,cz,steel);beam(g,[cx-8,y+43,cz],[cx+12,y+63,cz],1.2,steel);beam(g,[cx+12,y+63,cz],[cx+52,y+46,cz],.8,dark);beam(g,[cx+51,y+44,cz],[cx+51,y+15,cz],.35,dark);box(g,3,2,3,cx+51,y+14,cz,dark);
 }
 const ship=new T.Group();scene.add(ship);ship.position.set(x+160,1.3,z+48);box(ship,24,5,95,0,2,0,mat('#2e5a70'));box(ship,23,1,92,0,5,0,concrete);box(ship,14,11,16,0,11,-30,white);box(ship,15,3,18,0,17,-30,mat('#56869a'));for(let i=0;i<5;i++)box(ship,19,7,9,0,9,-12+i*11,containerM[i]);ship.rotation.y=Math.PI/2;
 sign(g,'SUNPORT / CARGO',57,7,x-36,y+15,z+76);
}
function makeOutposts(scene){
 const g=new T.Group();scene.add(g);const red=mat('#aa5742'),roof=mat('#775442'),tan=mat('#e1c59b'),solar=mat('#385b81',.38,.35);
 for(let j=0;j<2;j++){const l=j?LANDMARKS.desert:LANDMARKS.mountain,y=groundHeight(l.x,l.z);surface(g,80,74,l.x,l.z,concrete,y+.2);for(let i=-1;i<=1;i++){box(g,18,9,21,l.x+i*24,y+5,l.z-22,j?tan:red);const r=box(g,20,1.5,23,l.x+i*24,y+10,l.z-22,roof);r.rotation.z=.07}
  sign(g,j?'REDSTONE STATION':'PINE RIDGE DEPOT',40,6,l.x,y+10,l.z+36);
  for(let k=0;k<3;k++){let x=l.x-30+k*24,z=l.z+30;box(g,17,.5,12,x,y+3,z,solar).rotation.x=.32;beam(g,[x,y,z],[x,y+3,z],.5,concrete)}
  cyl(g,3,3,.35,l.x,y+.6,l.z,white,24);
 }
 const l=LANDMARKS.island,y=groundHeight(l.x,l.z);cyl(g,4,7,31,l.x,y+15,l.z,white,16);for(let i=0;i<3;i++)cyl(g,4.5-i*.15,4.6-i*.15,3,l.x,y+6+i*10,l.z,red,16);cyl(g,6,6,6,l.x,y+34,l.z,mat('#76c4cb',.25,.2),16);cyl(g,1,7,5,l.x,y+39,l.z,red,16);
}
// Coastal life beyond the job markers. Details are placed away from the runway
// and main delivery corridors. Animated objects are shared by both renderers.
function makeIslandLife(scene){
 const g=new T.Group();scene.add(g);const r=rng(713),cream=mat('#fff0ce'),wood=mat('#bd8950'),blue=mat('#207d9b',.5),red=mat('#d7653c'),green=mat('#558b43'),stone=mat('#bea985'),dark=mat('#375860'),sand=mat('#f1c583');
 const houses=[cream,stone,mat('#e6b87f'),mat('#edab96')];
 // A small terraced coastal village.
 for(let i=0;i<24;i++){
  const x=-1050+(i%6)*37,z=-430+Math.floor(i/6)*42,h=groundHeight(x,z);if(h<3||h>42)continue;
  const m=houses[i%4],w=13+r()*4,d=14+r()*4,height=7+r()*4;
  box(g,w,height,d,x,h+height/2,z,m);
  const roofA=box(g,w*.58,1.05,d+2,x-w*.22,h+height+1.1,z,red);roofA.rotation.z=.36;const roofB=box(g,w*.58,1.05,d+2,x+w*.22,h+height+1.1,z,red);roofB.rotation.z=-.36;
  for(const j of [-1,1])box(g,2.8,3,.18,x+j*w*.25,h+height*.62,z+d/2+.12,blue,false);
  box(g,2.2,3.8,.2,x,h+1.9,z+d/2+.14,wood,false);
  obstacles.push({x,z,w,d,top:h+height+2});
 }
 // Colorful crop fields and orchards, low to the ground.
 for(let i=0;i<5;i++)for(let j=0;j<10;j++){
  const x=-260+i*23,z=560+j*12,h=groundHeight(x,z);
  if(h<4||h>60)continue;
  surface(g,19,9,x,z,(i+j)%3?green:sand,h+.12);
 }
 // Offshore traffic with bright sails and wakes.
 const boats=[];
 for(let i=0;i<9;i++){
  const a=(i/9)*Math.PI*2+.13,rad=1510+(i%3)*130,x=Math.cos(a)*rad,z=Math.sin(a)*rad*.88;
  if(groundHeight(x,z)>0)continue;
  const boat=new T.Group();boat.userData.dynamic=true;scene.add(boat);boat.position.set(x,.65,z);boat.rotation.y=a+Math.PI/2;
  const hull=new T.Mesh(new T.CylinderGeometry(2.3,1.25,12,6),i%2?red:blue);hull.rotation.x=Math.PI/2;hull.scale.x=.72;hull.scale.z=.42;hull.position.y=.1;boat.add(hull);
  box(boat,3.1,.5,9,0,.6,0,cream,false);beam(boat,[0,.8,0],[0,10,0],.13,dark);
  const sail=new T.BufferGeometry();sail.setAttribute('position',new T.Float32BufferAttribute([0,9.7,0,0,1.3,0,0,1.3,-5.2],3));sail.computeVertexNormals();boat.add(new T.Mesh(sail,new T.MeshStandardMaterial({color:i%3?'#fff6dc':'#f6b846',side:T.DoubleSide,roughness:.8})));
  const wake=box(boat,2.8,.02,15,0,-.44,-12,new T.MeshBasicMaterial({color:'#c9f9f6',transparent:true,opacity:.30}),false);
  boats.push({mesh:boat,x,z,a,speed:1.3+r()});
 }
 // Distant island silhouettes provide a backdrop without expanding the playable map.
 for(let i=0;i<5;i++){
  const a=.48+i*1.21,rad=2550+(i%2)*390,x=Math.cos(a)*rad,z=Math.sin(a)*rad;
  ball(g,165+r()*100,33+r()*25,105+r()*80,x,-14,z,mat('#609b86'),false);
  ball(g,90+r()*80,48+r()*75,92+r()*65,x-35,-13,z+22,mat('#4e8b7d'),false);
 }
 return boats;
}
export const PAINTS=[{name:'Sunburst',body:'#f7ad38',wing:'#eee6d6',accent:'#294d68',canopy:'#234b64'},{name:'Ocean Racer',body:'#319bc5',wing:'#f2f1e6',accent:'#ffcb59',canopy:'#274b6d'},{name:'Crimson Ace',body:'#e95c4d',wing:'#f5e7d9',accent:'#28374e',canopy:'#3a4e62'},{name:'Pine Scout',body:'#74a05e',wing:'#f0dfb6',accent:'#254c43',canopy:'#2b5260'},{name:'Midnight',body:'#273a53',wing:'#74899d',accent:'#f4cc77',canopy:'#203449'},{name:'Aurora',body:'#b889e8',wing:'#f2e7fb',accent:'#35d5b6',canopy:'#4a557b'}];
function fuselageGeo(rings,n=28){
 const pos=[],idx=[];
 rings.forEach(([z,rx,ry,y])=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2;pos.push(Math.cos(a)*rx,y+Math.sin(a)*ry,z)}});
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,b,a+n,b,b+n,a+n)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
// Rounded NACA-inspired section instead of the old five-sided wing.
function wingGeo(stations){
 const pos=[],idx=[],n=28;
 for(const [x,z,chord,y,thick] of stations){
  for(let i=0;i<n;i++){const t=i/n*2*Math.PI,u=(1-Math.cos(t))/2;
   const yt=5*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u*u*u-.1036*u*u*u*u);
   pos.push(x,y+Math.sign(Math.sin(t))*yt*thick*2,z+chord*(.5-u));
  }
 }
 for(let j=0;j<stations.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,b,a+n,b,b+n,a+n)}
 for(let i=1;i<n-1;i++){idx.push(0,i+1,i);const j=(stations.length-1)*n;idx.push(j,j+i,j+i+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
// Geometry lettering stays visible in both WebGL and compatibility mode.
const LETTERS={
 A:[[0,0,.5,1],[.5,1,1,0],[.2,.43,.8,.43]],
 M:[[0,0,0,1],[0,1,.5,.45],[.5,.45,1,1],[1,1,1,0]],
 E:[[1,1,0,1],[0,1,0,0],[0,.5,.75,.5],[0,0,1,0]],
 '3':[[0,1,1,1],[1,1,1,0],[0,.5,1,.5],[0,0,1,0]],
 '1':[[.2,.77,.55,1],[.55,1,.55,0],[.15,0,.95,0]],
 '0':[[.15,0,.85,0],[.85,0,.99,.18],[.99,.18,.99,.82],[.99,.82,.85,1],[.85,1,.15,1],[.15,1,0,.82],[0,.82,0,.18],[0,.18,.15,0]]
};
function registration(g,text,origin,along,up,size,m){
 const a=new T.Vector3(...along),b=new T.Vector3(...up),o=new T.Vector3(...origin),width=size*.64,advance=size*.83;
 for(let i=0;i<text.length;i++)for(const [x1,y1,x2,y2] of LETTERS[text[i]]||[]){
  const pt=(x,y)=>o.clone().addScaledVector(a,(i-(text.length-1)/2)*advance+(x-.5)*width).addScaledVector(b,(y-.5)*size).toArray();
  beam(g,pt(x1,y1),pt(x2,y2),size*.052,m);
 }
}
// The upper-wing decal is a set of thin, tessellated paint strokes projected onto
// the airfoil surface. Local -X is reading-right when viewed along aircraft +Z.
function wingRegistration(g,stations,side,m){
 const letterSize=.35,spacing=letterSize*.83,width=letterSize*.64,positions=[],indices=[];
 function height(x,z){
  const a=Math.abs(x);let j=0;while(j<stations.length-2&&a>Math.abs(stations[j+1][0]))j++;
  const A=stations[j],B=stations[j+1],t=clamp((a-Math.abs(A[0]))/(Math.abs(B[0])-Math.abs(A[0])),0,1);
  const interp=k=>A[k]+(B[k]-A[k])*t,chord=interp(2),u=clamp(.5-(z-interp(1))/chord,0,1);
  const yt=5*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4);
  return interp(3)+yt*interp(4)*2+.032;
 }
 const txt='AME310';
 for(let i=0;i<txt.length;i++)for(const [x1,y1,x2,y2] of LETTERS[txt[i]]){
  const px=v=>side*2.17-((i-(txt.length-1)/2)*spacing+(v-.5)*width),pz=v=>-.13+(v-.5)*letterSize;
  const ax=px(x1),az=pz(y1),bx=px(x2),bz=pz(y2),dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),wx=-dz/len*.016,wz=dx/len*.016;
  const steps=Math.max(2,Math.ceil(len/.045)),start=positions.length/3;
  for(let k=0;k<=steps;k++){const f=k/steps,x=ax+dx*f,z=az+dz*f;for(const sign of [-1,1]){const xx=x+wx*sign,zz=z+wz*sign;positions.push(xx,height(xx,zz),zz)}if(k<steps){const j=start+k*2;indices.push(j,j+2,j+1,j+1,j+2,j+3)}}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
 const decal=new T.Mesh(geo,m);decal.material.side=T.DoubleSide;decal.castShadow=false;g.add(decal);
}
function aircraft(){
 const g=new T.Group(),body=mat('#f7ad38',.28,.24),wing=mat('#eee6d6',.37,.18),accent=mat('#294d68',.33,.18),glass=mat('#234b64',.19,.58),rubber=mat('#242b31'),metal=mat('#b9c9ca',.27,.76),dark=mat('#28353b',.55,.12);
 body.side=wing.side=accent.side=T.DoubleSide;
 const add=(geo,m)=>{const o=new T.Mesh(geo,m);o.castShadow=true;o.receiveShadow=true;g.add(o);return o};
 // Lengthened single-engine utility aircraft: tapered tail cone, sculpted cabin,
 // panelized glazing, a separate cowling, and tricycle landing gear.
 add(fuselageGeo([[-3.22,.035,.04,.16],[-2.92,.16,.16,.12],[-2.42,.26,.24,.08],[-1.65,.38,.37,.035],[-.95,.53,.60,.07],[-.48,.59,.66,.10],[.22,.61,.65,.085],[.93,.57,.54,.015],[1.48,.49,.46,-.025],[2.15,.44,.42,-.035],[2.40,.35,.35,-.025],[2.47,.05,.05,-.015]],40),body);
 // Cabin panels share one curved skin rather than intersecting the fuselage.
 // Separate indexed meshes keep the windows visible in compatibility graphics.
 const cabinRings=[[-1.52,.12,.06,.43],[-1.12,.34,.18,.59],[-1.04,.37,.205,.63],[-.39,.465,.28,.70],[-.31,.465,.28,.70],[.33,.445,.27,.68],[.42,.425,.25,.65],[1.02,.23,.13,.52],[1.17,.035,.025,.45]];
 const cabinPositions=[],solidIndices=[],glassIndices=[],n=48;
 cabinRings.forEach(([z,rx,ry,y])=>{for(let i=0;i<n;i++){const a=i/n*2*Math.PI;cabinPositions.push(Math.cos(a)*rx,y+Math.sin(a)*ry,z)}});
 for(let j=0;j<cabinRings.length-1;j++)for(let i=0;i<n;i++){
  const theta=(i+.5)*2*Math.PI/n,side=(theta>.10&&theta<1.09)||(theta>Math.PI-1.09&&theta<Math.PI-.10);
  const windshield=theta>.27&&theta<Math.PI-.27&&Math.abs(theta-Math.PI/2)>.085;
  const glazed=((j===2||j===4)&&side)||(j===6&&windshield);
  const a=j*n+i,b=j*n+(i+1)%n;(glazed?glassIndices:solidIndices).push(a,b,a+n,b,b+n,a+n);
 }
 const cabinMesh=(indices,m)=>{const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(cabinPositions,3));geo.setIndex(indices);geo.computeVertexNormals();add(geo,m)};
 glass.side=T.DoubleSide;cabinMesh(solidIndices,body);cabinMesh(glassIndices,glass);
 for(const side of [-1,1]){
  const x=side;
  beam(g,[x*.43,.49,-1.12],[x*.55,.47,.80],.016,accent);
  beam(g,[x*.59,.43,-.28],[x*.60,-.29,-.30],.009,dark);
  beam(g,[x*.56,.44,.50],[x*.56,-.29,.48],.009,dark);
  beam(g,[x*.60,-.29,-.30],[x*.56,-.29,.48],.009,dark);
  box(g,.022,.045,.15,x*.612,.24,-.20,metal,false);
  for(let j=0;j<4;j++)box(g,.024,.07,.12,x*.475,.03,1.32+j*.15,dark,false);
 }
 // A lower fuselage cheatline and narrow metallic firewall seam.
 add(fuselageGeo([[-2.75,.185,.09,.025],[-1.55,.402,.15,-.15],[-.75,.575,.17,-.22],[.25,.61,.16,-.18],[1.15,.54,.14,-.17],[1.82,.455,.12,-.16]],32),accent);
 for(let side of [-1,1]){
  const stations=[[side*.38,.05,1.93,-.03,.21],[side*1.5,-.05,1.85,.045,.19],[side*2.7,-.28,1.57,.12,.15],[side*3.65,-.46,1.22,.18,.11],[side*4.06,-.56,.89,.215,.07],[side*4.17,-.62,.56,.23,.045]];
  add(wingGeo(stations),wing);add(wingGeo([[side*3.70,-.47,1.20,.187,.116],[side*4.06,-.56,.90,.22,.076],[side*4.18,-.62,.57,.233,.047]]),accent);
  add(wingGeo([[side*.14,-2.66,.95,.24,.08],[side*1.42,-2.81,.62,.33,.052],[side*1.65,-2.88,.32,.35,.026]]),wing);
  beam(g,[side*.29,-.4,-.46],[side*.94,-.94,-.56],.055,metal);beam(g,[side*.23,-.46,-.15],[side*.94,-.94,-.56],.040,metal);
  const wheel=cyl(g,.29,.29,.19,side*.97,-.93,-.56,rubber,20);wheel.rotation.z=Math.PI/2;
  const hub=cyl(g,.15,.15,.2,side*.97,-.93,-.56,metal,12);hub.rotation.z=Math.PI/2;
  const brake=cyl(g,.10,.10,.065,side*1.08,-.93,-.56,dark,12);brake.rotation.z=Math.PI/2;
  const light=new T.MeshStandardMaterial({color:side>0?'#ff5749':'#73ff89',emissive:side>0?'#ff3020':'#27df60',emissiveIntensity:1});
  ball(g,.09,.055,.13,side*4.1,.27,-.28,light,false);
  // contrasting swept stripes follow the wings' outline.
  // Separate control-surface seams and leading-edge trim.
  beam(g,[side*1.25,.10,-.78],[side*2.65,.17,-.89],.013,dark);
  beam(g,[side*2.68,.17,-.88],[side*3.95,.25,-.90],.013,dark);
  beam(g,[side*2.68,.17,-.88],[side*2.68,.18,-1.04],.013,dark);
  beam(g,[side*1.25,.10,-.78],[side*1.25,.12,-.97],.013,dark);
  beam(g,[side*3.6,.25,-.68],[side*3.6,.25,-1.05],.014,dark);
  beam(g,[side*1.15,.095,.84],[side*3.57,.212,.14],.017,accent);
  // Registration mark painted onto the upper wing, readable from above.
  wingRegistration(g,stations,side,dark);
  for(let i=0;i<3;i++)box(g,.021,.08,.26,side*.53,.01,1.4-i*.22,dark,false);
 }
 // Vertical tail, rounded rudder and tail-wheel.
 
 // Tail stations use vertical axis: a custom side-profile extrusion.
 const shape=new T.Shape();shape.moveTo(-3.14,.22);shape.lineTo(-3.11,1.41);shape.quadraticCurveTo(-3.01,1.66,-2.77,1.59);shape.lineTo(-1.95,.25);shape.closePath();
 const fin=new T.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:true,bevelThickness:.045,bevelSize:.045,bevelSegments:2,steps:1});fin.rotateY(-Math.PI/2);fin.translate(.06,0,0);add(fin,accent);
 // Side registration below the cabin on a contrasting trim plate.
 for(const side of [-1,1]){
  const plate=box(g,.018,.235,1.47,side*.588,-.09,.18,accent,false);
  const regMat=mat('#f8f5e9',.75);
  registration(g,'AME310',[side*.602,-.09,.18],[0,0,-side],[0,1,0],.225,regMat);
 }
 const finReg=mat('#f8f5e9',.75);
 for(const side of [-1,1])registration(g,'AME310',[side*.117,.68,-2.76],[0,0,-side],[0,1,0],.11,finReg);
 beam(g,[0,1.47,-2.96],[0,.39,-2.88],.017,dark);
 beam(g,[0,.34,-3.16],[0,.34,-2.99],.03,metal);
 beam(g,[0,-.31,1.73],[0,-.99,1.54],.045,metal);beam(g,[0,-.37,1.95],[0,-.84,1.54],.025,metal);const tw=cyl(g,.22,.22,.14,0,-1.00,1.54,rubber,18);tw.rotation.z=Math.PI/2;const nh=cyl(g,.11,.11,.15,0,-1.00,1.54,metal,12);nh.rotation.z=Math.PI/2;
 const cowling=cyl(g,.45,.51,.32,0,-.025,2.20,body,36);cowling.rotation.x=Math.PI/2;ball(g,.32,.32,.44,0,-.015,2.52,metal);
 const prop=new T.Group();prop.position.z=2.53;g.add(prop);
 for(let i=0;i<2;i++){const sign=i===0?1:-1,blade=ball(prop,.105,.77,.048,sign*.075,sign*.77,0,dark);blade.rotation.z=.12;const tip=ball(prop,.077,.155,.049,sign*.16,sign*1.39,0,yellow,false);tip.rotation.z=.11}
 const disk=new T.Mesh(new T.CircleGeometry(1.58,48),new T.MeshBasicMaterial({color:'#f3f8e8',transparent:true,opacity:.1,depthWrite:false,side:T.DoubleSide}));disk.position.z=2.55;g.add(disk);disk.visible=false;
 const motorRing=cyl(g,.42,.42,.12,0,-.025,2.31,dark,32);motorRing.rotation.x=Math.PI/2;
 const inlet=ball(g,.24,.08,.06,0,-.26,2.39,dark,false);
 return {mesh:g,prop,disk,body,wing,accent,glass,cowling,inlet,motorRing,paint(i){const p=PAINTS[i]||PAINTS[0];body.color.set(p.body);wing.color.set(p.wing);accent.color.set(p.accent);glass.color.set(p.canopy).multiplyScalar(.78)},configure(c){prop.scale.setScalar(.87+c.prop*.13);disk.scale.setScalar(.87+c.prop*.13);cowling.scale.x=c.motor===2?1.1:c.motor===0?.92:1;inlet.scale.x=.24*(.7+c.cooling*.35)},spin(dt,rpm){prop.rotation.z+=dt*Math.min(42,Math.max(0,rpm*.018));disk.visible=rpm>1000;disk.material.opacity=Math.min(.18,rpm/28000);prop.visible=rpm<6000||Math.floor(prop.rotation.z*3)%2===0}};
}
function makeHangar(scene){
 scene.background=new T.Color('#182f3f');scene.fog=new T.Fog('#172b3b',25,80);
 const floorTex=texture((c,w,h)=>{c.fillStyle='#6d7c81';c.fillRect(0,0,w,h);c.strokeStyle='#3b4c56';c.lineWidth=3;c.strokeRect(0,0,w,h);const r=rng(8);for(let i=0;i<1000;i++){c.fillStyle=r()>.5?'#d9dcd80e':'#0a1c2a13';c.fillRect(r()*w,r()*h,2+r()*8,1+r()*2)}},128,128);floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(18,18);
 const floor=new T.Mesh(new T.PlaneGeometry(74,74),new T.MeshStandardMaterial({map:floorTex,roughness:.5,metalness:.2}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const steel=mat('#526673',.65,.24),wall=mat('#263d4c'),trim=mat('#899799',.45,.4),gold=mat('#dba83d'),glass=new T.MeshStandardMaterial({color:'#8abaca',emissive:'#4b91ad',emissiveIntensity:.36,roughness:.3}),light=new T.MeshBasicMaterial({color:'#fff0ce'});
 box(scene,52,15,.6,0,7.5,-21,wall);box(scene,.6,15,46,-26,7.5,0,wall);box(scene,.6,15,46,26,7.5,0,wall);box(scene,52,.5,46,0,15,0,wall);
 for(let i=-4;i<=4;i++){const x=i*6;box(scene,.8,15,1,x,7.5,-20.5,steel);for(let z of [-14,-2,10]){box(scene,51,.5,.65,0,12.5,z,steel);box(scene,.5,.4,43,x,13,0,trim)}}
 for(let i=-3;i<=3;i++){let x=i*6;box(scene,4.9,4,.22,x,9.4,-20.12,glass);box(scene,5.15,.24,.45,x,7.25,-20,trim);box(scene,5.15,.24,.45,x,11.55,-20,trim)}
 for(let i=0;i<5;i++){let z=-15+i*7;for(let x of [-16,16]){box(scene,.6,13,.65,x,6.5,z,steel);box(scene,8,.16,.65,x>0?9:-9,11.5,z,light,false)}}
 for(let i=-1;i<=1;i++){const x=i*12;const l=new T.SpotLight(i===0?'#fff0d2':'#a9d6ff',180,33,Math.PI/5,.66,1.35);l.position.set(x,12,4);l.target.position.set(x*.32,0,0);scene.add(l,l.target)}
 const platform=cyl(scene,7.1,7.3,.42,0,.22,0,mat('#344c58',.42,.45),80);platform.receiveShadow=true;
 const ring=new T.Mesh(new T.RingGeometry(6.7,6.8,80),new T.MeshBasicMaterial({color:'#f3bc52',side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.445;scene.add(ring);
 const mark=new T.Mesh(new T.PlaneGeometry(4.2,4.2),new T.MeshBasicMaterial({map:texture((c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle='#f1cb5a';c.lineWidth=8;c.beginPath();c.arc(w/2,h/2,w*.36,0,Math.PI*2);c.stroke();c.font='bold 125px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e6d9ab';c.fillText('A',w/2,h/2)},256,256),transparent:true,depthWrite:false}));mark.rotation.x=-Math.PI/2;mark.position.y=.445;scene.add(mark);
 for(let i=-3;i<=3;i++){box(scene,3.2,.025,.22,i*4,.03,-11,gold,false);box(scene,.22,.025,3.2,-11,.03,i*4,gold,false);box(scene,.22,.025,3.2,11,.03,i*4,gold,false)}
 for(let i=0;i<5;i++){let x=-20+i*8;box(scene,4,3.5,2.8,x,1.75,-17,mat(i%2?'#b16b42':'#4d6570'));for(let j=0;j<4;j++)box(scene,3.3,.12,.18,x,.5+j*.8,-15.5,trim,false)}
 for(let i=0;i<3;i++){box(scene,2,4,3,-20+i*2.6,2,11,steel);box(scene,2.05,.23,3.05,-20+i*2.6,4.15,11,gold)}
 sign(scene,'SOLARA  /  AERO WORKS',16,2,0,5.7,-20.05);
 for(let i=0;i<4;i++){const x=-9+i*6;box(scene,3.8,.2,1.1,x,11.4,4,light,false)}
 return platform;
}
function lighting(scene,hangar=false){
 const hemi=new T.HemisphereLight(hangar?'#c1e2f7':'#e4f5ff',hangar?'#41566a':'#82966c',hangar?1.95:2.2);scene.add(hemi);
 const sun=new T.DirectionalLight(hangar?'#ffdbac':'#fff0cd',hangar?3.3:3.05);sun.position.set(-200,350,130);sun.castShadow=true;sun.shadow.mapSize.set(hangar?1536:2048,hangar?1536:2048);const r=hangar?20:180;
 Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:hangar?100:950});sun.shadow.bias=-.0003;sun.shadow.normalBias=hangar?.035:.65;
 if(hangar)sun.position.set(-12,18,10);
 sun.shadow.camera.updateProjectionMatrix();scene.add(sun,sun.target);
 if(hangar){const rim=new T.DirectionalLight('#7dc7ff',2.4);rim.position.set(12,7,-11);scene.add(rim)}
 return sun;
}
// Combine repeated static geometry into draw-call-efficient instances.
function batchStatic(root,exclude=[]){
 root.updateMatrixWorld(true);const bins=new Map(),blocked=new Set(exclude);
 root.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||(o.geometry!==commonBox&&o.geometry!==commonSphere)||o.material.transparent)return;
  let ancestor=o;while(ancestor){if(blocked.has(ancestor))return;ancestor=ancestor.parent}
  const key=[o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow].join('|');
  if(!bins.has(key))bins.set(key,[]);bins.get(key).push(o);
 });
 for(const meshes of bins.values()){if(meshes.length<3)continue;const a=meshes[0],inst=new T.InstancedMesh(a.geometry,a.material,meshes.length);inst.castShadow=a.castShadow;inst.receiveShadow=a.receiveShadow;
  meshes.forEach((m,i)=>{inst.setMatrixAt(i,m.matrixWorld);m.removeFromParent()});inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();root.add(inst);
 }
}
export function createVisuals(host,test=false){
 let renderer;
 const forceCanvas=new URLSearchParams(location.search).get('graphics')==='compat';
 function createRenderer(compat=false){
  if(!compat){
   for(const opts of [{antialias:true,powerPreference:'high-performance'},{antialias:false,powerPreference:'default',failIfMajorPerformanceCaveat:false}]){
    try{
     const r=new T.WebGLRenderer({...opts,alpha:false,preserveDrawingBuffer:test});
     r.setPixelRatio(Math.min(devicePixelRatio,test?1:1.6));r.setSize(innerWidth,innerHeight);
     r.shadowMap.enabled=!test;r.shadowMap.type=T.PCFSoftShadowMap;r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02;
     document.body.dataset.renderer='webgl';return r;
    }catch(e){console.warn('WebGL setup unavailable:',e.message)}
   }
  }
  const r=createCanvasRenderer(T);r.setSize(innerWidth,innerHeight);
  document.body.dataset.renderer='canvas';return r;
 }
 renderer=createRenderer(forceCanvas);host.appendChild(renderer.domElement);
 const scene=new T.Scene();scene.fog=new T.FogExp2('#c9e5ee',.00025);const sun=lighting(scene);makeSky(scene);const water=makeWater(scene);makeTerrain(scene);makeRoads(scene);const city=makeCity(scene);makeNature(scene);makeAirport(scene);makeHarbor(scene);makeOutposts(scene);const boats=makeIslandLife(scene);batchStatic(scene,[...city.cars.map(c=>c.mesh),...boats.map(b=>b.mesh)]);
 const hangar=new T.Scene();lighting(hangar,true);makeHangar(hangar);batchStatic(hangar);
 const plane=aircraft(),garage=aircraft();scene.add(plane.mesh);hangar.add(garage.mesh);plane.mesh.userData.dynamic=true;garage.mesh.userData.dynamic=true;garage.mesh.position.y=1.77;for(const c of city.cars)c.mesh.userData.dynamic=true;
 // Load visible beneath the aircraft until release. The same crate follows
 // integrated fall state; a separate canopy unfolds and lines extend above it.
 const cargo=new T.Group();cargo.userData.dynamic=true;scene.add(cargo);cargo.visible=false;
 const crateMat=mat('#c69048'),strap=mat('#233b47'),chuteMat=mat('#ffbd41'),chuteWhite=mat('#fff6d9');
 box(cargo,1.45,1.10,1.45,0,0,0,crateMat);
 for(const x of [-.47,.47]){box(cargo,.12,1.14,1.5,x,0,0,strap);box(cargo,.15,.055,1.54,x,.59,0,strap)}
 const parachute=new T.Group();cargo.add(parachute);parachute.position.y=4.3;
 for(let j=0;j<10;j++){
  const canopy=new T.Mesh(new T.SphereGeometry(3.1,4,8,j*Math.PI/5,Math.PI/5,0,Math.PI/2+.12),j%2?chuteMat:chuteWhite);
  canopy.material.side=T.DoubleSide;canopy.scale.y=.56;parachute.add(canopy);
  const a=j*Math.PI/5;beam(parachute,[Math.cos(a)*3.05,-.15,Math.sin(a)*3.05],[0,-3.45,0],.034,strap);
 }
 const camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.25,7800);const hc=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,150);const pos=new T.Vector3(),focus=new T.Vector3(),fwd=new T.Vector3();let current='home',backgroundRendered=false,angle=.73,pitch=.32,zoom=17.5,drag=null,manualOrbit=0,lastSkin=-1,lastCfg='';
 const ringGroup=new T.Group();scene.add(ringGroup);ringGroup.userData.dynamic=true;const ringMat=new T.MeshBasicMaterial({color:'#ffe48b',transparent:true,opacity:.88});
 const ring=new T.Mesh(new T.TorusGeometry(24,1.25,9,64),ringMat),ringInner=new T.Mesh(new T.TorusGeometry(22,.35,6,64),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.7}));ringGroup.add(ring,ringInner);
 const markerBeam=new T.Mesh(new T.CylinderGeometry(2.0,6.0,85,12,1,true),new T.MeshBasicMaterial({color:'#ffc94e',transparent:true,opacity:.15,depthWrite:false,side:T.DoubleSide}));scene.add(markerBeam);markerBeam.userData.dynamic=true;ringGroup.visible=markerBeam.visible=false;
 let targetObj=null;
 function target(t){targetObj=t;if(t){ringGroup.position.set(t.x,t.y,t.z);ringGroup.visible=true;markerBeam.position.set(t.x,t.y-36,t.z);markerBeam.visible=t.kind==='drop';if(t.kind==='drop'){ringGroup.rotation.x=Math.PI/2;ringGroup.scale.setScalar(1.2)}else{ringGroup.rotation.set(0,0,0);ringGroup.scale.setScalar(1)}}else ringGroup.visible=markerBeam.visible=false}
 function resize(){backgroundRendered=false;renderer.setSize(innerWidth,innerHeight);camera.clearViewOffset();camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();hc.aspect=camera.aspect;hc.updateProjectionMatrix();if(current==='home')camera.setViewOffset(innerWidth,innerHeight,-innerWidth*(innerWidth>700?.19:.08),0,innerWidth,innerHeight)}
 addEventListener('resize',resize);
 function bindCanvas(canvas){
 canvas.addEventListener('pointerdown',e=>{if(current!=='hangar')return;drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);manualOrbit=Date.now()+7000});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;angle-=(e.clientX-drag.x)*.008;pitch=clamp(pitch+(e.clientY-drag.y)*.006,.10,.85);drag={x:e.clientX,y:e.clientY}});
 canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('wheel',e=>{if(current==='hangar'){e.preventDefault();zoom=clamp(zoom+e.deltaY*.012,11,28);manualOrbit=Date.now()+7000}},{passive:false});

  canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();if(document.body.dataset.renderer!=='webgl'||renderer.domElement!==canvas)return;
   console.warn('Graphics context lost; switching to compatibility graphics.');
   renderer=createRenderer(true);canvas.replaceWith(renderer.domElement);bindCanvas(renderer.domElement);resize();
  });
 }
 bindCanvas(renderer.domElement);
 function appearance(c,skin){const key=[c.motor,c.prop,c.cooling].join(',');if(skin!==lastSkin){plane.paint(skin);garage.paint(skin);lastSkin=skin}if(key!==lastCfg){plane.configure(c);garage.configure(c);lastCfg=key}}
 function switchScene(s){current=s;backgroundRendered=false;camera.clearViewOffset();if(s==='home'){const w=innerWidth,h=innerHeight;camera.setViewOffset(w,h,-w*(w>700?.19:.08),0,w,h)}if(s==='flight')camera.position.set(0,180,0);if(s!=='flight')target(null)}
 function update(dt,time,flight,cameraMode){
  if((current==='map'||current==='guide')&&backgroundRendered)return;
  if(current==='hangar'){
   if(Date.now()>manualOrbit)angle+=dt*.095;
   let d=zoom*(innerWidth<700?1.14:1);hc.position.set(Math.sin(angle)*Math.cos(pitch)*d,1.7+Math.sin(pitch)*d,Math.cos(angle)*Math.cos(pitch)*d);
   hc.lookAt(0,innerWidth<700?-.35:1.35,0);garage.spin(dt,0);renderer.render(hangar,hc);return;
  }
  water.uniforms.time.value=time;
  for(const b of boats){b.mesh.position.x=b.x+Math.sin(time*.024+b.a)*52;b.mesh.position.z=b.z+Math.cos(time*.024+b.a)*52;}
  cargo.visible=false;
  if(!test||current==='flight')for(const car of city.cars){car.mesh.position.z+=car.speed*car.dir*dt;if(car.mesh.position.z>city.minZ+city.len)car.mesh.position.z=city.minZ;if(car.mesh.position.z<city.minZ)car.mesh.position.z=city.minZ+city.len}
  if(current==='flight'&&flight){
   const s=flight;plane.mesh.position.set(s.x,s.y,s.z);plane.mesh.rotation.set(-s.pitch,s.heading,-s.bank,'YXZ');plane.spin(dt,s.point.rpm);
   fwd.set(Math.sin(s.heading),0,Math.cos(s.heading));
   if(s.phase==='drop'&&s.drop){
    const d=s.drop;plane.mesh.visible=true;cargo.visible=true;cargo.position.set(d.x,d.y,d.z);cargo.rotation.y=d.heading;
    parachute.visible=d.open>.02&&d.touchdown===null;parachute.scale.setScalar(Math.max(.03,d.open));parachute.position.y=.7+3.6*d.open;parachute.rotation.z=Math.sin(time*2)*.045;
    // Follow the center of the action in a side-on, widening shot as the crate descends.
    const separation=Math.hypot(s.x-d.x,s.z-d.z,s.y-d.y),wide=clamp(23+separation*.78,25,155);
    const mix=clamp(1-separation/165,.25,.54);
    focus.set(d.x+(s.x-d.x)*mix,d.y+(s.y-d.y)*mix+2,d.z+(s.z-d.z)*mix);
    pos.copy(focus).add(new T.Vector3(Math.cos(d.heading)*wide,wide*.40,-Math.sin(d.heading)*wide)).addScaledVector(fwd,-wide*.29);
    camera.position.copy(pos);camera.lookAt(focus);
   }else if(s.phase!=='flight'&&s.phase!=='parked'){
    plane.mesh.visible=true;pos.set(s.x,s.y+8,s.z).addScaledVector(fwd,-19).add(new T.Vector3(Math.cos(s.heading)*12,0,-Math.sin(s.heading)*12));
    camera.position.copy(pos);focus.set(s.x,s.y+.5,s.z).addScaledVector(fwd,8);camera.lookAt(focus);
   }else if(cameraMode==='cockpit'){plane.mesh.visible=false;camera.position.set(s.x,s.y+.92,s.z).addScaledVector(fwd,1.5);focus.set(s.x,s.y+Math.sin(s.pitch)*36,s.z).addScaledVector(fwd,48);camera.lookAt(focus)}
   else{plane.mesh.visible=true;const camDist=cameraMode==='wide'?30:18;pos.set(s.x,s.y+(cameraMode==='wide'?11:6.2),s.z).addScaledVector(fwd,-camDist);if(camera.position.distanceTo(pos)>95)camera.position.copy(pos);else camera.position.lerp(pos,1-Math.exp(-dt*5));focus.set(s.x,s.y-1.5,s.z).addScaledVector(fwd,14);camera.lookAt(focus)}
   ringGroup.visible=!!targetObj&&s.phase==='flight';markerBeam.visible=ringGroup.visible&&targetObj.kind==='drop';
   if(s.phase==='flight'&&targetObj?.kind==='drop'&&!s.done){cargo.visible=true;cargo.position.set(s.x,s.y-1.34,s.z);cargo.rotation.y=s.heading;parachute.visible=false;cargo.scale.setScalar(1)}else cargo.scale.setScalar(1);
   if(targetObj){ringGroup.rotation.y=targetObj.kind==='drop'?0:Math.atan2(s.x-targetObj.x,s.z-targetObj.z);ringMat.opacity=.76+.16*Math.sin(time*3)}
  }else{
   // Live rendered title scene, not a static splash picture.
   plane.mesh.visible=true;const a=.15*Math.sin(time*.16),x=210+Math.sin(time*.055)*34,z=130+Math.cos(time*.055)*28,y=138+Math.sin(time*.75)*2;
   plane.mesh.position.set(x,y,z);plane.mesh.rotation.set(-.04+Math.sin(time*.8)*.025,Math.PI+.22,-.16+Math.sin(time*.6)*.055,'YXZ');plane.spin(dt,3500);
   camera.position.set(x-8.2+Math.sin(a)*3,y+3.0,z-10.2);camera.lookAt(x,y-.6,z+4);
  }
  sun.target.position.copy(plane.mesh.position);sun.position.copy(plane.mesh.position).add(new T.Vector3(-210,340,120));sun.target.updateMatrixWorld();
  renderer.render(scene,camera);backgroundRendered=true;
 }
 function project(t){const v=new T.Vector3(t.x,t.y,t.z).project(camera);return {x:(v.x*.5+.5)*innerWidth,y:(-.5*v.y+.5)*innerHeight,visible:v.z>-1&&v.z<1&&Math.abs(v.x)<.93&&Math.abs(v.y)<.88}}
 return {get renderer(){return renderer},appearance,switchScene,update,target,project};
}
let mapBase=null;
const MAP_N=1000;
const mapX=x=>(1-x/EXTENT)/2,mapY=z=>(1-z/EXTENT)/2;
export {mapX,mapY};
function baseMap(){
 if(mapBase)return mapBase;
 const c=document.createElement('canvas');c.width=c.height=MAP_N;
 const ctx=c.getContext('2d'),img=ctx.createImageData(MAP_N,MAP_N),col=new T.Color();
 for(let j=0;j<MAP_N;j++)for(let i=0;i<MAP_N;i++){
  let x=(1-i/MAP_N*2)*EXTENT,z=(1-j/MAP_N*2)*EXTENT,h=groundHeight(x,z);
  if(h<.5){col.set('#276278');col.lerp(new T.Color('#6aafad'),smooth(-12,.5,h));col.convertLinearToSRGB()}
  else{col.copy(landColor(x,z,h));col.convertLinearToSRGB();if(h>8&&Math.abs(h%15)<1.1)col.multiplyScalar(.80)}
  const a=(j*MAP_N+i)*4;img.data[a]=clamp(col.r*255,0,255);img.data[a+1]=clamp(col.g*255,0,255);img.data[a+2]=clamp(col.b*255,0,255);img.data[a+3]=255;
 }
 ctx.putImageData(img,0,0);const px=x=>mapX(x)*MAP_N,py=z=>mapY(z)*MAP_N;
 const line=(pts,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();pts.forEach(([x,z],i)=>i?ctx.lineTo(px(x),py(z)):ctx.moveTo(px(x),py(z)));ctx.stroke()};
 for(let i=1;i<6;i++){const v=i*MAP_N/6;ctx.strokeStyle='#c6edf328';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(v,0);ctx.lineTo(v,MAP_N);ctx.moveTo(0,v);ctx.lineTo(MAP_N,v);ctx.stroke()}
 const roads=[[[-480,-790],[-260,-550],[-190,-170],[0,100],[310,310],[970,480]],[[310,310],[-200,500],[-730,660]],[[310,310],[520,-50],[690,-680]]];
 for(const r of roads){line(r,'#68694e',7);line(r,'#eadaba',4)}
 const {minX,minZ,step,count}=cityGrid;
 for(let i=0;i<=count;i++){line([[minX+i*step,minZ],[minX+i*step,minZ+count*step]],'#e7dfc6',3);line([[minX,minZ+i*step],[minX+count*step,minZ+i*step]],'#e7dfc6',3)}
 const rect=(x,z,w,d)=>ctx.fillRect(px(x+w/2),py(z+d/2),w/(2*EXTENT)*MAP_N,d/(2*EXTENT)*MAP_N);
 ctx.fillStyle='#6b7771';for(const b of buildingLayouts)rect(b.x,b.z,b.w,b.d);
 ctx.fillStyle='#394853';rect(-480,-790,32,360);ctx.setLineDash([5,4]);line([[-480,-950],[-480,-630]],'#f8f1d3',1.5);ctx.setLineDash([]);
 ctx.fillStyle='#a49e90';rect(970,480,210,160);rect(1080,531.5,130,33);
 mapBase=c;return c;
}
export function drawMap(canvas,route=[],state=null){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 if(!w||!h)return;ctx.clearRect(0,0,w,h);ctx.drawImage(baseMap(),0,0,w,h);
 const px=x=>mapX(x)*w,py=z=>mapY(z)*h,ratio=w/Math.max(1,canvas.clientWidth||w);
 if(route.length){
  const path=()=>{ctx.beginPath();ctx.moveTo(px(state?state.x:LANDMARKS.home.x),py(state?state.z:LANDMARKS.home.z));for(const p of route)ctx.lineTo(px(p.x),py(p.z));};
  path();ctx.strokeStyle='#122e38bf';ctx.lineWidth=state?3:5*ratio;ctx.stroke();path();ctx.strokeStyle='#ffdf85';ctx.lineWidth=state?1.5:2.6*ratio;ctx.setLineDash(state?[5,4]:[7*ratio,5*ratio]);ctx.stroke();ctx.setLineDash([]);
  for(let i=0;i<route.length;i++){const p=route[i];ctx.beginPath();ctx.arc(px(p.x),py(p.z),state?3:4.5*ratio,0,2*Math.PI);ctx.fillStyle=i===0?'#ffca58':'#fff5d7';ctx.fill();ctx.strokeStyle='#214d55';ctx.lineWidth=1.5*ratio;ctx.stroke()}
 }
 if(!state){
  const text=(str,x,z,dy=0,dx=0)=>{ctx.strokeText(str,px(x)+dx*ratio,py(z)+dy*ratio);ctx.fillText(str,px(x)+dx*ratio,py(z)+dy*ratio)};
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 '+(12*ratio)+'px Arial';ctx.strokeStyle='#163a40e9';ctx.lineWidth=3.8*ratio;ctx.fillStyle='#fff7dc';
  for(const [k,l] of Object.entries(LANDMARKS))text(l.label,l.x,l.z,k==='city'?-13:25,k==='island'?17:0);
  ctx.font='italic 700 '+(12*ratio)+'px Georgia';ctx.fillStyle='#d1f0ed';ctx.strokeStyle='#1e566990';text('Solara Bay',-1170,-260);text('Southern Sea',300,-1310);
  ctx.lineWidth=2*ratio;ctx.strokeStyle='#d3edeb';ctx.beginPath();ctx.moveTo(w*.07,h*.94);ctx.lineTo(w*.07+w/6,h*.94);ctx.stroke();ctx.font='700 '+(10*ratio)+'px Arial';ctx.fillText('500 m',w*.07+w/12,h*.94-8*ratio);
 }
 if(state){
  ctx.save();ctx.translate(px(state.x),py(state.z));ctx.rotate(-state.heading);const s=w/22;ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*.65,s*.75);ctx.lineTo(0,s*.38);ctx.lineTo(-s*.65,s*.75);ctx.closePath();ctx.fillStyle='#ffffff';ctx.strokeStyle='#183a4b';ctx.lineWidth=2.5;ctx.stroke();ctx.fill();ctx.restore()
 }
}
