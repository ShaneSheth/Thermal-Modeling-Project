"""Approximate, coupled propulsion *teaching* model.

Catalog entries are illustrative, NOT manufacturer datasheets. Steady DC
motor, lumped battery, and simplified prop coefficients. No flight dynamics,
structural checks, measured efficiency maps, or validated operating limits.
The original thermal_model.simulate remains the reference thermal baseline.
"""
from __future__ import annotations
from dataclasses import dataclass
import math
import numpy as np


@dataclass(frozen=True)
class Motor:
    name: str
    kv: float                      # rpm / V
    winding_ohm: float
    no_load_a: float
    example_max_a: float


@dataclass(frozen=True)
class Battery:
    name: str
    cells: int
    capacity_ah: float
    internal_ohm: float
    example_max_a: float


@dataclass(frozen=True)
class Propeller:
    name: str
    diameter_m: float
    pitch_m: float
    ct0: float
    cp0: float


MOTORS = {
    "Low-KV / high-torque (example)": Motor("Low-KV / high-torque (example)", 320, .075, 1.2, 55),
    "Balanced motor (example)": Motor("Balanced motor (example)", 450, .055, 1.6, 65),
    "High-KV / high-speed (example)": Motor("High-KV / high-speed (example)", 600, .040, 2.0, 75),
}
BATTERIES = {
    "6S 3300 mAh (example)": Battery("6S 3300 mAh (example)", 6, 3.3, .024, 65),
    "8S 3300 mAh (example)": Battery("8S 3300 mAh (example)", 8, 3.3, .024, 65),
    "8S 5000 mAh (example)": Battery("8S 5000 mAh (example)", 8, 5.0, .018, 90),
}
PROPELLERS = {
    '15 × 8 in (example)': Propeller('15 × 8 in (example)', .381, .2032, .105, .050),
    '17 × 8 in (example)': Propeller('17 × 8 in (example)', .4318, .2032, .110, .054),
    '18 × 10 in (example)': Propeller('18 × 10 in (example)', .4572, .2540, .115, .058),
}


@dataclass(frozen=True)
class Choice:
    motor: str = "Balanced motor (example)"
    battery: str = "8S 3300 mAh (example)"
    propeller: str = "17 × 8 in (example)"
    esc_efficiency: float = .98

    def validate(self) -> None:
        if self.motor not in MOTORS or self.battery not in BATTERIES or self.propeller not in PROPELLERS:
            raise ValueError("Select components from the illustrative catalog.")
        if not .5 <= self.esc_efficiency <= 1:
            raise ValueError("ESC efficiency must lie between 0.5 and 1.")


@dataclass(frozen=True)
class OperatingPoint:
    rpm: float
    torque_nm: float
    thrust_n: float
    current_a: float           # battery current
    motor_current_a: float
    terminal_v: float
    electrical_w: float        # at battery terminals
    shaft_w: float
    motor_heat_w: float
    esc_heat_w: float
    battery_heat_w: float
    motor_efficiency: float
    propeller_efficiency: float
    warnings: tuple[str, ...]


def _coefficients(prop: Propeller, rpm: float, airspeed: float) -> tuple[float, float]:
    n = max(0., rpm) / 60.
    j = max(0., airspeed) / max(n * prop.diameter_m, 1e-9)
    # Teaching approximation; no windmilling, reverse thrust, or airfoil lookup.
    ct = prop.ct0 * max(0., 1. - j / 1.10)
    cp = prop.cp0 * (.72 + .28 * max(0., 1. - j / 1.0))
    return ct, cp


