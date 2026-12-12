# PropulsionLab: static frontend redesign

This is the first release candidate for a new teaching-first web experience. It is independent of the existing Streamlit application, which remains in the repository as a reference.

## Preview or publish
The site is contained in `docs/`. No build step, dependencies, CDN, backend, or account is needed by a visitor. To preview locally, run `python3 -m http.server 8000 --directory docs` from this repository and visit http://localhost:8000.

For GitHub Pages, configure repository Settings → Pages → Deploy from a branch → `web-rebuild` → `/docs` → Save. Only the static files in that folder are published. A site served statically does not need a sleeping Streamlit server. GitHub Pages settings require appropriate repository permissions. Do not delete the publishing branch while it is configured as the source.

## Experience
- Welcome: explain propulsion simply and show the learning path.
- Thrust: one throttle slider, an animated propeller, backward airflow and forward force, static thrust and RPM calculated from the existing illustrative motor/propeller operating point.
- Inside: select a component in the schematic or the accessible controls. Five connected parts, inspection progress and shell opacity.
- Heat: predict what happens when current doubles, compare heat-generation rates to a fixed 25 A reference, and see the explanation. Advanced equations are optional.

Navigation is reversible. User inputs and inspection progress survive switching lessons within the same page. The visual identity deliberately replaces the blue dashboard with an ivory, sage and terracotta editorial style.

## Engineering status
`docs/physics.mjs` ports the static example operating-point model from `propulsion.py` and the original battery heat relation (0.024 ohms) from the thermal reference. Component values are illustrative, not hardware ratings. The plane images and animations are original schematic SVG illustrations, not CAD, CFD, measured temperatures or actual flight dynamics. The first three lessons do not yet include a full propulsion design workshop, dynamic mission thermal solver, or 3D flight game. Those are later chapters, not nonfunctional placeholders.

## Validation
`node tests/web_physics.mjs` compares the browser implementation against six Python reference operating points (requires NumPy). `tests/web_ui.mjs` checks the real browser interactions using Playwright. The `Validate static learning studio` Actions workflow runs both tests and produces desktop/mobile screenshots.
