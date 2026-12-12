# Aircraft Propulsion Workshop and Simulator: design revision
- Welcome: explain mission challenge; remove affiliation and decorative header/footer labels.
- Inside: whole-aircraft transparent view, visible structural surface edges, 3D camera focus on each component, overview reset and optional side cutaway.
- Engineering Sandbox: engineering drafting grid, specific starter configuration (35°C ambient, restricted cooling, larger propeller, standard ESC), optional starter flight, one-part-at-a-time choices, baseline bench comparison.
- Fly: autopilot by default, manual optional; closed-loop throttle and route steering; selectable cruise target, climb aggressiveness, exposed-component cooling factor. Telemetry and goals shown alongside; corrected bank sign. No changes to model component ratings or original MATLAB/Python baseline.
- Debrief: actual course result, peak temperatures/first limit crossing, pack and motor current, heat-loss energy, remaining charge, one-change prescribed bench comparisons for battery, motor, ESC, propeller and cooling. Bench comparisons are not predictions of a repeat flight.
- Static GitHub Pages; maintain prior deployment until tests pass.
- Model limits: illustrative components and geometry; no measured maps, local hotspot prediction, full aircraft dynamics, drag/weight effect of component choices or cooling geometry. Autopilot uses the same simplified flight plant as manual mode. Classroom limits are not manufacturer safety limits.