def solve_point(
    choice: Choice, throttle: float, airspeed: float = 0.,
    soc: float = 1., rho: float = 1.18
) -> OperatingPoint:
    """Solve a single quasi-steady motor/prop load intersection by bisection.

    ESC duty approximates applied motor voltage. Battery current is inferred
    from the motor's input through ESC efficiency. Battery voltage sags under
    load; this is solved iteratively at each candidate RPM.
    """
    choice.validate()
    if not (0 <= throttle <= 1 and 0 <= soc <= 1 and 0 <= airspeed <= 100 and rho > 0):
        raise ValueError("Throttle, SOC, airspeed, or density out of range.")
    motor = MOTORS[choice.motor]
    battery = BATTERIES[choice.battery]
    prop = PROPELLERS[choice.propeller]
    ocv = battery.cells * (3.3 + .9 * soc)
    kt = 60. / (2 * math.pi * motor.kv)
    if throttle == 0 or soc == 0:
        return OperatingPoint(0.,0.,0.,0.,0.,ocv,0.,0.,0.,0.,0.,0.,0.,())

    def at_rpm(rpm: float):
        omega = rpm * 2 * math.pi / 60
        vb = ocv
        im = 0.
        ib = 0.
        for _ in range(25):
            im = max(0., (throttle * vb - kt * omega) / motor.winding_ohm)
            ib = throttle * im / choice.esc_efficiency
            next_v = max(0., ocv - ib * battery.internal_ohm)
            if abs(next_v - vb) < 1e-6:
                vb = next_v
                break
            vb = .5 * vb + .5 * next_v
        # Evaluate currents on the settled voltage.
        im = max(0., (throttle * vb - kt * omega) / motor.winding_ohm)
        ib = throttle * im / choice.esc_efficiency
        vb = max(0., ocv - ib * battery.internal_ohm)
        shaft_torque = max(0., kt * (im - motor.no_load_a))
        ct, cp = _coefficients(prop, rpm, airspeed)
        n = rpm / 60.
        prop_shaft_w = cp * rho * n**3 * prop.diameter_m**5
        prop_torque = prop_shaft_w / max(omega, 1e-12)
        thrust = ct * rho * n**2 * prop.diameter_m**4
        return shaft_torque, prop_torque, vb, im, ib, thrust

    low, high = 0., ocv * throttle * motor.kv
    for _ in range(55):
        mid = (low + high) / 2
        tm, tp, *_ = at_rpm(mid)
        if tm > tp:
            low = mid
        else:
            high = mid
    rpm = (low + high) / 2
    tm, tp, vb, im, ib, thrust = at_rpm(rpm)
    omega = rpm * 2 * math.pi / 60
    shaft_w = tm * omega
    electrical_w = vb * ib
    motor_input = throttle * vb * im
    esc_heat = max(0., electrical_w - motor_input)
    motor_heat = max(0., motor_input - shaft_w)
    batt_heat = ib * ib * battery.internal_ohm
    motor_eff = shaft_w / motor_input if motor_input > 0 else 0.
    prop_eff = thrust * airspeed / shaft_w if shaft_w > 0 else 0.
    warnings = []
    if ib > battery.example_max_a:
        warnings.append("Battery current exceeds its illustrative example rating.")
    if im > motor.example_max_a:
        warnings.append("Motor current exceeds its illustrative example rating.")
    if vb < battery.cells * 3.3:
        warnings.append("Terminal voltage is below the illustrative low-voltage threshold.")
    return OperatingPoint(
        float(rpm),float(tm),float(thrust),float(ib),float(im),float(vb),
        float(electrical_w),float(shaft_w),float(motor_heat),float(esc_heat),
        float(batt_heat),float(motor_eff),float(min(1.,max(0.,prop_eff))),
        tuple(warnings)
    )


def motor_curve(choice: Choice, soc: float = 1., count: int = 120) -> dict:
    """Motor's idealized torque-speed characteristic at nominal pack voltage.

    This is a fixed-voltage motor curve, NOT a measured efficiency map.
    """
    choice.validate()
    m = MOTORS[choice.motor]
    b = BATTERIES[choice.battery]
    v = b.cells * (3.3 + .9 * soc)
    rpm = np.linspace(0, v * m.kv, count)
    omega = rpm * 2 * np.pi / 60
    kt = 60 / (2 * np.pi * m.kv)
    current = np.maximum(0, (v - kt * omega) / m.winding_ohm)
    torque = kt * np.maximum(0, current - m.no_load_a)
    shaft = torque * omega
    electrical = current * v
    efficiency = np.divide(shaft, electrical, out=np.zeros_like(shaft),where=electrical>0)
    return dict(rpm=rpm,torque_nm=torque,shaft_w=shaft,
                electrical_w=electrical,efficiency=np.clip(efficiency,0,1),current_a=current)


