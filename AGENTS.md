# Instructions for coding agents working on Thermal Learning Studio

- Preserve physical fidelity and traceability to the preceding MATLAB thermal model. Before changing thermal_model.py, add or update tests, and cross-check both M2 and M3 baseline peaks.
- Do not present the schematic airflow particles as CFD streamlines. They are illustrative only.
- Avoid invented manufacturer temperature limits. Default threshold of 60°C is an educational example.
- Preserve all three levels, with Explorer maintaining a meaningful engineering input set (at least 20 numerical options), Student progressively increasing depth, and Engineer exposing full controls. All levels use one solver.
- Do not confuse actual AeroDesign flight profiles M2/M3 with the four educational challenge types.
- Airspeed is prescribed input; electrical power changes do not automatically produce a new airspeed. Challenge results are heuristic educational scores.
- Keep site responsive and readable. Prefer SVG and browser-native lightweight animation for the aircraft, and Plotly for interactive graphs.
- Review every UI control for a meaningful action; no decorative or dead inputs. For Streamlit state, use callbacks if a button will modify a key already registered with a widget.
- Run `python -m pytest -q tests/test_model.py` and `python -m py_compile app.py aircraft.py thermal_model.py learning.py` after changes.
- Keep GitHub pull requests focused and explain changes to physics separately from changes to the UI.
