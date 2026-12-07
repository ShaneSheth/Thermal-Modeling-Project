"""Standalone SVG cutaway with schematic airflow and live temperature shading."""
from dataclasses import dataclass
import json
import numpy as np
from thermal_model import Run


@dataclass(frozen=True)
class MissionPlayback:
    """Trusted mission UI markup and script mounted around the aircraft.

    The markup supplies play, clock, timeline, speed, and rate controls by ID.
    The script can seek through window.thermalPlayback and subscribe to
    thermal:frame events on document.
    """

    before_aircraft: str = ''
    after_aircraft: str = ''
    css: str = ''
    script: str = ''
    payload: dict[str, object] | None = None
    initial_time: float = 0
    autoplay: bool = False
    storage_key: str | None = None
    run_id: str | None = None


def _script_data(data: object) -> str:
    return json.dumps(data,separators=(',',':')).replace('<',r'\u003c')


def aircraft_html(run: Run, *, mission: MissionPlayback | None = None) -> str:
    """Render the cutaway alone or mount mission controls around the same SVG."""
    series={
        'time':run.time,'motor':run.motor,'esc':run.esc,
        'battery':run.battery,'speed':run.velocity,
    }
    if mission is None:
        ids=np.unique(np.linspace(0,len(run.time)-1,min(len(run.time),600)).astype(int))
        data={name:np.round(values[ids],2).tolist() for name,values in series.items()}
    else:
        data={name:values.tolist() for name,values in series.items()}
    data['limits']={name:run.p['limits'][name] for name in ('motor','esc','battery')}
    data['ambient']=run.ambient
    config=None if mission is None else {
        'initialTime':mission.initial_time,
        'autoplay':mission.autoplay,
        'storageKey':mission.storage_key,
        'runId':mission.run_id,
    }
    template=r'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><style>