def mission_trace(choice: Choice, reference, *, takeoff_throttle: float = .82,
                  cruise_throttle: float = .58, initial_soc: float = 1.,
                  capacity_retention: float = 1., sample_period_s: float = 1.) -> dict[str, np.ndarray]:
    """Replay a *prescribed* M2/M3 airspeed history through a coupled system.

    This does NOT predict aircraft speed or control a flight. Power, losses,
    SOC and lumped temperatures are computed from the chosen components.
    """
    choice.validate()
    if not 0 <= initial_soc <= 1 or not 0 <= takeoff_throttle <= 1 or not 0 <= cruise_throttle <= 1:
        raise ValueError("SOC and throttle must be within 0–1.")
    if not 0.5 <= capacity_retention <= 1:
        raise ValueError("Capacity retention must be between 50% and 100%.")
    t0 = np.asarray(reference.time,dtype=float)
    t = np.arange(t0[0],t0[-1],sample_period_s)
    t = np.r_[t,t0[-1]] if not len(t) or t[-1] != t0[-1] else t
    velocity = np.interp(t,t0,reference.velocity)
    phase_end = reference.p[f'm{reference.mission}']['takeoffDuration']
    th = np.where(t<phase_end,takeoff_throttle,cruise_throttle)
    keys = ['soc','rpm','amps','battery_v','thrust_n','electrical_w','shaft_w',
            'motor_c','esc_c','battery_c','motor_heat_w','esc_heat_w','battery_heat_w']
    out = {k: np.zeros(len(t),dtype=float) for k in keys}
    out['soc'][0] = initial_soc
    for k in ('motor_c','esc_c','battery_c'):
        out[k][0] = reference.ambient
    b = BATTERIES[choice.battery]
    properties = {
        'motor':(reference.p['motor']['mass']*reference.p['motor']['cp'],reference.p['motor']['area'],reference.h_motor),
        'esc':(reference.p['esc']['mass']*reference.p['esc']['cp'],reference.p['esc']['area'],reference.h_esc),
        'battery':(reference.p['battery']['mass']*reference.p['battery']['cp'],reference.p['battery']['area'],reference.h_battery),
    }
    for i, time in enumerate(t):
        pt = solve_point(choice,float(th[i]),float(velocity[i]),float(out['soc'][i]),rho=reference.p['air']['rho'])
        for key,value in (
            ('rpm',pt.rpm),('amps',pt.current_a),('battery_v',pt.terminal_v),
            ('thrust_n',pt.thrust_n),('electrical_w',pt.electrical_w),
            ('shaft_w',pt.shaft_w),('motor_heat_w',pt.motor_heat_w),
            ('esc_heat_w',pt.esc_heat_w),('battery_heat_w',pt.battery_heat_w)
        ):
            out[key][i]=value
        if i == len(t)-1:break
        dt=t[i+1]-time
        out['soc'][i+1]=max(0.,out['soc'][i]-pt.current_a*dt/(3600*b.capacity_ah*capacity_retention))
        for name,heat in [('motor',pt.motor_heat_w),('esc',pt.esc_heat_w),('battery',pt.battery_heat_w)]:
            cap,area,h_series=properties[name]
            h=float(np.interp(time,t0,h_series))
            old=out[name+'_c'][i]
            out[name+'_c'][i+1]=old+dt*(heat-h*area*(old-reference.ambient))/cap
    out['time']=t
    out['airspeed_mps']=velocity
    out['throttle']=th
    out['energy_used_wh']=np.r_[0.,np.cumsum(.5*(out['electrical_w'][1:]+out['electrical_w'][:-1])*np.diff(t)/3600)]
    return out


def motor_efficiency_grid(choice: Choice, count: int = 75) -> dict:
    """Derived DC-motor efficiency surface vs RPM and applied-voltage fraction.

    A physics-based *illustrative* surface, not a measured manufacturer map.
    The zero/negative-torque region is masked out for clarity.
    """
    choice.validate()
    m=MOTORS[choice.motor]; b=BATTERIES[choice.battery]
    v=b.cells*4.0
    throttle=np.linspace(.25,1.,13)
    rpm=np.linspace(0.,v*m.kv,count)
    omega=rpm[None,:]*(2*np.pi/60)
    applied=throttle[:,None]*v
    kt=60/(2*np.pi*m.kv)
    im=np.maximum(0.,(applied-kt*omega)/m.winding_ohm)
    torque=kt*(im-m.no_load_a)
    shaft=np.maximum(0.,torque)*omega
    input_w=applied*im
    efficiency=np.divide(shaft,input_w,out=np.zeros_like(shaft),where=input_w>1e-8)
    efficiency=np.where(torque>0,np.clip(efficiency*100,0,100),np.nan)
    return dict(rpm=rpm,throttle_pct=throttle*100,efficiency_pct=efficiency)
