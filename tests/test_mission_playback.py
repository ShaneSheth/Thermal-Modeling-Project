from pathlib import Path

import numpy as np
from streamlit.testing.v1 import AppTest

from mission_view import mission_playback_html
from thermal_model import defaults, simulate


APP = Path(__file__).resolve().parents[1] / 'app.py'


def test_simulate_embeds_aircraft_and_plot_in_one_mission_player():
    app = AppTest.from_file(str(APP), default_timeout=10).run()
    app.sidebar.radio(key='page_navigation').set_value('Simulation dashboard').run()
    assert not app.exception
    app.selectbox(key='mission').select(3)
    app.number_input(key='ambient').set_value(31.0).run()
    app.button(key='run_simulation').click().run()
    assert not app.exception

    run = app.session_state['run']
    expected = simulate(3, 31.0)
    assert (run.mission, run.ambient) == (3, 31.0)
    np.testing.assert_array_equal(run.time, expected.time)
    np.testing.assert_array_equal(run.motor, expected.motor)
    np.testing.assert_array_equal(run.esc, expected.esc)
    np.testing.assert_array_equal(run.battery, expected.battery)
    (frame,) = app.get('iframe')
    assert all(f'id="{element}"' in frame.proto.srcdoc for element in (
        'aircraft', 'timeline', 'missionChart', 'chartCursor',
        'motorReadout', 'escReadout', 'batteryReadout',
    ))

    app.button(key='previous_stage').click().run()
    assert not app.exception
    (frame,) = app.get('iframe')
    assert 'id="aircraft"' in frame.proto.srcdoc
    assert 'id="missionChart"' not in frame.proto.srcdoc

    app.button(key='next_stage').click().run()
    assert not app.exception
    (frame,) = app.get('iframe')
    assert 'id="missionChart"' in frame.proto.srcdoc
    assert app.selectbox(key='mission').value == 3
    assert app.number_input(key='ambient').value == 31.0
    np.testing.assert_array_equal(app.session_state['run'].motor, expected.motor)


def test_playback_only_marks_phases_present_in_the_run():
    params = defaults()
    params['sim'].update(durationMode='Custom', finalTime=3.)
    takeoff_only = mission_playback_html(simulate(2, params=params))
    assert 'data-phase="Takeoff"' in takeoff_only
    assert 'data-phase="Cruise"' not in takeoff_only

    params['m2']['takeoffDuration'] = 0.
    cruise_only = mission_playback_html(simulate(2, params=params))
    assert 'data-phase="Takeoff"' not in cruise_only
    assert 'data-phase="Cruise"' in cruise_only
