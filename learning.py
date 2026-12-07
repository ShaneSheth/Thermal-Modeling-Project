"""Dynamic, traceable physics explanations from actual model outputs."""
import numpy as np
from thermal_model import Run,analyse


def insights(r: Run, level='Explorer'):
    a=analyse(r)
    peaks=a['peaks']; rises=a['rises']; margins=a['margins']
    hottest=max(peaks,key=peaks.get)
    largest_rise=max(rises,key=rises.get)
    smallest_rise=min(rises,key=rises.get)
    limiting=min(margins,key=margins.get)
    takeoff=r.p[f'm{r.mission}']['takeoffDuration']
    start={name:float(np.interp(takeoff,r.time,temp)-temp[0]) for name,temp in r.temperatures.items()}
    quickest=max(start,key=start.get)
    cap={name:r.p[name.lower()]['mass']*r.p[name.lower()]['cp'] for name in ('Motor','ESC','Battery')}
    low_cap=min(cap,key=cap.get)
    lead=f"{hottest} reached the highest peak temperature ({peaks[hottest]:.1f}°C)."
    core=[
      ("What got hottest?", lead+f" {largest_rise} also had the largest rise above the starting temperature (+{rises[largest_rise]:.1f}°C)."),
      ("What happened during takeoff?",f"{quickest} warmed most during takeoff (+{start[quickest]:.1f}°C over the first {takeoff:g} seconds). Look for the change when the aircraft switches to cruise."),
      ("Which part has the least thermal margin?",f"{limiting} is closest to its configured demonstration temperature threshold ({margins[limiting]:+.1f}°C margin). These thresholds are not verified manufacturer ratings."),
      ("What could you change next?",f"Try increasing airflow by 20% and rerunning the same flight. Compare {largest_rise}'s peak temperature, keeping electrical power unchanged."),
    ]
    if level in ('Student','Engineer'):
      core.append(("Why might components respond differently?",f"{low_cap} has the smallest lumped thermal capacitance ({cap[low_cap]:.0f} J/K). With equal net heating, lower mass × specific heat causes a faster temperature change."))
      core.append(("How much energy was transferred?",f"The model predicts {a['total_convection']/1000:.1f} kJ of net convective heat transfer to the ambient air across the three components."))
    if level=='Engineer':
      core.append(("What the model does not resolve", "External convection uses an approximate laminar flat-plate correlation. The model does not resolve propwash, internal conduction, component hotspots, pressure losses, or the power required to generate airspeed."))
      core.append(("Prescribed airspeed", f"The mean prescribed speed is {a['mean_speed']:.2f} m/s. This is an input to the cooling model, not a speed predicted from electrical power or thrust."))
    return core


def compare(a:Run,b:Run):
    x=analyse(a);y=analyse(b)
    return {k:y['peaks'][k]-x['peaks'][k] for k in ('Motor','ESC','Battery')}
