"""Faithful Python port of the Revision 4 MATLAB lumped-capacitance solver.

Educational assumptions: prescribed flight-speed history; flat-plate convection
approximation for motor/ESC; battery effective constant h; no propwash/CFD.
All numerical input units are SI, except ambient temperature in Celsius.
"""
from __future__ import annotations
from copy import deepcopy
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any
import numpy as np
from scipy.io import loadmat

DATA_FILE = Path(__file__).resolve().parent / "V1_freeze (1).mat"

DEFAULTS: dict[str, dict[str, Any]] = {
    'm2': {'voltageTakeoff': 33.6, 'voltageCruise': 33.6, 'currentTakeoff': 45.71,
           'currentCruise': 25.26, 'motorEfficiency': .94, 'takeoffDuration': 7.95,
           'cruiseDuration': 294.6},
    'm3': {'voltageTakeoff': 29.4, 'voltageCruise': 29.4, 'currentTakeoff': 32.55,
           'currentCruise': 29.62, 'motorEfficiency': .92, 'takeoffDuration': 6.65,
           'cruiseDuration': 214.8},
    'air': {'rho': 1.18, 'mu': 1.85e-5, 'Pr': .71, 'k': .026},
    'motor': {'mass': .595, 'cp': 600., 'area': .0183, 'length': .067, 'constantH': 75.},
    'esc': {'efficiency': .98, 'mass': .150, 'cp': 700., 'area': .0065,
            'length': .071, 'constantH': 75.},
    'battery': {'mass': 1.04, 'cp': 1000., 'area': .04236, 'h': 5.,
                'resistanceTakeoff': .024, 'resistanceCruise': .024},
    'sim': {'timeStep': .1, 'durationMode': 'Auto', 'finalTime': 303.,
            'coolingMode': 'Velocity dependent', 'speedSource': 'Recorded',
            'speedMultiplier': 1., 'constantSpeed': 24.9,
            'timeSource': 'Recorded timestamps', 'sampleRateHz': 20.},
    'limits': {'motor': 60., 'esc': 60., 'battery': 60.}
}


def defaults() -> dict:
    return deepcopy(DEFAULTS)


@lru_cache(maxsize=1)
def flight_data() -> dict:
    obj = loadmat(DATA_FILE, simplify_cells=True, variable_names=['bestPlane'])['bestPlane']
    return {m: (np.asarray(obj[f'{m}Results']['performance']['t'], dtype=float).reshape(-1),
                np.asarray(obj[f'{m}Results']['performance']['V'], dtype=float).reshape(-1))
            for m in ('m2', 'm3')}


def validate(p: dict, mission: int, ambient_c: float):
    if mission not in (2, 3):
        raise ValueError('Flight profile must be M2 or M3')
    if not np.isfinite(ambient_c):
        raise ValueError('Ambient temperature must be finite')
    positive = {'air': ('rho','mu','Pr','k'), 'motor': ('mass','cp','area','length'),
                'esc': ('mass','cp','area','length'), 'battery': ('mass','cp','area'),
                'sim': ('timeStep','sampleRateHz')}
    nonnegative = {'motor': ('constantH',), 'esc': ('constantH',),
                   'battery': ('h','resistanceTakeoff','resistanceCruise'),
                   'sim': ('finalTime','speedMultiplier','constantSpeed')}
    for section, keys in positive.items():
        for k in keys:
            v=p[section][k]
            if not np.isfinite(v) or v<=0:
                raise ValueError(f'{section}.{k} must be positive')
    for section, keys in nonnegative.items():
        for k in keys:
            v=p[section][k]
            if not np.isfinite(v) or v<0:
                raise ValueError(f'{section}.{k} must be nonnegative')
    if p['sim']['timeStep']>10:
        raise ValueError('Time step must be <=10 seconds')
    for m in ('m2', 'm3'):
        s=p[m]
        for k in ('voltageTakeoff','voltageCruise','currentTakeoff','currentCruise','takeoffDuration','cruiseDuration'):
            if not np.isfinite(s[k]) or s[k]<0:
                raise ValueError(f'{m}.{k} must be nonnegative')
        if not 0<=s['motorEfficiency']<=1:
            raise ValueError(f'{m} motor efficiency must be between 0 and 1')
    if not 0<=p['esc']['efficiency']<=1:
        raise ValueError('ESC efficiency must be between 0 and 1')
    for k,v in p['limits'].items():
        if not np.isfinite(v) or v<=-273.15:
            raise ValueError(f'{k} limit must exceed absolute zero')
    duration = (p[f'm{mission}']['takeoffDuration']+p[f'm{mission}']['cruiseDuration']) if p['sim']['durationMode']=='Auto' else p['sim']['finalTime']
    if duration<=0 or duration/p['sim']['timeStep']>300000:
        raise ValueError('Duration must be positive and have at most 300,000 numerical steps')


