# Instructions for coding agents working on Aircraft Propulsion Lab

- Preserve physical fidelity and traceability to the preceding MATLAB thermal model. Before changing thermal_model.py, add or update tests, and cross-check both M2 and M3 baseline peaks.
- Do not present the schematic airflow particles as CFD streamlines. They are illustrative only.
- Avoid invented manufacturer temperature limits. Default threshold of 60°C is an educational example.
- Preserve all three levels, with Explorer maintaining a meaningful engineering input set (at least 20 numerical options), Student progressively increasing depth, and Engineer exposing full controls. All levels use one solver.
- Do not confuse actual AeroDesign flight profiles M2/M3 with the four educational challenge types.
- In the original M2/M3 thermal simulator, airspeed is prescribed input; electrical power changes do not automatically produce a new airspeed. Challenge results are heuristic educational scores.
- The new `propulsion.py` design workshop is a **separate** approximate coupled battery–ESC–motor–propeller model. `mission_trace()` runs over prescribed mission airspeeds. Never silently replace the original thermal reference solver with this model.
- All catalog hardware values are illustrative archetypes, not measured performance or certified ratings. Motor efficiency maps, prop coefficients and battery-aging capacity retention are educational estimates. Clearly label them as such.
- The 2D flight game uses deliberately simplified planar dynamics and operating-point lookup interpolation. It is not a six-degree-of-freedom aircraft simulation.
- Keep battery SOC, terminal voltage, losses and shaft/propeller power internally consistent and tested. Do not describe lumped temperatures as spatial hotspots.
- Keep site responsive and readable. Prefer SVG and browser-native lightweight animation for the aircraft, and Plotly for interactive graphs.
- Review every UI control for a meaningful action; no decorative or dead inputs. For Streamlit state, use callbacks if a button will modify a key already registered with a widget.
- Run `python -m pytest -q` and `python -m compileall -q app.py aircraft.py mission_view.py thermal_model.py propulsion.py workshop_view.py flight_game.py learning.py` after changes. GitHub Actions runs these checks on the revision branch.
- Keep GitHub pull requests focused and explain changes to physics separately from changes to the UI.
