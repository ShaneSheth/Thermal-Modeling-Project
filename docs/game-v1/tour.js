// First-run spotlight walkthrough. Uses the real, interactive screens so the
// locations shown are correct at different viewport sizes.
const steps=[
 ['home','#play','Welcome to Skybound','Fly jobs around Solara Island. Start here to pick a mission, or explore your aircraft first.'],
 ['home','.actions [data-screen=hangar]','Build your own aircraft','The Hangar lets you choose parts for thrust, battery range, cooling efficiency and your preferred paint.'],
 ['home','#home-guide','Your flight guide','Need a reminder? This page contains the full controls, flight rules, engineering notes and a replay of this tour.'],
 ['hangar','.parts-panel','Choose your loadout','Click a category, then an option. Motors, batteries, ESCs and propellers change electrical performance; cooling changes heat rejection. Liveries are cosmetic.'],
 ['hangar','.stats-panel','Compare your build','Check the performance and thermal ratings before departure. Engineering Diagnostics opens the original model and its temperature history.'],
 ['hangar','.bottom-bar [data-screen=map]','Ready for dispatch','Your build is saved automatically. Accept a job when you are happy with the configuration.'],
 ['map','.map-frame','Pick a destination','Click an island pin or use the mission list. The gold dashed line previews the selected route; every job has different objectives and weather.'],
 ['map','#mission-detail','Review and launch','Read the briefing, temperature, timer and engineering tip. Launch when ready. We will show you the flight controls next.'],
 ['flight','.hud-mission','Follow your objective','The top-left display shows your next goal and time. Gold markers guide you. Free flight has no timer or required destination.'],
 ['flight','#autopilot','Navigation assistance','Assist starts on and can follow checkpoint routes and automatically drop cargo. Press F or click Assist to toggle. Manual steering turns it off.'],
 ['flight','#flight-help','Take control','Hold A/D or left/right arrows to turn. W/S or up/down arrows climb and descend. Q/E change power. Touch users can hold the labeled on-screen buttons.'],
 ['flight','.top-controls','Cooling, views and pause','V opens the cooling vent. C changes camera view. Esc or P pauses. These actions are also available on the HUD buttons.'],
 ['flight','.system-hud','Fly smart','Watch battery charge and the three component temperatures. Ease off power or open the vent if it gets hot. Tap the information icon to see the engineering model.'],
 ['flight','.minimap','Find your route','Use the minimap and distance readout to reach the next target. For manual cargo jobs, press Space when the drop prompt appears. Midflight quizzes pause the action.']
];
export function makeTour({go,getScreen,onFinish}){
 const $=id=>document.getElementById(id),overlay=$('tour'),card=$('tour-card'),spot=$('tour-spot');
 let index=0,active=false,origin='home',raf=0;
 function target(){const sel=steps[index][1];let t=document.querySelector(sel);if(sel==='#flight-help'&&(!t||!t.getClientRects().length))t=document.querySelector('.touch-controls');return t}
 function place(){
  if(!active)return;const t=target();if(!t)return;
  const r=t.getBoundingClientRect(),pad=7,W=innerWidth,H=innerHeight;
  const left=Math.max(4,r.left-pad),top=Math.max(4,r.top-pad),right=Math.min(W-4,r.right+pad),bottom=Math.min(H-4,r.bottom+pad);
  if(right<=left||bottom<=top){spot.style.visibility='hidden';return}
  spot.style.visibility='visible';Object.assign(spot.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
  const cw=card.offsetWidth,ch=card.offsetHeight,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const candidates=[
   {x:right+16,y:clamp(top,12,H-ch-12),space:W-right-16,need:cw},
   {x:left-cw-16,y:clamp(top,12,H-ch-12),space:left-16,need:cw},
   {x:clamp((left+right-cw)/2,12,W-cw-12),y:bottom+16,space:H-bottom-16,need:ch},
   {x:clamp((left+right-cw)/2,12,W-cw-12),y:top-ch-16,space:top-16,need:ch}
  ];
  const p=candidates.find(p=>p.space>=p.need+12)||{x:clamp((W-cw)/2,12,W-cw-12),y:top<H/2?H-ch-12:12};
  card.style.left=clamp(p.x,12,W-cw-12)+'px';card.style.top=clamp(p.y,12,H-ch-12)+'px';
 }
 function track(){if(!active)return;place();raf=requestAnimationFrame(track)}
 function render(){
  const [screen,,title,copy]=steps[index];if(getScreen()!==screen)go(screen);
  $('tour-count').textContent='PILOT ORIENTATION · '+(index+1)+' / '+steps.length;
  $('tour-title').textContent=title;$('tour-copy').textContent=copy;
  $('tour-back').disabled=index===0;$('tour-next').innerHTML=index===steps.length-1?'Finish tour <span>✓</span>':'Next <span>→</span>';
  overlay.hidden=false;
  requestAnimationFrame(()=>{const t=target();if(t)t.scrollIntoView({block:'nearest',inline:'nearest'});place();$('tour-next').focus({preventScroll:true})});
 }
 function start(){if(active)return;origin=getScreen();index=0;active=true;render();track()}
 function finish(){if(!active)return;active=false;cancelAnimationFrame(raf);overlay.hidden=true;onFinish(origin);}
 $('tour-next').addEventListener('click',()=>{if(index===steps.length-1)finish();else{index++;render()}});
 $('tour-back').addEventListener('click',()=>{if(index>0){index--;render()}});
 $('tour-skip').addEventListener('click',finish);
 addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish()}else if(e.key==='Tab'){const buttons=[...card.querySelectorAll('button:not([disabled])')],i=buttons.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();buttons.at(-1).focus()}else if(!e.shiftKey&&(i<0||i===buttons.length-1)){e.preventDefault();buttons[0].focus()}}},true);
 return {start,finish,get active(){return active}};
}