def _euler(time: np.ndarray, initial: float, capacity: float, area: float, h: np.ndarray, q: np.ndarray) -> np.ndarray:
    # Match MATLAB's explicit Euler update; loops only through ~3,000 points by default.
    T=np.empty(len(time)); T[0]=initial
    dt=np.diff(time)
    for i in range(len(time)-1):
        T[i+1]=T[i]+dt[i]*(q[i]-h[i]*area*(T[i]-initial))/capacity
    return T-273.15


@dataclass
class Run:
    mission: int
    ambient: float
    p: dict
    time: np.ndarray
    motor: np.ndarray
    esc: np.ndarray
    battery: np.ndarray
    velocity: np.ndarray
    h_motor: np.ndarray
    h_esc: np.ndarray
    h_battery: np.ndarray
    q_motor: np.ndarray
    q_esc: np.ndarray
    q_battery: np.ndarray
    conv_motor: np.ndarray
    conv_esc: np.ndarray
    conv_battery: np.ndarray
    sampled_end: float
    held_seconds: float

    @property
    def temperatures(self) -> dict[str, np.ndarray]:
        return {'Motor': self.motor, 'ESC': self.esc, 'Battery': self.battery}


def simulate(mission: int=2, ambient_c: float=25., params: dict|None=None) -> Run:
    p=deepcopy(params if params is not None else DEFAULTS)
    validate(p, mission, ambient_c)
    s=p[f'm{mission}']; sim=p['sim']
    duration=(s['takeoffDuration']+s['cruiseDuration']) if sim['durationMode']=='Auto' else sim['finalTime']
    time=np.arange(0, duration, sim['timeStep'], dtype=float)
    if not len(time) or time[-1]<duration-1e-9: time=np.append(time, duration)
    if sim['speedSource']=='Recorded':
        rt,rv=flight_data()[f'm{mission}']
        if sim['timeSource']!='Recorded timestamps':
            rt=np.arange(len(rv))/sim['sampleRateHz']
        keep=np.r_[True,np.diff(rt)>0]
        rt=rt[keep];rv=rv[keep]
        v=np.interp(time, rt, np.maximum(rv,0))
        sampled_end=float(rt[-1]); held_seconds=max(0.,duration-sampled_end)
    else:
        v=np.full_like(time,float(sim['constantSpeed']))
        sampled_end=float('nan');held_seconds=0.
    v=np.maximum(0,v*sim['speedMultiplier'])
    def plate_h(length):
        Re=p['air']['rho']*v*length/p['air']['mu']
        Nu=.664*np.sqrt(Re)*p['air']['Pr']**(1/3)
        return Nu*p['air']['k']/length
    hm=(plate_h(p['motor']['length']) if sim['coolingMode']=='Velocity dependent' else np.full_like(v,p['motor']['constantH']))
    he=(plate_h(p['esc']['length']) if sim['coolingMode']=='Velocity dependent' else np.full_like(v,p['esc']['constantH']))
    hb=np.full_like(v,p['battery']['h'])
    elec_takeoff=s['voltageTakeoff']*s['currentTakeoff']
    elec_cruise=s['voltageCruise']*s['currentCruise']
    is_takeoff=time<s['takeoffDuration']
    def phase(a,b): return np.where(is_takeoff,a,b)
    qm=phase(elec_takeoff,elec_cruise)*p['esc']['efficiency']*(1-s['motorEfficiency'])
    qe=phase(elec_takeoff,elec_cruise)*(1-p['esc']['efficiency'])
    qb=phase(s['currentTakeoff']**2*p['battery']['resistanceTakeoff'],s['currentCruise']**2*p['battery']['resistanceCruise'])
    temp0=ambient_c+273.15
    motor=_euler(time,temp0,p['motor']['mass']*p['motor']['cp'],p['motor']['area'],hm,qm)
    esc=_euler(time,temp0,p['esc']['mass']*p['esc']['cp'],p['esc']['area'],he,qe)
    battery=_euler(time,temp0,p['battery']['mass']*p['battery']['cp'],p['battery']['area'],hb,qb)
    return Run(mission,ambient_c,p,time,motor,esc,battery,v,hm,he,hb,qm,qe,qb,
               hm*p['motor']['area']*(motor-ambient_c),
               he*p['esc']['area']*(esc-ambient_c),
               hb*p['battery']['area']*(battery-ambient_c),
               sampled_end,held_seconds)


