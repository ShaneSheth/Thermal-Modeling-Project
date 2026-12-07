from copy import deepcopy
import sys
from pathlib import Path
import numpy as np
import pytest
sys.path.insert(0,str(Path(__file__).parents[1]))
from thermal_model import defaults, simulate, analyse,challenge_score,flight_data
from learning import insights
from aircraft import aircraft_html


def test_flight_data_separate():
    data=flight_data()
    assert len(data['m2'][1])>1000 and len(data['m3'][1])>1000
    assert not np.array_equal(data['m2'][1],data['m3'][1])


def test_reference_peak_ranges():
    # Approximately matches Rev4 MATLAB solver when run with same recorded arrays.
    r2=simulate(2,25);r3=simulate(3,25)
    a2=analyse(r2);a3=analyse(r3)
    assert 50<a2['peaks']['Motor']<51
    assert 51<a2['peaks']['ESC']<53
    assert 53<a3['peaks']['Motor']<55
    assert 48<a3['peaks']['ESC']<50
    assert 25<a2['peaks']['Battery']<33
    assert np.all(np.diff(r2.time)>0)


def test_battery_current_squared():
    p=defaults();p['m2']['currentCruise']*=2
    b=simulate(2,25);c=simulate(2,25,p)
    assert c.battery.max()>b.battery.max()+5


def test_more_airflow_cools_exposed_components():
    p=defaults();p['sim']['speedMultiplier']=1.5
    b=simulate(2);c=simulate(2,params=p)
    assert c.motor.max()<b.motor.max()
    assert c.esc.max()<b.esc.max()
    # Battery fixed h, so increasing flow should not change it.
    assert np.allclose(c.battery,b.battery)


def test_modes_change_words_not_model():
    r=simulate(2)
    assert len(insights(r,'Explorer'))<len(insights(r,'Engineer'))
    assert 'convection' in str(insights(r,'Engineer')).lower()


def test_illustrative_score_and_integrals():
    b=simulate(2);a=analyse(b)
    assert a['electrical_j']>a['shaft_j']>0
    assert a['total_convection']>0
    for challenge in range(1,5):
        s=challenge_score(b,b,challenge,target_speed=18.)
        assert 0<=s['score']<=100
        assert isinstance(s['passed'],bool)


def test_invalid_settings_rejected():
    p=defaults();p['air']['mu']=0
    with pytest.raises(ValueError):simulate(2,params=p)
    p=defaults();p['sim']['timeStep']=0
    with pytest.raises(ValueError):simulate(2,params=p)


def test_html_generated_and_has_full_animation():
    r=simulate(2)
    x=aircraft_html(r)
    assert 'DATA_PLACEHOLDER' not in x
    assert 'requestAnimationFrame(frame)' in x
    assert 'motorComponent' in x and 'batteryComponent' in x and 'escComponent' in x
    assert 'Paused' not in x