:root {color-scheme: dark;} *{box-sizing:border-box;} body{margin:0; color:#eaf4fa;font:14px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:transparent}
.stage{position:relative;overflow:hidden;border-radius:20px;border:1px solid #25384a;background:radial-gradient(ellipse at 38% 45%,#203448 0%,#0e1a29 49%,#0b1420 100%);}
.stage:before{content:'';position:absolute;inset:0;background-image:linear-gradient(#9abbcd06 1px,transparent 1px),linear-gradient(90deg,#9abbcd06 1px,transparent 1px);background-size:32px 32px;pointer-events:none}
#aircraft{display:block;width:100%;height:auto;max-height:505px}
.airframe{stroke:#a1b7c3;stroke-width:1.35;stroke-linejoin:round}.detail{fill:none;stroke:#a8c0cd;stroke-opacity:.44;stroke-width:1.15;stroke-linecap:round;stroke-linejoin:round}
.comp{transition:fill .12s linear;stroke:#e3edf1;stroke-opacity:.5;stroke-width:1.1}
.inspect-hit{cursor:pointer;pointer-events:all}.inspect-hit:hover{filter:brightness(1.25)}.inspect-hit:focus{outline:3px solid #f6c16b;outline-offset:4px}
.inspector{display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap;border-top:1px solid #31516a;border-bottom:1px solid #31516a;background:#132b3d;padding:13px 20px;min-height:91px}
.inspector .intro{max-width:175px;color:#78dce7;letter-spacing:.09em;font:700 11px monospace}
.inspector .details{flex:1;min-width:250px}.inspector strong{font-size:15px}.inspector p{margin:4px 0;color:#c5d8e4;line-height:1.45}
.inspector small{color:#91b3c5}.xray-control{border:1px solid #477d90;background:#163a4d;color:#d9f4f5;border-radius:7px;padding:8px;cursor:pointer}

.leader{fill:none;stroke:#b2ccda;stroke-opacity:.69;stroke-width:1.15;stroke-linejoin:round;stroke-linecap:round}.anchor{fill:#d6e6ed;stroke:#223747;stroke-width:1.25}
.readout text{paint-order:stroke;stroke:#101e2d;stroke-width:3.5;stroke-linejoin:round}.componentText{fill:#afc9d7;font-weight:690;font-size:15px;letter-spacing:1.7px}.temp{fill:#f4f9fb;font-size:24px;font-weight:730;font-variant-numeric:tabular-nums}
.flow-guide{fill:none;stroke:#7ad9e7;stroke-width:1;opacity:.17}.flow-guide.outer{opacity:.10}
.flow-arrow{fill:none;stroke:#a5edf4;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.86}.flow-arrow.outer{opacity:.6}
@media(max-width:670px){.flow-arrow{stroke-width:2}}
@media(max-width:670px){.readout{transform:scale(1.45)}}
@media(max-width:465px){.readout{transform:scale(1.95)}}
.hud{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 20px 16px;border-top:1px solid #203446;background:#101d2b}
.play{border:0;border-radius:9px;padding:10px 19px;color:#071522;font-weight:750;background:#4cd7e5;cursor:pointer}.play:hover{background:#88e5ee}
input[type=range]{accent-color:#4cd7e5;flex:1;min-width:100px;cursor:pointer}.hud label{font-size:12px;color:#a4b9ca}.pill{display:inline-block;background:#203a48;border:1px solid #345767;border-radius:20px;padding:7px 11px;color:#afe6ee;font-size:12px;font-weight:700}
.note{padding:0 20px 15px;background:#101d2b;color:#91a6b8;font-size:11px}
.mission-playback .comp{transition:none}
MISSION_CSS
</style></head><bodyMISSION_BODY>
<div class="stageMISSION_STAGE">
MISSION_BEFORE
<svg id="aircraft" viewBox="0 0 1180 488" role="img" aria-label="Forward fuselage cutaway in side profile, showing the nose motor, internal battery, partly exposed ESC, and illustrative airflow arrows">
<defs>
  <linearGradient id="skin" x2="0" y2="1">
    <stop stop-color="#dae5eb"/><stop offset=".38" stop-color="#c4d3dd"/>
    <stop offset=".7" stop-color="#889faf"/><stop offset="1" stop-color="#546b7d"/>
  </linearGradient>
  <linearGradient id="metal" x2="0" y2="1">
    <stop stop-color="#bfced6"/><stop offset=".3" stop-color="#8ea4b2"/>
    <stop offset=".68" stop-color="#4a6376"/><stop offset="1" stop-color="#32495d"/>
  </linearGradient>
  <linearGradient id="cavity" x2="0" y2="1">
    <stop stop-color="#203345"/><stop offset=".36" stop-color="#293d4f"/><stop offset="1" stop-color="#132333"/>
  </linearGradient>
  <linearGradient id="glass" x2=".18" y2="1">
    <stop stop-color="#6f9cb7"/><stop offset=".32" stop-color="#466b87"/>
    <stop offset="1" stop-color="#243d55"/>
  </linearGradient>
  <linearGradient id="blade" x2="1" y2="0">
    <stop stop-color="#344b5e"/><stop offset=".7" stop-color="#8da3b2"/>
    <stop offset="1" stop-color="#4a6478"/>
  </linearGradient>
  <linearGradient id="tire" x2="0" y2="1">
    <stop stop-color="#334452"/><stop offset="1" stop-color="#0c151f"/>
  </linearGradient>
  <linearGradient id="flowFade" gradientUnits="userSpaceOnUse" x1="0" x2="1180" y1="0" y2="0">
    <stop stop-color="#fff" stop-opacity="0"/><stop offset=".095" stop-color="#fff"/>
    <stop offset=".89" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="flowInk" gradientUnits="userSpaceOnUse" x1="-15" x2="5" y1="0" y2="0">
    <stop stop-color="#70ccd9" stop-opacity="0"/><stop offset=".55" stop-color="#85dce6" stop-opacity=".63"/>
    <stop offset="1" stop-color="#a5edf4"/>
  </linearGradient>
  <radialGradient id="batteryReadoutMask">
    <stop offset=".55" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
  </radialGradient>
  <mask id="flowMask" maskUnits="userSpaceOnUse" x="0" y="0" width="1180" height="488">
    <rect width="1180" height="488" fill="url(#flowFade)"/>
    <ellipse cx="590" cy="69" rx="89" ry="32" fill="url(#batteryReadoutMask)"/>
  </mask>
  <filter id="blur"><feGaussianBlur stdDeviation="8"/></filter>
  <path id="fuselageShape" d="M208 225 C251 221 278 203 315 191 C356 178 416 181 459 177
    C501 173 520 151 552 137 C586 122 620 122 653 132 C702 147 729 169 766 183
    C792 193 815 194 846 196 C970 204 1080 222 1185 232 L1185 281
    C1061 284 955 288 839 300 C681 316 539 322 421 314 C318 307 251 286 208 265 Z"/>
  <clipPath id="fuselageClip"><use href="#fuselageShape"/></clipPath>
  <path id="cutawayShape" d="M243 234 C276 217 317 209 363 205 C450 197 553 202 622 205
    C682 208 728 207 763 213 C787 217 799 229 801 250 L806 271 Q808 284 796 287
    C687 302 558 311 424 301 C337 294 280 276 243 257 Q234 252 234 245 Q234 238 243 234 Z"/>
  <clipPath id="cutawayClip"><use href="#cutawayShape"/></clipPath>
  <g id="propBlade">
    <path d="M196 247 C198 223 191 194 185 172 C179 149 176 124 181 111 Q184 104 189 109
      C198 120 201 142 202 162 C202 189 202 219 207 243 Z" fill="url(#blade)" stroke="#8fa6b6" stroke-width="1.05"/>
    <path d="M180 119 Q180 111 183 108 Q187 105 190 111 L194 121 L179 124 Z" fill="#b8cbd4"/>
    <path d="M192 129 C198 151 194 174 198 198" class="detail"/>
  </g>
  <g id="flowArrow">
    <path d="M-15 0 H5" stroke="url(#flowInk)"/>
    <path d="M1 -3.4 L5 0 L1 3.4"/>
  </g>
</defs>
<!-- Airflow guides extend past the viewport so each arrow can enter and leave continuously. -->
<g mask="url(#flowMask)" aria-hidden="true">
  <path id="flowTopOuter" class="flow-guide outer" d="M-42 214 C51 214 115 199 170 177
    S296 145 370 145 C467 145 497 77 582 69 S721 100 802 124 S1033 160 1222 186"/>
  <path id="flowTopInner" class="flow-guide" d="M-42 233 C54 233 113 224 171 207
    S302 179 376 176 C473 172 508 111 585 101 S729 135 807 157 S1034 188 1222 212"/>
  <path id="flowBottomInner" class="flow-guide" d="M-42 258 C53 258 112 269 176 294
    S337 343 432 343 C544 343 627 352 716 365 C777 374 784 399 817 424
    S876 437 910 425 S1094 351 1222 342"/>
  <path id="flowBottomOuter" class="flow-guide outer" d="M-42 279 C51 279 108 291 172 321
    S341 368 432 368 C548 368 626 378 715 391 C774 400 788 430 823 447
    S885 461 920 449 S1102 386 1222 377"/>
  <g id="flowArrows"></g>
</g>

<!-- Main gear leg meets a belly mount beneath the wing root. -->
<path d="M842 290 L861 288 C861 320 852 348 846 369 L841 391 L829 392 L830 375
  C834 348 842 323 842 290 Z" fill="url(#metal)" class="airframe"/>
<path d="M847 307 C847 330 839 355 835 373" class="detail"/>
<circle cx="837" cy="391" r="26" fill="url(#tire)" stroke="#8199a9" stroke-width="1.45"/>
<circle cx="837" cy="391" r="21.5" fill="none" stroke="#6f8798" stroke-opacity=".39"/>
<circle cx="837" cy="391" r="12" fill="url(#metal)" stroke="#91a9b8" stroke-width="1.2"/>
<circle cx="837" cy="391" r="8.1" fill="#304657" stroke="#6e889b"/>
<path d="M833 389 L837 386.8 L841 389 V393 L837 395.2 L833 393 Z" fill="#a2b7c4"/>

<!-- The shell continues off frame, framing the forward-fuselage cutaway. -->
<use id="fuselageSkin" href="#fuselageShape" fill="url(#skin)" fill-opacity=".28" class="airframe"/>
<g clip-path="url(#fuselageClip)">
  <path d="M205 261 C286 293 344 303 424 307 C554 316 694 308 838 294
    C952 283 1071 280 1186 277 L1186 285 C1068 292 951 298 839 310 C691 327 538 331 420 322
    C332 316 260 293 205 269 Z" fill="#45667d"/>
  <path d="M210 226 C251 223 282 204 317 193 C358 181 413 184 461 179 M815 196 C944 202 1077 222 1187 235"
    fill="none" stroke="#edf4f7" stroke-opacity=".7" stroke-width="1.2"/>
  <path d="M210 263 C291 294 348 302 424 307 C554 315 696 307 838 294
    C954 283 1071 280 1186 277" class="detail"/>
</g>

<!-- The swept windscreen and rear glazing share the same sill. -->
<path d="M482 177 C510 169 528 151 556 140 C587 127 619 128 651 137
  C699 151 726 172 765 186 Q779 191 795 194
  C742 196 671 195 610 193 C552 191 505 188 482 177 Z"
  fill="url(#glass)" stroke="#819cab" stroke-width="1.15"/>
<path d="M496 177 C520 168 536 152 561 144 C590 134 619 133 642 139" class="detail"/>
<path d="M563 137 L593 192" stroke="#b8cdda" stroke-opacity=".57" stroke-width="2.2"/>
<path d="M484 178 C506 189 553 193 610 195 C671 197 744 198 795 195"
  fill="none" stroke="#3e5c70" stroke-width="1.5"/>
<path d="M376 184 C370 189 367 196 366 204 M370 295 Q373 304 382 309"
  fill="none" stroke="#526d81" stroke-opacity=".67" stroke-width="1.15"/>

<!-- The inset ends at a bulkhead, just ahead of the wing root and gear mount. -->
<use href="#cutawayShape" fill="url(#cavity)" stroke="#708b9e" stroke-width="1.65"/>
<g clip-path="url(#cutawayClip)">
  <path d="M232 235 C276 214 317 206 363 202 C450 194 553 199 622 202 C682 205 729 204 764 210
    C790 214 803 231 806 252 L812 288 H798 L792 252 Q788 228 762 222
    C725 216 684 216 621 213 C546 210 449 206 363 214 C317 218 271 226 230 250 Z"
    fill="#101e2d" opacity=".55"/>
  <path d="M371 208 Q364 250 376 294 M422 203 Q415 251 425 302 M750 210 Q764 246 763 291"
    fill="none" stroke="#93acbd" stroke-width="5" stroke-opacity=".23"/>
  <path d="M340 276 C411 291 471 297 542 296 C630 295 721 287 799 276"
    fill="none" stroke="#8ea9bb" stroke-opacity=".41" stroke-width="2.3"/>
  <path d="M325 258 C348 258 358 274 385 278 C418 283 453 283 480 283 L620 285
    C632 285 640 291 653 301 M640 248 H653 Q675 248 677 270 L683 297"
    fill="none" stroke="#819baa" stroke-width="2.1" stroke-linecap="round"/>

  <path id="wireHit" class="inspect-hit" d="M325 258 C348 258 358 274 385 278 C418 283 453 283 480 283 L620 285 C632 285 640 291 653 301"
    fill="none" stroke="transparent" stroke-width="17" pointer-events="stroke"/>
  <!-- Motor mount and bell housing share the propeller axis at y=245. -->
  <ellipse id="motorGlow" cx="280" cy="245" rx="47" ry="23" fill="#4cd6e3" opacity=".14" filter="url(#blur)"/>
  <path d="M329 231 L348 212 L355 211 V282 L348 282 L329 260 Z"
    fill="url(#metal)" stroke="#91a9b8" stroke-width="1.05"/>
  <path d="M349 220 V274" stroke="#bdced7" stroke-opacity=".43" stroke-width="1.4"/>
  <path d="M228 245 H251" stroke="#a6b9c5" stroke-width="6"/>
  <rect x="240" y="235" width="17" height="20" rx="2" fill="url(#metal)" stroke="#8ca8b8"/>
  <path id="motorComponent" class="comp inspect-hit" d="M249 233 L256 227 H316 Q322 227 325 233
    L328 238 V253 L324 259 Q322 263 316 263 H256 L249 257 Z" fill="#2fc4dc"/>
  <path d="M257 229 V261 M262 228 V262 M317 229 V261" fill="none" stroke="#203645" stroke-opacity=".68" stroke-width="1.85"/>
  <path d="M273 236 H298 M273 254 H298 M306 236 H311 M306 254 H311"
    fill="none" stroke="#203645" stroke-opacity=".72" stroke-linecap="round" stroke-width="2.4"/>
  <path d="M266 230 H313" fill="none" stroke="#e3f2f5" stroke-opacity=".55" stroke-width="1.2"/>

  <!-- Strap ends connect to the tray rails below the battery pack. -->
  <ellipse id="batteryGlow" cx="546" cy="258" rx="102" ry="27" fill="#4cd6e3" opacity=".13" filter="url(#blur)"/>
  <path d="M434 279 H652 L646 289 H440 Z" fill="url(#metal)" stroke="#8da7b9" stroke-width="1.05"/>
  <path d="M451 288 L447 295 M638 288 L634 294" stroke="#91adbe" stroke-width="2.3"/>
  <rect x="634" y="241" width="16" height="15" rx="2.5" fill="#637e91" stroke="#93aebe"/>
  <rect id="batteryComponent" class="comp inspect-hit" x="447" y="231" width="194" height="49" rx="6" fill="#2fc4dc"/>
  <path d="M455 236 H631 M455 275 H631" fill="none" stroke="#e3f3f5" stroke-opacity=".42" stroke-width="1.25" stroke-linecap="round"/>
  <path d="M448 239 Q448 232 455 232 H460 V279 H455 Q448 279 448 272 Z M627 232 H633 Q640 232 640 239
    V272 Q640 279 633 279 H627 Z" fill="#193647" opacity=".7"/>
  <path d="M476 230 H485 V283 H476 Z M597 230 H606 V283 H597 Z"
    fill="#243d50" stroke="#8da9ba" stroke-opacity=".69" stroke-width="1.1"/>
  <path d="M475 241 H486 V250 H475 Z M596 241 H607 V250 H596 Z"
    fill="none" stroke="#b4c9d3" stroke-width="1.15"/>
</g>

<!-- Tapered two-blade prop and spinner with a separate backplate at the cowl seam. -->
<use href="#propBlade"/><use href="#propBlade" transform="rotate(180 198 245)"/>
<path d="M152 245 C157 238 178 227 201 225 L204 225 L204 265 L201 265
  C178 263 157 252 152 245 Z" fill="url(#metal)" class="airframe"/>
<path d="M160 242 C170 235 187 230 201 229"
  fill="none" stroke="#edf4f6" stroke-opacity=".64" stroke-width="1.25" stroke-linecap="round"/>
<path d="M202 225 H208 V265 H202 Z" fill="#526e82" stroke="#a0b8c6" stroke-width="1.1"/>
<path d="M208 225 V265" stroke="#1c3244" stroke-width="1.6"/>

<circle id="propellerHit" class="inspect-hit" cx="187" cy="245" r="31" fill="transparent" stroke="none"/>
<!-- The ESC passes through the belly opening, leaving its cooling fins exposed. -->
<ellipse id="escGlow" cx="683" cy="318" rx="47" ry="25" fill="#4cd6e3" opacity=".13" filter="url(#blur)"/>
<path d="M631 304 L728 300 Q733 300 732 304 L728 314 L634 319 Z"
  fill="#273f50" stroke="#a0b6c4" stroke-width="1.15"/>
<path id="escComponent" class="comp inspect-hit" d="M651 294 L713 292 Q719 292 719 298 L715 332
  Q714 338 708 339 L656 341 Q650 341 650 335 L645 302 Q644 295 651 294 Z" fill="#2fc4dc"/>
<path d="M644 308 L720 305 L719 311 L646 314 Z" fill="#203a4d" stroke="#94adb9" stroke-width="1"/>
<path d="M653 319 L712 316 M654 325 L711 322 M655 331 L710 328 M657 336 L708 333"
  fill="none" stroke="#193647" stroke-opacity=".79" stroke-width="2.15" stroke-linecap="round"/>
<circle cx="637" cy="311" r="1.7" fill="#bccdd4"/><circle cx="726" cy="307" r="1.7" fill="#bccdd4"/>

<!-- Side elevation of the wing root and landing gear attachment. -->
<path d="M795 249 C808 237 833 233 862 234 C933 236 1000 250 1079 264
  C1001 265 938 271 862 272 C830 272 807 269 797 261 Q791 256 795 249 Z"
  fill="url(#metal)" stroke="#9db5c4" stroke-width="1.15"/>
<path d="M800 251 C821 240 845 238 870 239 C951 241 1012 255 1065 263" class="detail"/>
<path d="M817 267 C856 277 950 265 1079 264" fill="none" stroke="#344f65" stroke-opacity=".77" stroke-width="1.45"/>
<path d="M829 293 Q829 290 833 289 L862 286 Q867 286 868 290 L868 298 L834 302 Z"
  fill="#5b7488" stroke="#a1b8c5" stroke-width="1.1" stroke-linejoin="round"/>
<circle cx="838" cy="295" r="1.75" fill="#c9d7df"/><circle cx="860" cy="292" r="1.75" fill="#c9d7df"/>

<!-- Thermal readouts, anchored to the mapped components. -->
<path d="M281 229 L281 157 L300 138 H306 M568 233 V153 L590 131 V98 M685 339 V379 L656 408 H642" class="leader"/>
<circle cx="281" cy="229" r="2.65" class="anchor"/><circle cx="568" cy="233" r="2.65" class="anchor"/>
<circle cx="685" cy="339" r="2.65" class="anchor"/>
<g transform="translate(313 133)"><g class="readout">
  <text y="-27" class="componentText">MOTOR</text><text id="motorTemp" class="temp">—°C</text>
</g></g>
<g transform="translate(590 91)"><g class="readout" text-anchor="middle">
  <text y="-27" class="componentText">BATTERY</text><text id="batteryTemp" class="temp">—°C</text>
</g></g>
<g transform="translate(635 420)"><g class="readout" text-anchor="end">
  <text y="-27" class="componentText">ESC</text><text id="escTemp" class="temp">—°C</text>
</g></g>
</svg>
INSPECTION_PANEL
MISSION_CONTROLS
</div>
<script>
const data=DATA_PLACEHOLDER;
const missionConfig=MISSION_CONFIG;
const missionData=MISSION_PAYLOAD;
const el=(x)=>document.getElementById(x);
const N=data.time.length, total=data.time[N-1];
const inspectPanel=el('inspectionPanel');
if(inspectPanel){
  const details={
    battery:['Battery','Stores chemical energy and supplies electrical power.','Why it heats up: current passing through internal resistance causes I²R heating.'],
    esc:['Electronic speed controller (ESC)','Regulates the electrical power delivered to the motor.','Why it heats up: switching and conduction losses. Cooling is helped by its partial exposure to airflow.'],
    motor:['Motor','Converts electrical power into shaft torque and RPM to spin the propeller.','Why it heats up: winding resistance and mechanical/electromagnetic losses.'],
    wire:['Power cables','Carry current between the battery, ESC, and motor.','Why it matters: wires have resistance; large currents can cause losses. Cable heating is not separately solved by this model.'],
    propeller:['Propeller','Accelerates air backward and generates thrust to move the aircraft forward.','Why it matters: the propeller load determines motor torque demand. This legacy flight view does not solve thrust.']
  };
  for(const [id,name] of [['batteryComponent','battery'],['escComponent','esc'],['motorComponent','motor'],['wireHit','wire'],['propellerHit','propeller']]){
    const part=el(id);part.setAttribute('tabindex','0');part.setAttribute('role','button');
    part.setAttribute('aria-label','Inspect '+details[name][0]);
    const inspect=()=>{
      const [title,body,note]=details[name];
      el('inspectTitle').textContent=title;el('inspectText').textContent=body;
      el('inspectNote').textContent=note;
    };
    part.addEventListener('click',inspect);
    part.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect();}});
  }
  el('xrayToggle').addEventListener('click',()=>{
    const skin=el('fuselageSkin');const opacity=skin.getAttribute('fill-opacity');
    const isOpaque=opacity==='.88';
    skin.setAttribute('fill-opacity',isOpaque?'.28':'.88');
    el('xrayToggle').textContent=isOpaque?'Show solid shell':'Show transparent shell';
  });
}

const play=el('play'), timeline=el('timeline'), clock=el('clock'), airspeed=el('speed'), rateControl=el('rate');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const missionMode=missionConfig!==null;
const storageKey=missionConfig?.storageKey;
const owner=storageKey ? Math.random().toString(36).slice(2) : null;
let simulated=0, paused=false, rate=Number(rateControl.value)||8;
let last=performance.now(), lastSaved=last, scheduled=false;
function interp(a,t){if(t<=data.time[0])return a[0]; if(t>=total)return a[N-1];let lo=0,hi=N-1;while(hi-lo>1){const m=(lo+hi)>>1;if(data.time[m]<=t)lo=m;else hi=m;}const k=(t-data.time[lo])/(data.time[hi]-data.time[lo]);return a[lo]+(a[hi]-a[lo])*k;}
const col=(temp,lim)=>{let frac=Math.max(0,Math.min(1,(temp-data.ambient)/Math.max(1,lim-data.ambient)));let stops=[[47,196,220],[246,190,74],[243,92,82]];let j=frac<.5?0:1, k=frac<.5?frac*2:(frac-.5)*2;let rgb=stops[j].map((x,i)=>Math.round(x+(stops[j+1][i]-x)*k));return 'rgb('+rgb.join(',')+')'};
function colorize(name,val){const c=col(val,data.limits[name]);el(name+'Component').setAttribute('fill',c);el(name+'Glow').setAttribute('fill',c);el(name+'Temp').textContent=val.toFixed(1)+'°C';}
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

function missionClock(t){
  if(total<1)return t.toPrecision(3)+' s';
  const tenths=Math.round(t*10);
  const seconds=((tenths%600)/10).toFixed(1).padStart(4,'0');
  return Math.floor(tenths/600)+':'+seconds;
}

function loadPlayback(){
  if(!storageKey)return null;
  try{return JSON.parse(sessionStorage.getItem(storageKey));}
  catch{return null;}
}

function savePlayback(claim=false){
  if(!storageKey)return;
  try{
    if(claim || loadPlayback()?.owner===owner){
      sessionStorage.setItem(storageKey,JSON.stringify({runId:missionConfig.runId,time:simulated,rate,owner}));
    }
  }catch{
    // The playback controls also work when browser storage is unavailable.
  }
  lastSaved=performance.now();
}

function updatePlayButton(){
  if(missionMode){
    play.textContent=paused ? (simulated>=total ? 'Replay' : 'Play') : 'Pause';
  }else{
    play.textContent=paused ? '▶ Play' : 'Ⅱ Pause';
  }
}

function renderPlayback(){
  const temperatures={motor:interp(data.motor,simulated),esc:interp(data.esc,simulated),battery:interp(data.battery,simulated)};
  for(const [name,temperature] of Object.entries(temperatures))colorize(name,temperature);
  const speed=interp(data.speed,simulated);
  airspeed.textContent=speed.toFixed(1)+' m/s airspeed';
  if(missionMode){
    clock.textContent=missionClock(simulated)+' / '+missionClock(total);
    timeline.value=String(simulated);
    timeline.setAttribute('aria-valuetext',simulated.toFixed(2)+' seconds of '+total.toFixed(2)+' seconds');
    document.dispatchEvent(new CustomEvent('thermal:frame',{
      detail:{time:simulated,duration:total,temperatures,speed,playing:!paused}
    }));
  }else{
    clock.textContent=fmt(simulated)+' / '+fmt(total);
    timeline.value=total ? Math.round(simulated/total*1000) : 0;
  }
  return speed;
}

const svgNS='http://www.w3.org/2000/svg';
const arrowLayer=el('flowArrows');
const flowLanes=Array.from(document.querySelectorAll('.flow-guide'),(path,index)=>{
  const length=path.getTotalLength();
  const count=Math.round(length/192);
  const spacing=length/count;
  const arrows=Array.from({length:count},()=>{
    const arrow=document.createElementNS(svgNS,'use');
    arrow.setAttribute('href','#flowArrow');
    arrow.setAttribute('class',path.classList.contains('outer')?'flow-arrow outer':'flow-arrow');
    arrowLayer.appendChild(arrow);
    return arrow;
  });
  return {path,length,spacing,arrows,offset:spacing*(.14+.28*index)};
});

function advanceFlow(distance){
  for(const lane of flowLanes){
    lane.offset=(lane.offset+distance)%lane.length;
    lane.arrows.forEach((arrow,index)=>{
      const position=(lane.offset+index*lane.spacing)%lane.length;
      const point=lane.path.getPointAtLength(position);
      const next=lane.path.getPointAtLength(Math.min(position+1,lane.length));
      const angle=Math.atan2(next.y-point.y,next.x-point.x)*180/Math.PI;
      arrow.setAttribute('transform',`translate(${point.x} ${point.y}) rotate(${angle})`);
    });
  }
}
advanceFlow(0);

function scheduleFrame(){
  if(!scheduled && (!missionMode || !paused)){
    scheduled=true;
    requestAnimationFrame(frame);
  }
}

function frame(now){
  scheduled=false;
  const d=Math.max(0,Math.min(.12,(now-last)/1000));
  last=now;
  if(!paused){
    simulated+=d*rate;
    if(missionMode && simulated>=total){
      simulated=total;
      paused=true;
      updatePlayButton();
      savePlayback();
    }else if(!missionMode && simulated>total){
      simulated=0;
    }
  }
  const speed=renderPlayback();
  if(!reducedMotion.matches && (!missionMode || !paused))advanceFlow(d*(24+88*speed/(speed+26)));
  if(missionMode && now-lastSaved>=350)savePlayback();
  scheduleFrame();
}

function seek(time){
  if(!Number.isFinite(time))return;
  simulated=Math.max(0,Math.min(total,time));
  if(missionMode){
    paused=true;
    updatePlayButton();
    savePlayback();
  }
  renderPlayback();
}

function toggle(){
  if(missionMode && paused && simulated>=total)simulated=0;
  paused=!paused;
  updatePlayButton();
  if(missionMode)savePlayback();
  last=performance.now();
  renderPlayback();
  scheduleFrame();
}

play.addEventListener('click',toggle);
timeline.addEventListener('input',()=>seek(Number(timeline.value)*(missionMode ? 1 : total/1000)));
rateControl.addEventListener('change',()=>{
  rate=Number(rateControl.value);
  if(missionMode)savePlayback();
});

if(missionMode){
  const saved=loadPlayback();
  const sameRun=missionConfig.runId!==null && saved?.runId===missionConfig.runId;
  simulated=Math.max(0,Math.min(total,(sameRun && Number.isFinite(saved.time)) ? saved.time : missionConfig.initialTime));
  paused=sameRun || !missionConfig.autoplay || reducedMotion.matches || simulated>=total;
  if([...rateControl.options].some(option=>Number(option.value)===saved?.rate)){
    rate=saved.rate;
    rateControl.value=String(rate);
  }
  window.thermalPlayback={seek,toggle};
  savePlayback(true);
  window.addEventListener('pagehide',()=>savePlayback());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)savePlayback();});
  reducedMotion.addEventListener('change',event=>{
    if(event.matches && !paused)toggle();
  });
}
MISSION_SCRIPT
updatePlayButton();
renderPlayback();
last=performance.now();
scheduleFrame();
</script></body></html>'''
    explore_controls = '''<div class="hud"><button id="play" class="play">Ⅱ Pause</button><label id="clock">0:00 / 0:00</label><input id="timeline" type="range" min="0" max="1000" value="0" step="1" aria-label="Playback position"/><span class="pill" id="speed">0.0 m/s airspeed</span><label>Playback</label><select id="rate" aria-label="Playback speed" style="background:#152b3b;color:#d9f2f9;border:1px solid #38586a;border-radius:7px;padding:8px"><option value="4">4×</option><option value="8" selected>8×</option><option value="16">16×</option></select></div>
<div class="note">Conceptual cutaway. Airflow arrows show the general direction of motion along schematic paths.</div>'''
    content = {
        'MISSION_CSS': mission.css if mission else '',
        'MISSION_BODY': ' class="mission-playback"' if mission else '',
        'MISSION_STAGE': ' mission-stage' if mission else '',
        'MISSION_BEFORE': mission.before_aircraft if mission else '',
        'MISSION_CONTROLS': mission.after_aircraft if mission else explore_controls,
        'INSPECTION_PANEL': '' if mission else '''<div class="inspector" id="inspectionPanel">
          <div class="intro">CLICK PARTS TO INSPECT<br/><button id="xrayToggle" class="xray-control">Show solid shell</button></div>
          <div class="details"><strong id="inspectTitle">Choose a component above</strong>
          <p id="inspectText">Select the battery, wires, ESC, motor, or propeller to learn what it does.</p>
          <small id="inspectNote">The translucent shell shows the packaging inside the aircraft. Temperature colors are modeled averages.</small></div></div>''',
        'MISSION_CONFIG': _script_data(config),
        'MISSION_PAYLOAD': _script_data(mission.payload or {}) if mission else '{}',
        'MISSION_SCRIPT': mission.script if mission else '',
        'DATA_PLACEHOLDER': _script_data(data),
    }
    for key, value in content.items():
        template = template.replace(key, value)
    return template
