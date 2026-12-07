"""Physics sanity checks for the illustrative coupled propulsion model."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))

import numpy as np
import pytest
from propulsion import Choice, solve_point, motor_curve, mission_trace, BATTERIES
from flight_game import game_html
from thermal_model import simulate
from aircraft import aircraft_html


def test_operating_point_energy_and_throttle():
    choice=Choice()
    idle=solve_point(choice,0,20)
    assert idle.rpm == idle.thrust_n == idle.current_a == idle.electrical_w == 0
    takeoff=solve_point(choice,1,0)
    cruise=solve_point(choice,.55,23)
    for p in [takeoff,cruise]:
        assert 0 < p.rpm < 50000
        assert p.electrical_w >= p.shaft_w >= 0
        assert p.current_a > 0
        assert p.battery_heat_w >= 0
        assert 0 <= p.motor_efficiency <= 1
        assert 0 <= p.propeller_efficiency <= 1
        assert p.thrust_n >= 0
        assert p.motor_heat_w >= 0 and p.esc_heat_w >= 0
        # Motor terminal energy is split into shaft power and motor heat.
        np.testing.assert_allclose(p.electrical_w,p.shaft_w+p.motor_heat_w+p.esc_heat_w,rtol=.03,atol=2)
    assert takeoff.thrust_n > cruise.thrust_n


def test_battery_and_propeller_changes_operating_point():
    basic=Choice()
    less_voltage=Choice(battery='6S 3300 mAh (example)')
    assert solve_point(basic,.8,0).rpm > solve_point(less_voltage,.8,0).rpm
    larger=Choice(propeller='18 × 10 in (example)')
    assert solve_point(larger,.8,0).rpm < solve_point(basic,.8,0).rpm
    low_soc=solve_point(basic,.8,15,.3)
    high_soc=solve_point(basic,.8,15,1.)
    assert low_soc.terminal_v < high_soc.terminal_v


def test_motor_curve_and_mission_energy():
    choice=Choice()
    curves=motor_curve(choice)
    assert len(curves['rpm'])>=100
    assert np.all(np.diff(curves['rpm'])>0)
    assert np.all(curves['shaft_w']>=0)
    assert np.all(curves['torque_nm']>=0)
    run=simulate(3)
    data=mission_trace(choice,run)
    assert data['time'][0]==0
    assert data['time'][-1]==pytest.approx(run.time[-1])
    assert np.all(np.isfinite(data['motor_c']))
    assert np.all(np.diff(data['soc'])<=1e-9)
    assert 0 <= data['soc'][-1] < 1
    assert data['energy_used_wh'][-1] > 0
    assert max(data['motor_c'])>run.ambient


def test_inspection_and_game_have_working_visuals():
    run=simulate(2)
    aircraft=aircraft_html(run)
    assert 'inspectionPanel' in aircraft
    for part in ['wireHit','propellerHit','motorComponent','batteryComponent','escComponent','xrayToggle']:
        assert part in aircraft
    game=game_html(Choice(),run)
    assert '<canvas id="world"' in game
    assert 'SIMPLIFIED FLIGHT GAME' in game
    assert '__PAYLOAD__' not in game


def test_new_workshop_and_game_pages_load_in_streamlit():
    from streamlit.testing.v1 import AppTest
    app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/"app.py"),default_timeout=60).run()
    assert not app.exception
    app.sidebar.radio(key="page_navigation").set_value("Propulsion workshop").run()
    assert not app.exception
    assert app.session_state["page"]=="Propulsion workshop"
    submit=[b for b in app.button if b.label=="Analyze this propulsion design"]
    assert submit, "Expected a working design-analysis action."
    submit[0].click().run()
    assert not app.exception
    assert "workshop_analysis" in app.session_state
    assert app.session_state["workshop_analysis"][2]["energy_used_wh"][-1]>0
    app.sidebar.radio(key="page_navigation").set_value("Flight game").run()
    assert not app.exception
    frame,=app.get("iframe")
    assert '<canvas id="world"' in frame.proto.srcdoc
