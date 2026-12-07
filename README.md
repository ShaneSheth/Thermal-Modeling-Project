# Aircraft Propulsion Lab — Design, Fly & Explore

An educational interactive aircraft propulsion workshop using a recorded USC AeroDesign mission thermal model and a **separate illustrative coupled propulsion model**. The original MATLAB-derived M2/M3 thermal solver remains available and numerically unchanged. The new electric propulsion workshop adds example battery, ESC, motor, and propeller behavior; the separate browser flight game provides simplified steerable mission gameplay.

The `professor-revision` branch is under development. The existing live app on `main` is unchanged until the branch is intentionally merged.

## What it does

Follow **Welcome → Inspect → Build → Simulate → Experiment → Fly → Challenge** or jump to any stage from the sidebar. Previous and Next keep your inputs and results in the current session.

- **Welcome** introduces propulsion, the battery-to-propeller energy path, and the simulation/game workflow in approachable terms.
- **Inspect** shows the nose-mounted motor, internal battery, partly exposed ESC, wires and propeller in an animated SVG cutaway. The fuselage shell can be toggled between translucent and more opaque, and selecting a component reveals its purpose.
- **Build** is a new propulsion design workshop: select from **illustrative** motors, batteries and propellers, vary mission throttle and initial SOC, inspect motor torque/power curves and a derived efficiency surface, plot thrust vs airspeed, and view charge, voltage sag, energy use, power flow, and lumped temperatures. The optional capacity-retention slider is an educational aging *scenario*, not a degradation-rate model.
- **Simulate** runs the selected recorded thermal flight in a mission playback console. One timeline synchronizes the animated cutaway, component temperatures, and temperature chart. Jump to takeoff or cruise when those phases are present, or scrub to any point in the run.
- **Experiment** lets you change one input, predict the outcome, and overlay the new temperature curves on the baseline. Advanced changes and design presets are available in an expandable section.
- **Fly** is a separate 2D browser game with left/right steering, throttle, checkpoints, landing, battery charge, temperature monitoring and energy-per-distance feedback. It uses deliberately simplified planar motion with propulsion sample points from the new model and is not an aircraft flight-dynamics solver.
- **Challenge** offers four classroom objectives for either recorded flight profile, M2 or M3. Run an attempt to see measured model outputs against each target and get a heuristic classroom score.
- **Results & comparison** opens from Simulate, Experiment, or the sidebar. It includes physics explanations, saved-run comparisons, and CSV export.
- **Model parameters** is an optional advanced tool. Explorer has 22+ numerical controls and model switches, Student adds physical properties, and Engineer exposes the full model. All levels run the same solver.

## Quick start on Mac (VS Code recommended)

