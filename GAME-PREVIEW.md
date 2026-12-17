# SKYBOUND — Island Air Service (experimental game branch)

A game-first revision of Aircraft Propulsion Workshop and Simulator. This experimental
branch is separate from the original submission on main. Launch docs/index.html through
an HTTP static server (python -m http.server 8000 --directory docs). No backend required.
The pinned Three.js 0.160.1 module and its MIT license are served from game-v1/vendor/ with the game; no remote rendering-library CDN is required. WebGL is preferred for the full visual experience; ordinary Canvas 2D is used automatically if WebGL context creation fails or a context is lost. Append ?graphics=compat to force the compatibility renderer. The software renderer uses the same scene, game physics, customization and mission logic with simplified geometry, lighting and materials. Three.js is
MIT-licensed; the fictional aircraft, island, scenery, textures, and game UI are procedural. The current game also includes a skippable first-time pilot orientation, a permanent Flight Guide, and an automatic compatibility renderer.

## Play
- Select a job at Dispatch, or enter the Hangar to change motor, battery, ESC,
  propeller, cooling and livery. Every normal flight begins on the Solara runway with automatic takeoff and climb-out, then navigation assist takes over; manual steering disables assist. The walkthrough uses a frozen airborne demonstration.
- W/Up climbs, S/Down descends, A/Left turns left, D/Right turns right, E increases power and Q decreases it. V toggles the cooling vent,
  C cycles camera, F toggles navigation assist, Space drops cargo,
  P/Escape pauses. HUD buttons and touch controls are also available.
- Five jobs plus free flight. Fly marked checkpoints; drop cargo in the
  indicated altitude, speed and distance range. Assist releases cargo
  automatically. A wide external camera shows the crate falling, the parachute opening and package touchdown before scoring. Island Hopper automatically approaches, lands and rolls to a stop on the runway. Free flight can finish from pause or land at the airfield.
- The 27-question bank places mission-specific and occasional thermal challenges during flight, avoids repeats within an attempt, and prioritizes questions not recently shown in previous attempts. Each pauses flight, awards engineering XP for correct answers, and explains the principle. Mission briefings include a practical engineering tip, and the Flight Guide has core thermodynamics notes. Jobs award stars, credits and XP; credits
  buy additional liveries. Progress is saved locally on this browser.
- Engineering Diagnostics includes the original bench model and live flight
  operating point and temperature history.

## Model scope
game-v1/system.js is a byte-for-byte copy of the original validated coupled
educational propulsion/thermal system (release-20261212-r2/system.mjs).
No material or hardware ratings are claimed to be manufacturer-certified.
The game-core module uses that model to solve thrust, current, shaft power,
losses, battery SOC and temperatures at each 0.025 s substep. The simplified
3D point-mass motion, safety assistance, 94°C power derating, 120°C thermal
shutdown, 60°C classroom target, delivery zones, and scoring are game rules,
not a real aircraft certification model. Takeoff, landing and package parachute trajectories are scripted arcade guidance; the original thermal and electrical equations continue at every simulation step.
Cooling options and the flight vent multiply the modeled exposed-component
convection coefficient, not measured airflow. No aerodynamic drag penalty
for cooling is implemented. The visual airframe uses a lengthened tapered procedural fuselage, rounded airfoil-inspired wings, individual cabin windows, panel lines, tricycle landing gear and correctly oriented AME310 wing registrations. It is still an illustrative game asset and is not a scaled or validated CAD model.
No experimental hardware validation is claimed.

The main branch and its GitHub Pages deployment are unchanged. To create
a dedicated managed deployment, connect a static host to game-rebuild and
serve the docs directory; do not change the main GitHub Pages source.
The raw.githack preview is a third-party development preview, not a managed
deployment. For submission, use a dedicated static hosting service on game-rebuild, or an independently configured GitHub Pages repository. Open the final link in an incognito browser to verify access before sharing. Chrome graphics acceleration is optional: open chrome://settings/system, enable Use graphics acceleration when available, then relaunch. If the computer cannot use WebGL the game falls back to Canvas; append ?graphics=compat to force it. The original learning site remains in main.

## Tests
Run node tests/game_core.mjs. For Chromium integration:
npm install --no-save --no-package-lock playwright
npx playwright install chromium
python -m http.server 8765 --directory docs
node tests/game_browser.mjs
GRAPHICS=compat node tests/game_browser.mjs

The test-only query parameter ?test=1 pauses automatic simulation advancement
to allow deterministic browser tests; normal visits use live real-time play.
