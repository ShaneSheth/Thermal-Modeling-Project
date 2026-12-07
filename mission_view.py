"""Mission playback view built from one completed thermal run."""
import math

import numpy as np

from aircraft import MissionPlayback, aircraft_html
from design_system import COLORS, STYLE_TOKENS
from thermal_model import Run


MISSION_CSS = f':root {{{STYLE_TOKENS}}}' + r'''
body.mission-playback{font-family:var(--font-ui);color:var(--text)}
.mission-stage{background:var(--surface);border-color:var(--line);border-radius:16px;font-variant-numeric:tabular-nums}
.mission-stage::before{display:none}
.mission-stage button,.mission-stage select,.mission-stage input{font:inherit}
.mission-stage button:focus-visible,.mission-stage select:focus-visible,.mission-stage input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.mission-bar,.mission-transport,.mission-trends,.mission-event{padding:12px 18px}
.mission-bar{display:flex;justify-content:space-between;align-items:center;gap:8px;font-family:var(--font-mono);font-size:12px}
.mission-bar #speed{white-space:nowrap}
.mission-id{color:var(--accent);font-weight:700}.mission-subtle{color:var(--muted)}
.mission-aircraft{display:grid;grid-template-columns:minmax(0,1fr) 168px;align-items:center;contain:inline-size;border-block:1px solid var(--line-soft);
  background:repeating-linear-gradient(0deg,transparent 0 27px,#93b7d00a 27px 28px),
    repeating-linear-gradient(90deg,transparent 0 27px,#93b7d00a 27px 28px),
    radial-gradient(ellipse at 50% 68%,#1b3145,#0b1523 78%)}
.mission-aircraft #aircraft{align-self:center}
.mission-playback .comp{transition:none}
.mission-readouts{display:grid;border-left:1px solid var(--line-soft);align-self:stretch;background:#0d1825a8}
.mission-component{display:grid;align-content:center;justify-items:start;gap:4px;text-align:left;padding:9px 13px;
  border:0;border-bottom:1px solid var(--line-soft);background:transparent;color:var(--text);cursor:pointer;min-width:0}
.mission-component:last-child{border-bottom:0}
.mission-component:hover{background:#17334a}
.mission-component[aria-pressed="false"] .component-id{opacity:.62}
.component-id{display:flex;align-items:center;gap:6px;font-size:11px;line-height:1.25;font-weight:750;letter-spacing:.04em}
.component-id::before{content:"";display:block;width:10px;height:2px;background:var(--component)}
.mission-temperature{font-family:var(--font-mono);font-size:clamp(17px,2.6vw,25px);font-weight:750;white-space:nowrap}
.mission-peak{font-size:10px;color:var(--muted);white-space:nowrap}
.mission-transport{display:grid;gap:6px;border-bottom:1px solid var(--line-soft);background:#0d1929}
.transport-row{display:flex;align-items:center;gap:12px;justify-content:space-between}
.transport-controls{display:flex;gap:8px;align-items:center}
.mission-playback #play{min-width:78px;padding:7px 14px;font-weight:750}
.mission-playback #rate{padding:6px 7px}
.mission-playback #clock{color:var(--text);font:700 clamp(11px,2.7vw,14px) var(--font-mono);white-space:nowrap}
.mission-track{display:grid;grid-template-areas:"track";align-items:center;height:24px}
.phase-track,.mission-playback #timeline{grid-area:track;width:100%;min-width:0;margin:0}
.phase-track{height:5px;border-radius:6px;background:#344f69;overflow:hidden}
.phase-takeoff{height:100%;width:var(--takeoff-share);background:#e9ba74}
.mission-playback #timeline{appearance:none;background:transparent;cursor:ew-resize;padding:0;height:24px}
.mission-playback #timeline::-webkit-slider-runnable-track{height:5px;background:transparent}
.mission-playback #timeline::-moz-range-track{height:5px;background:transparent}
.mission-playback #timeline::-webkit-slider-thumb{appearance:none;background:var(--accent);border:2px solid #142539;border-radius:50%;width:17px;height:17px;margin-top:-6px}
.mission-playback #timeline::-moz-range-thumb{background:var(--accent);border:2px solid #142539;border-radius:50%;width:13px;height:13px}
.phase-jumps{display:flex;gap:4px 16px;flex-wrap:wrap}
.phase-jump{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:var(--muted);font-size:11px!important;text-align:left;padding:2px 0;cursor:pointer}
.phase-jump::before{content:"";width:7px;height:7px;border-radius:2px;background:#527294}
.phase-jump.takeoff::before{background:#e9ba74}
.phase-jump[aria-current="true"],.phase-jump:hover{color:var(--text)}
.phase-jump[aria-current="true"]{text-decoration:underline;text-underline-offset:3px}
.mission-trends{padding-bottom:5px}
.trend-heading{display:flex;align-items:baseline;justify-content:space-between;gap:3px 10px;flex-wrap:wrap}
.trend-heading h2{margin:0;font-size:16px;font-weight:750}
.trend-heading span{font-size:11px;color:var(--muted)}
#missionChart{display:block;width:100%;height:235px;max-height:none;touch-action:pan-y;cursor:crosshair}
#missionChart text{fill:var(--muted);font:10px var(--font-mono)}
#missionChart line,#missionChart path{vector-effect:non-scaling-stroke}
.mission-grid{stroke:var(--line-soft);stroke-width:1}
.phase-edge{stroke:#bfa073;stroke-width:1;stroke-dasharray:3 4}
.phase-fill{fill:#c49a5720}
.mission-curve{stroke-width:2.35;stroke-linejoin:round;fill:none}
.mission-cursor{stroke:#e4eff6;stroke-width:1.25;stroke-dasharray:3 3}
.mission-marker{stroke:var(--canvas);stroke-width:1.45}
.mission-event{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px 16px;border-top:1px solid var(--line-soft)}
.mission-event h3{margin:0;color:var(--accent);font:700 11px var(--font-mono);letter-spacing:.05em;text-transform:uppercase}
.mission-event p{margin:4px 0 0;font-size:12px;line-height:1.4;min-height:2.8em}
.cooling-readouts{display:grid;grid-template-columns:repeat(3,auto);gap:7px 12px;font-size:11px;color:var(--muted);margin:0}
.cooling-readouts dt{line-height:1.2}.cooling-readouts dd{margin:3px 0 0;font:700 12px var(--font-mono);color:var(--text);white-space:nowrap}
.mission-stage .note{margin:0;background:transparent;padding:0 18px 9px;color:var(--muted);font-size:10px}
@media(max-width:640px){
  .mission-bar,.mission-transport,.mission-trends,.mission-event{padding-inline:11px}
  .mission-aircraft{grid-template-columns:minmax(0,1fr)}
  .mission-readouts{grid-template-columns:repeat(3,minmax(0,1fr));border-left:0;border-top:1px solid var(--line-soft)}
  .mission-component{padding:8px;border-bottom:0;border-right:1px solid var(--line-soft)}
  .mission-component:last-child{border-right:0}
  .mission-event{grid-template-columns:minmax(0,1fr)}
  .cooling-readouts{grid-template-columns:repeat(auto-fit,minmax(min(100%,72px),1fr))}
  .mission-playback #play,.mission-playback #rate{min-height:38px}
  .mission-track,.mission-playback #timeline{height:34px}
  .mission-stage .note{padding-inline:11px}
  #missionChart{height:198px}
}
@media(max-width:360px){
  .mission-bar{font-size:10px}.transport-row{gap:5px}
  .mission-playback #play{min-width:58px;padding-inline:8px}
}
'''