def analyse(r: Run) -> dict:
    t=r.time;p=r.p;s=p[f'm{r.mission}']
    takeoff=t<s['takeoffDuration']
    watts=np.where(takeoff,s['voltageTakeoff']*s['currentTakeoff'],s['voltageCruise']*s['currentCruise'])
    peaks={n:float(np.max(x)) for n,x in r.temperatures.items()}
    final={n:float(x[-1]) for n,x in r.temperatures.items()}
    limits={n:float(p['limits'][n.lower()]) for n in r.temperatures}
    margins={n:limits[n]-peaks[n] for n in peaks}
    rises={n:max(0.,peaks[n]-r.ambient) for n in peaks}
    conv={n:float(np.trapezoid(x,t)) for n,x in [('Motor',r.conv_motor),('ESC',r.conv_esc),('Battery',r.conv_battery)]}
    gen={n:float(np.trapezoid(x,t)) for n,x in [('Motor',r.q_motor),('ESC',r.q_esc),('Battery',r.q_battery)]}
    total_input=float(np.trapezoid(watts,t))
    shaft=float(np.trapezoid(watts*p['esc']['efficiency']*s['motorEfficiency'],t))
    return dict(peaks=peaks,final=final,limits=limits,margins=margins,rises=rises,
                convection=conv,generation=gen,total_convection=sum(conv.values()),
                electrical_j=total_input,shaft_j=shaft,mean_speed=float(np.trapezoid(r.velocity,t)/(t[-1]-t[0])),
                duration=float(t[-1]-t[0]),closest=min(margins,key=margins.get),
                all_safe=all(m>=0 for m in margins.values()),
                peak_rise=max(rises.values()),sum_rise=sum(rises.values()))


def challenge_score(r: Run, baseline: Run, choice: int, target_speed: float=20., min_shaft_ratio: float=.85) -> dict:
    """Illustrative classroom scores; not physics-based optimal aircraft design."""
    a=analyse(r);b=analyse(baseline)
    speed_ok=a['mean_speed']>=target_speed
    power_ok=a['shaft_j']>=min_shaft_ratio*b['shaft_j']
    limit_ok=a['all_safe']
    passed=False; score=0.
    if choice==1:
        cap={k:min(v,60.) for k,v in a['limits'].items()}
        h=min(cap[k]-a['peaks'][k] for k in cap)
        passed=h>=0 and speed_ok
        score=np.clip(60+40*max(0,h)/35,0,100)
        criterion='Keep all peaks below 60°C (or their lower specified threshold) while meeting the prescribed mean airspeed.'
    elif choice==2:
        passed=limit_ok and speed_ok and power_ok
        score=100*np.clip((a['peaks']['Motor']-r.ambient)/max(1,a['limits']['Motor']-r.ambient),0,1)
        criterion='Approach the motor’s demonstration limit while preserving thermal margins, mean airspeed, and modeled shaft output.'
    elif choice==3:
        passed=limit_ok and speed_ok and power_ok
        score=np.clip(70+30*(1-a['sum_rise']/max(1e-6,b['sum_rise'])),0,100)
        criterion='Minimize the combined component peak rises, holding the output and airspeed proxies above the minimum.'
    elif choice==4:
        passed=limit_ok and speed_ok and power_ok
        score=np.clip(70+15*(1-a['peak_rise']/max(1e-6,b['peak_rise']))+15*(1-a['electrical_j']/max(1e-6,b['electrical_j'])),0,100)
        criterion='Trade off peak rise and input electrical energy, while maintaining modeled output and prescribed airspeed.'
    else: raise ValueError('Challenge must be 1–4')
    return {'passed':bool(passed),'score':round(float(score if passed else 0),1),
            'criteria':criterion,'speed_ok':bool(speed_ok),'power_ok':bool(power_ok),
            'limit_ok':bool(limit_ok),'target_speed':target_speed,'required_shaft_ratio':min_shaft_ratio}
