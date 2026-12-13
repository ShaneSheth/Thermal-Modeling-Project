# Aircraft Propulsion Workshop and Simulator

**Final project submission — Shane Sheth**

[Launch the public simulator](https://shanesheth.github.io/Thermal-Modeling-Project/) · [Full source code PDF](https://github.com/ShaneSheth/Thermal-Modeling-Project/releases/tag/final-submission-2026-12-12)

An interactive educational simulator for electric aircraft propulsion and thermal management. The final application is a dependency-free browser website (HTML, CSS, and JavaScript), not a Streamlit deployment. It developed from an initial MATLAB thermal model and an intermediate Python/Streamlit prototype. This branch contains the final application and its verification code only.

## Explore the application

- **Welcome:** an aircraft under assembly, in oblique and top views.
- **Thrust:** interactive motor/propeller throttle experiment.
- **Inside:** transparent three-dimensional component inspection with focus transitions.
- **Heat:** resistive heating demonstration.
- **Engineering Sandbox:** motor, battery, propeller and ESC choices, bench simulations, energy flow, thermal profiles and comparative diagnostics.
- **Fly:** synchronized external and cockpit views, a DBF-inspired course, selectable direct cruise throttle, automatic speed hold and manual control, live telemetry and highlighted corrective controls, thermal recovery and post-flight diagnosis.

## Source layout

| Path | Purpose |
| --- | --- |
| `docs/index.html` | Application structure and embedded SVG artwork |
| `docs/release-20261212-r2/` | All deployed modules and styles, versioned together to prevent mixed browser cache versions |
| `tests/web_*.mjs` | Numerical verification and browser integration tests |
| `tests/reference/propulsion.py` | Retained independent Python teaching-model reference used by numerical checks; not a legacy app |
| `scripts/source_pdf.py` | Reproducible full-source PDF generator |
| `.github/workflows/validate-web.yml` | Automated verification and source PDF release |

## Run locally

From the repository root, run `python -m http.server 8000 --directory docs`, then open http://localhost:8000/ in a modern browser. No account, backend service, or runtime package installation is required.

## Verify the model

Install Python with NumPy and Node.js 22 or later. Run `node tests/web_physics.mjs` and `node tests/web_system.mjs` from the repository root. For browser tests, install Playwright (`npm install --no-save --no-package-lock playwright`; `npx playwright install chromium`), serve `docs` at port 8765, and run `node tests/web_ui.mjs`.

The software checks operating points against a Python reference, tests energy balance and thermal recovery, exercises autopilot landing and flight controls, and checks browser interactions and responsive layout. These are software verification, not experimental validation.

## Model limitations

Component catalogs, geometric details, thermal limits, cooling factors and flight course dimensions are illustrative educational inputs, not verified hardware specifications or official competition dimensions. The model assumes lumped component temperatures, simplified motor/propeller/battery behavior and flight dynamics; it is not suitable for safety-critical hardware selection or flight prediction.

Earlier development versions remain available in repository history, but are not part of the final application or this source listing.
