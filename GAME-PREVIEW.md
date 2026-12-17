# SKYBOUND — Island Air Service (experimental game branch)

A game-first revision of Aircraft Propulsion Workshop and Simulator. This experimental
branch is separate from the original submission on main. Launch docs/index.html through
an HTTP static server (python -m http.server 8000 --directory docs). No backend required.
Internet access for pinned Three.js 0.160.1 is required. WebGL is preferred for the full visual experience; ordinary Canvas 2D is used automatically if WebGL context creation fails or a context is lost. Append ?graphics=compat to force the compatibility renderer. The software renderer uses the same scene, game physics, customization and mission logic with simplified geometry, lighting and materials. Three.js is
MIT-licensed; the fictional aircraft, island, scenery, textures, and game UI are procedural.

## Play
- Select a job at Dispatch, or enter the Hangar to change motor, battery, ESC,
  propeller, cooling and livery. The default airborne launch has navigation
  assist on; manual steering disables assist.
- W/S pitch, A/D steer, E/Q adjust power. V toggles the cooling vent,
  C cycles camera, F toggles navigation assist, Space drops cargo,
  P/Escape pauses. HUD buttons and touch controls are also available.
- Five jobs plus free flight. Fly marked checkpoints; drop cargo in the
  indicated altitude, speed and distance range. Assist releases cargo
  automatically. Free flight can finish from pause or land at the airfield.
- Contextual quizzes pause flight, award engineering XP for correct answers,
  and explain the physical principle. Jobs award stars, credits and XP; credits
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
not a real aircraft certification model. Flight begins airborne for accessibility.
Cooling options and the flight vent multiply the modeled exposed-component
convection coefficient, not measured airflow. No aerodynamic drag penalty
for cooling is implemented. The visual airframe is deliberately stylized.
No experimental hardware validation is claimed.

The main branch and its GitHub Pages deployment are unchanged. To create
a dedicated managed deployment, connect a static host to game-rebuild and
serve the docs directory; do not change the main GitHub Pages source.
The raw.githack preview is a third-party development preview, not a managed
deployment. The original learning site remains in main.

## Tests
Run node tests/game_core.mjs. For Chromium integration:
npm install --no-save --no-package-lock three@0.160.1 playwright
npx playwright install chromium
python -m http.server 8765 --directory docs
node tests/game_browser.mjs
GRAPHICS=compat node tests/game_browser.mjs

The test-only query parameter ?test=1 pauses automatic simulation advancement
to allow deterministic browser tests; normal visits use live real-time play.