MISSION_SCRIPT = r'''
const chart = document.getElementById('missionChart');
const chartInk = document.getElementById('chartInk');
const phaseReadout = document.getElementById('phaseReadout');
const context = document.getElementById('missionContext');
const channelNames = ['motor', 'esc', 'battery'];
const seconds = total;
const takeoff = missionData.takeoffEnd;
const recordedEnd = missionData.recordedEnd;
const preferenceKey = missionData.preferenceKey;
let curves = missionData.visibleCurves;
if (preferenceKey) {
  try {
    const savedCurves = JSON.parse(sessionStorage.getItem(preferenceKey));
    if (Array.isArray(savedCurves)) curves = savedCurves.filter(name => channelNames.includes(name));
  } catch { /* Playback does not require browser storage. */ }
}
const pressed = new Set(curves);
const telemetry = channelNames.map(name => ({
  name,
  button: document.getElementById(name + 'Toggle'),
  readout: document.getElementById(name + 'Readout'),
  marker: document.getElementById(name + 'Marker'),
  color: missionData.colors[name],
}));
const phaseButtons = [...document.querySelectorAll('.phase-jump')];

function node(tag, attributes, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (text !== undefined) element.textContent = text;
  chartInk.appendChild(element);
  return element;
}

// Keep both endpoints and the extremes in each group of points for long runs.
function curvePoints(series) {
  const points = [0];
  const stride = Math.max(1, Math.ceil(series.length / 1000));
  for (let i = 1; i < series.length - 1; i += stride) {
    const end = Math.min(i + stride, series.length - 1);
    let low = i, high = i;
    for (let j = i + 1; j < end; j++) {
      if (series[j] < series[low]) low = j;
      if (series[j] > series[high]) high = j;
    }
    points.push(Math.min(low, high));
    if (low !== high) points.push(Math.max(low, high));
  }
  points.push(series.length - 1);
  return points;
}
const pointIndexes = Object.fromEntries(channelNames.map(name => [name, curvePoints(data[name])]));
const [minTemp, maxTemp] = missionData.temperatureExtent;
const spread = Math.max(maxTemp - minTemp, 1);
function axisStep(interval) {
  const base = 10 ** Math.floor(Math.log10(interval));
  return base * [1, 2, 2.5, 5, 10].find(multiplier => multiplier * base >= interval);
}
const step = axisStep(spread / 4);
const lowTemp = Math.floor((minTemp - .15) / step) * step;
const highTemp = Math.ceil((maxTemp + .15) / step) * step;
const display = {time: 0, temperatures: {}};
let plot;

function renderCursor() {
  if (!plot) return;
  const x = plot.x(display.time);
  plot.cursor.setAttribute('x1', x);
  plot.cursor.setAttribute('x2', x);
  for (const item of telemetry) {
    const value = display.temperatures[item.name];
    if (Number.isFinite(value)) {
      item.marker.setAttribute('cx', x);
      item.marker.setAttribute('cy', plot.y(value));
    }
    item.marker.style.display = pressed.has(item.name) && Number.isFinite(value) ? '' : 'none';
  }
}

function renderChart() {
  const width = chart.clientWidth;
  const height = chart.clientHeight;
  if (!(width > 0 && height > 0)) return;
  chart.setAttribute('viewBox', `0 0 ${width} ${height}`);
  chartInk.replaceChildren();

  const left = 39, right = width - 13, top = 18, bottom = height - 28;
  const x = time => left + (seconds ? (right - left) * time / seconds : 0);
  const y = value => bottom - (bottom - top) * (value - lowTemp) / (highTemp - lowTemp);
  if (takeoff > 0) node('rect', {x:left, y:top, width:x(takeoff)-left, height:bottom-top, class:'phase-fill'});
  if (takeoff > 0 && takeoff < seconds) node('line', {x1:x(takeoff), x2:x(takeoff), y1:top, y2:bottom, class:'phase-edge'});
  for (let value = lowTemp; value <= highTemp + step/10; value += step) {
    const py = y(value);
    node('line', {x1:left, x2:right, y1:py, y2:py, class:'mission-grid'});
    node('text', {x:left-6, y:py+3, 'text-anchor':'end'}, Number(value.toPrecision(8)));
  }
  const interval = seconds ? axisStep(seconds / (width < 480 ? 4 : 7)) : 1;
  for (let time = 0; time <= seconds; time += interval) {
    const px = x(time);
    node('line', {x1:px, x2:px, y1:bottom, y2:bottom+4, class:'mission-grid'});
    node('text', {x:px, y:bottom+17, 'text-anchor':px>right-24?'end':time===0?'start':'middle'},
      Number(time.toPrecision(6)) + ' s');
  }
  node('text', {x:left, y:11}, '°C');
  for (const item of telemetry) {
    const values = data[item.name];
    let drawing = false;
    const path = [];
    for (const index of pointIndexes[item.name]) {
      const value = values[index];
      if (!Number.isFinite(value)) {
        drawing = false;
        continue;
      }
      path.push(`${drawing?'L':'M'}${x(data.time[index]).toFixed(2)},${y(value).toFixed(2)}`);
      drawing = true;
    }
    item.trace = node('path', {d:path.join(' '), stroke:item.color, class:'mission-curve'});
    item.trace.style.display = pressed.has(item.name) ? '' : 'none';
  }
  const cursor = document.getElementById('chartCursor');
  cursor.setAttribute('y1', top);
  cursor.setAttribute('y2', bottom);
  plot = {x, y, left, right, cursor};
  for (const item of telemetry) {
    item.marker.setAttribute('fill', item.color);
  }
  renderCursor();
}

function updateContext({time, temperatures}) {
  const inTakeoff = time < takeoff || takeoff === seconds;
  const phase = !seconds ? 'Flight start' : inTakeoff ? 'Takeoff' : 'Cruise';
  phaseReadout.textContent = phase;
  for (const button of phaseButtons) {
    button.setAttribute('aria-current', String(button.dataset.phase === phase));
  }

  let explanation;
  if (recordedEnd !== null && time >= recordedEnd) {
    explanation = `Recorded airspeed ends at ${recordedEnd.toFixed(1)} s. The model holds the last recorded speed here.`;
  } else if (time < .05) {
    explanation = `All three components start at the ${data.ambient} °C ambient temperature. Watch which rises first.`;
  } else if (inTakeoff) {
    explanation = 'The model applies takeoff power. Compare how quickly each component warms.';
  } else if (takeoff > 0 && time - takeoff < 12) {
    explanation = `Cruise power starts at ${takeoff} s. Look for a change in the temperature slopes.`;
  } else {
    const hottest = telemetry.reduce((peak, item) => temperatures[item.name] > temperatures[peak.name] ? item : peak);
    const measured = temperatures[hottest.name];
    const intervalStart = Math.max(takeoff, time - 10);
    const past = interp(data[hottest.name], intervalStart);
    const change = measured - past;
    const label = missionData.names[hottest.name];
    const interval = time - takeoff < 10 ? 'since cruise began' : 'over the last 10 s';
    explanation = Math.abs(change) < .05
      ? `${label} changed by less than 0.05 °C ${interval}. Compare it with the other traces.`
      : `${label} ${change > 0 ? 'warmed' : 'cooled'} by ${Math.abs(change).toFixed(1)} °C ${interval}.`;
  }
  if (context.textContent !== explanation) context.textContent = explanation;
}

for (const item of telemetry) {
  item.button.setAttribute('aria-pressed', String(pressed.has(item.name)));
  item.button.addEventListener('click', () => {
    if (pressed.has(item.name)) pressed.delete(item.name);
    else pressed.add(item.name);
    item.button.setAttribute('aria-pressed', String(pressed.has(item.name)));
    if (item.trace) item.trace.style.display = pressed.has(item.name) ? '' : 'none';
    renderCursor();
    if (preferenceKey) {
      try { sessionStorage.setItem(preferenceKey, JSON.stringify([...pressed])); } catch {}
    }
  });
}
for (const button of phaseButtons) {
  button.addEventListener('click', () => window.thermalPlayback.seek(Number(button.dataset.time)));
}
chart.addEventListener('click', event => {
  if (!plot) return;
  const selected = (event.clientX - chart.getBoundingClientRect().left - plot.left) / (plot.right - plot.left);
  window.thermalPlayback.seek(selected * seconds);
});

const coolingFields = Object.entries(missionData.cooling).map(([id, series]) => [document.getElementById(id), series]);
document.addEventListener('thermal:frame', event => {
  const {time, temperatures} = event.detail;
  display.time = time;
  display.temperatures = temperatures;
  for (const item of telemetry) {
    item.readout.textContent = temperatures[item.name].toFixed(1) + ' °C';
  }
  for (const [element, series] of coolingFields) element.textContent = interp(series, time).toFixed(1);
  renderCursor();
  updateContext(event.detail);
});
new ResizeObserver(renderChart).observe(chart);
renderChart();

// Streamlit's HTML frame has a fixed height unless the embedded view reports its layout.
const missionStage = document.querySelector('.mission-stage');
if (window.frameElement) {
  new ResizeObserver(() => {
    const height = Math.ceil(missionStage.getBoundingClientRect().height);
    window.frameElement?.style.setProperty('--mission-frame-height', height + 'px');
  }).observe(missionStage);
}
'''