1. Install [VS Code](https://code.visualstudio.com/) and [Python 3.12](https://www.python.org/downloads/).
2. Open the folder containing `app.py` and `V1_freeze (1).mat` in VS Code using **File → Open Folder**.
3. In VS Code, choose **Terminal → New Terminal**.
4. Run these commands from the folder containing `app.py`:

   ```bash
   python3.12 -m venv .venv
   source .venv/bin/activate
   python -m pip install -r requirements.txt
   python -m streamlit run app.py
   ```
5. The app should open at `http://localhost:8501` in your browser. Press `Ctrl+C` in VS Code's terminal to stop it.

If `python3.12 -m venv .venv` fails, verify Python 3.12 is installed with `python3.12 --version`.

## Make automatic edits from VS Code

1. Install [Codex — OpenAI's coding agent](https://marketplace.visualstudio.com/items?itemName=OpenAI.chatgpt) in VS Code's Extensions panel.
2. Open **Codex** from the VS Code sidebar. Sign in using the same ChatGPT account.
3. Open the project folder, then ask, for example: *"Improve the aircraft SVG visual without changing the thermal model. Update source files, review changes, and run tests."*
4. Codex can edit your project files and run local commands with permission. Inspect its change summary/diff before keeping or committing modifications.
5. VS Code's **Source Control** panel can commit changes to your existing GitHub repository. This eliminates repeated ZIP downloads after the initial setup.

**Important:** ordinary ChatGPT web chats cannot directly manipulate your local VS Code workspace. The local Codex extension can. If you prefer repository-based collaboration, Codex can work through GitHub branches and pull requests.

## Deploy to Streamlit Community Cloud

In [Streamlit Community Cloud](https://share.streamlit.io/), select repository `ShaneSheth/Thermal-Modeling-Project`, branch `main`, and main file path `app.py`. Choose Python 3.12 in **Advanced settings**.

The app, its Python modules, and `requirements.txt` sit at the repository root alongside the MATLAB project. The app loads the existing `V1_freeze (1).mat` from the same directory as `thermal_model.py`. Community Cloud installs the packages from `requirements.txt` and applies the theme from `.streamlit/config.toml`. The app uses the bundled mission data and needs no secrets.

## New propulsion teaching model

- `propulsion.py` estimates motor operating points using an approximate DC motor back-EMF relationship, battery sag and ESC efficiency, plus generic advance-ratio propeller coefficient curves.
- `workshop_view.py` exposes motor torque/power/efficiency behavior, loaded RPM and thrust, battery SOC and voltage curves, estimated recorded-phase electrical energy, a power-flow Sankey graphic and an illustrative climb gravitational-energy floor.
- Example motors, batteries and propellers are invented *teaching archetypes*, not manufacturer-tested components. Current ratings, motor maps, prop coefficients and simplified discharge characteristics must not be used for aircraft hardware selection.
- Coupled design runs use the recorded mission *airspeed as an imposed input*, not thrust-predicted performance. The old thermal solver's flight results do **not** automatically change when you select hardware in Build.
- The game uses a lightweight top-down world with simplified drag, turn rate and acceleration. Browser calculations sample the same approximate propulsion model. There is no aerodynamic trim, lift/stall physics, 6-DOF motion, real trajectory validation, or numerical coupling back to the recorded M2/M3 solver.
- Battery cycle-life degradation, electrochemical voltage dynamics, propeller blade-element aerodynamics, validated motor efficiency maps and spatial temperature hotspots are **not** implemented. The capacity-retention control is only a scenario.
- All classroom temperature thresholds are *demonstration limits*, not verified component safety limits.

## Original thermal model & limitations

The model solves, separately for each component,

`m * cp * dT/dt = Q_generated - h * A * (T - T_ambient)`.

- Uses explicit Euler integration. Ambient temperature is the initial component temperature.
- Electrical input is `P = V*I` before ESC losses. ESC waste heat is `P*(1-eta_ESC)`; motor waste heat is `P*eta_ESC*(1-eta_motor)`; battery resistance heat is `I²*R`.
- Externally exposed motor/ESC: approximate **laminar flat-plate** forced-convection `Nu = 0.664 sqrt(Re) Pr^(1/3)` using the characteristic lengths in the model. It is **not** a validated crossflow-over-cylinder model.
- Internal battery: assumed constant heat transfer coefficient `h=5 W/(m² K)` by default.
- Recorded velocities are read from the actual mission-specific arrays in `bestPlane{1,1}.m2Results` and `.m3Results`.
- Flight speed is **prescribed**, not computed from thrust or power. A higher motor input does not automatically increase aircraft speed.
- The M2 profile's recorded velocity history ends before the default combined takeoff+cruise time; the solver holds its last recorded velocity for the remaining interval, matching the MATLAB revision.
- No conjugate heat transfer, internal component hot spots, CFD, propwash, battery chemistry detail, fan power, drag/cowling penalties, airframe thermal coupling or experimental validation are modeled.
- **Default 60°C thresholds are classroom demonstration values, not verified manufacturer operating limits.** Challenge scores are heuristic teaching aids, not certified designs.
- SVG side view is an illustrative vector schematic, not CAD fidelity or measured airflow.
- Previous-run comparisons live in the current **browser session** only. The browser can export numerical time histories as CSV.

## Run the tests

From your Python environment, install `pytest` if needed and run:

```bash
python -m pip install pytest
python -m pytest -q
```

Tests cover the two recorded missions, reference peak temperatures, heat generation and cooling, challenge scores, the aircraft HTML, mission playback, and navigation state.
