export const EXTENT=1500;
export const LANDMARKS={home:{x:-480,z:-790,label:'Solara Airfield'},city:{x:310,z:310,label:'Palm City'},harbor:{x:970,z:480,label:'Sunport'},mountain:{x:-730,z:660,label:'Pine Ridge'},desert:{x:690,z:-680,label:'Redstone Flats'},island:{x:1260,z:-930,label:'Beacon Isle'}};
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export function bump(x,z,cx,cz,sx,sz){return Math.exp(-(((x-cx)/sx)**2)-((z-cz)/sz)**2)}
export function groundHeight(x,z){
 const ang=Math.atan2(z/1130,x/1290),r=Math.hypot(x/1290,z/1130);
 const coast=1+.045*Math.sin(ang*5+.3)+.035*Math.cos(ang*9-1);
 let h=10+6*Math.sin(x*.006)*Math.cos(z*.005)+4*Math.sin(z*.011+x*.003)+148*bump(x,z,-750,650,310,340)+92*bump(x,z,-900,210,240,360)+38*bump(x,z,640,-680,380,190);
 // Flat, gently raised districts for roads, runway and landing zones.
 const flat=Math.max(bump(x,z,300,310,680,670),bump(x,z,-480,-790,340,390),bump(x,z,690,-680,270,240),bump(x,z,970,480,180,180));
 h=h*(1-smooth(.40,.75,flat))+7*smooth(.40,.75,flat);
 const urban=(1-smooth(760,800,Math.max(Math.abs(x-350)*1.9,Math.abs(z-350)*1.9)));h=h*(1-urban)+7*urban;
 const edge=smooth(.88,1.045,r/coast);
 h=h*(1-edge)-12*edge;
 const islet=Math.hypot((x-1260)/235,(z+930)/190);
 const airstrip=1-smooth(1,1.2,Math.max(Math.abs(x+480)/157,Math.abs(z+790)/230));
 return Math.max(h,26*(1-smooth(.13,.94,islet))-9,-10+17*airstrip);
}