def _phase_controls(takeoff: float, duration: float) -> str:
    phases = []
    if takeoff > 0:
        phases.append(('Takeoff', 0., takeoff))
    if takeoff < duration:
        phases.append(('Cruise', takeoff, duration))
    return ''.join(
        f'<button type="button" class="phase-jump {name.lower()}" data-time="{start}" '
        f'data-phase="{name}" aria-label="Jump to {name.lower()} at {start:g} seconds">'
        f'{name} <span>{start:g}–{end:g} s</span></button>'
        for name, start, end in phases
    )


def mission_playback_html(run: Run, *, level='Explorer', storage_key=None, run_id=None,
                          autoplay=False, visible_curves=None) -> str:
    """Render the cutaway, timeline and thermal telemetry inside one playback frame."""
    duration = float(run.time[-1])
    takeoff = min(duration, float(run.p[f'm{run.mission}']['takeoffDuration']))
    takeoff_share = takeoff / duration if duration else 0.
    disabled = ' disabled' if not duration else ''
    series = run.temperatures
    names = {name.lower(): name for name in series}
    controls = []
    for name, temperatures in series.items():
        key = name.lower()
        controls.append(
            f'<button id="{key}Toggle" type="button" class="mission-component" aria-pressed="true" '
            f'aria-controls="missionChart" aria-labelledby="{key}Name" '
            f'aria-describedby="{key}Readout {key}Peak curve-control-hint" style="--component:{COLORS[name]}">'
            f'<span class="component-id" id="{key}Name">{name}</span>'
            f'<span class="mission-temperature" id="{key}Readout">— °C</span>'
            f'<span class="mission-peak" id="{key}Peak">Peak {np.max(temperatures):.1f} °C</span></button>'
        )

    source = 'Recorded airspeed' if run.p['sim']['speedSource'] == 'Recorded' else 'Constant airspeed input'
    multiplier = run.p['sim']['speedMultiplier']
    if multiplier != 1:
        source += f' ×{multiplier:g}'
    before = f'''<header class="mission-bar">
        <div><span class="mission-id">M{run.mission}</span> <span class="mission-subtle">· {source} · {run.ambient:g} °C ambient</span></div>
        <span id="speed">— m/s</span>
      </header>
      <div class="mission-aircraft">'''
    cooling = {'heatLoss': (run.conv_motor + run.conv_esc + run.conv_battery).tolist()}
    cooling_html = '<div><dt>Heat to air (W)</dt><dd id="heatLoss">—</dd></div>'
    if level != 'Explorer':
        cooling.update(hMotor=run.h_motor.tolist(), hEsc=run.h_esc.tolist())
        cooling_html += ('<div><dt>Motor h (W/m²K)</dt><dd id="hMotor">—</dd></div>'
                         '<div><dt>ESC h (W/m²K)</dt><dd id="hEsc">—</dd></div>')
    after = f'''<section class="mission-readouts" aria-label="Component temperatures and chart visibility">
        {''.join(controls)}</section></div>
      <section class="mission-transport" aria-label="Flight timeline">
        <div class="transport-row">
          <div class="transport-controls">
            <button type="button" id="play" class="play"{disabled}>▶ Play</button>
            <select id="rate" aria-label="Playback speed" style="background:#142539;color:var(--text);border:1px solid var(--line);border-radius:7px">
              <option value="1">1×</option><option value="4">4×</option><option value="8" selected>8×</option><option value="16">16×</option>
            </select>
          </div>
          <span id="clock" aria-label="Flight time">0:00.0</span>
        </div>
        <div class="mission-track">
          <div class="phase-track" aria-hidden="true" style="--takeoff-share:{takeoff_share:.8%}"><div class="phase-takeoff"></div></div>
          <input id="timeline" type="range" min="0" max="{duration}" value="0" step="any" aria-label="Scrub flight time"{disabled}/>
        </div>
        <div class="phase-jumps">{_phase_controls(takeoff,duration)}</div>
      </section>
      <section class="mission-trends" aria-labelledby="temperature-chart-title">
        <div class="trend-heading"><h2 id="temperature-chart-title">Temperature through flight</h2>
          <span id="curve-control-hint">Select a readout to toggle its curve</span></div>
        <svg id="missionChart" role="img" aria-label="Temperature versus flight time for the motor, ESC and battery with a synchronized flight cursor">
          <g id="chartInk"></g><line id="chartCursor" class="mission-cursor"/>
          <circle id="motorMarker" r="4" class="mission-marker"/>
          <circle id="escMarker" r="4" class="mission-marker"/>
          <circle id="batteryMarker" r="4" class="mission-marker"/>
        </svg>
      </section>
      <section class="mission-event" aria-label="What to observe">
        <div><h3 id="phaseReadout">Flight phase</h3><p id="missionContext"></p></div>
        <dl class="cooling-readouts">{cooling_html}</dl>
      </section>
      <p class="note">Illustrative airflow · Temperatures calculated by the thermal model</p>'''

    # Keep actual extrema as the chart bounds even when long curves use fewer SVG points.
    finite = [values[np.isfinite(values)] for values in series.values()]
    extent = [float(min(values.min() for values in finite)), float(max(values.max() for values in finite))]
    recorded_end = run.sampled_end if run.held_seconds > 0 and math.isfinite(run.sampled_end) else None
    payload = {
        'takeoffEnd': takeoff, 'recordedEnd': recorded_end, 'names': names,
        'colors': {key: COLORS[name] for key, name in names.items()},
        'temperatureExtent': extent, 'cooling': cooling,
        'visibleCurves': list(names) if visible_curves is None else [name.lower() for name in visible_curves],
        'preferenceKey': storage_key + ':curves' if storage_key else None,
    }
    return aircraft_html(run, mission=MissionPlayback(
        before_aircraft=before, after_aircraft=after, css=MISSION_CSS, script=MISSION_SCRIPT,
        payload=payload, autoplay=autoplay, storage_key=storage_key, run_id=run_id,
    ))
