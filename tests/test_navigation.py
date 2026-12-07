from pathlib import Path

import numpy as np
from streamlit.testing.v1 import AppTest


APP = Path(__file__).resolve().parents[1] / 'app.py'


def show_page(app, page):
    app.sidebar.radio(key='page_navigation').set_value(page).run()
    assert not app.exception
    assert app.session_state['page'] == page


def click_button(app, label):
    button, = [button for button in app.button if button.label == label]
    button.click().run()
    assert not app.exception


def test_learning_stages_allow_forward_backward_and_direct_navigation():
    app = AppTest.from_file(str(APP), default_timeout=10).run()
    assert not app.exception
    assert app.session_state['page'] == 'Start here'
    assert app.sidebar.radio(key='page_navigation').options[:7] == [
        'Welcome', 'Inspect', 'Build', 'Simulate', 'Experiment', 'Fly', 'Challenge',
    ]
    assert app.button(key='previous_stage').disabled

    click_button(app, 'Explore the aircraft')
    assert app.session_state['page'] == 'Aircraft explorer'
    assert app.sidebar.radio(key='page_navigation').value == 'Aircraft explorer'
    app.button(key='next_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Propulsion workshop'
    app.button(key='next_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Simulation dashboard'
    app.button(key='previous_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Propulsion workshop'

    show_page(app, 'Design challenges')
    app.button(key='previous_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Flight game'
    app.button(key='next_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Design challenges'
    assert app.button(key='next_stage').disabled
    show_page(app, 'Start here')


def test_navigation_preserves_inputs_latest_run_and_comparison():
    app = AppTest.from_file(str(APP), default_timeout=10).run()
    show_page(app, 'Simulation dashboard')
    app.selectbox(key='level').select('Student')
    app.selectbox(key='mission').select(3)
    app.number_input(key='ambient').set_value(31.0).run()
    assert not app.exception
    app.button(key='run_simulation').click().run()
    assert not app.exception
    assert app.session_state['run'].mission == 3
    assert app.session_state['run'].ambient == 31.0

    show_page(app, 'Model parameters')
    current, = [widget for widget in app.number_input if widget.label == 'Cruise current · A']
    original_current = current.value
    cruise_current = original_current + 4.0
    current.set_value(cruise_current).run()
    assert not app.exception
    show_page(app, 'Start here')
    show_page(app, 'Model parameters')
    current, = [widget for widget in app.number_input if widget.label == 'Cruise current · A']
    assert current.value == cruise_current
    assert app.session_state['params']['m3']['currentCruise'] == original_current
    assert app.session_state['run'].p['m3']['currentCruise'] == original_current
    click_button(app, 'Apply all changes and run simulation')
    assert app.session_state['params']['m3']['currentCruise'] == cruise_current
    assert app.session_state['run'].mission == 3
    assert app.session_state['run'].ambient == 31.0

    show_page(app, 'Experiment lab')
    app.selectbox(key='experiment_question').select('Faster airflow').run()
    app.selectbox(key='experiment_prediction_Faster airflow').select('Lower').run()
    app.button(key='run_experiment').click().run()
    assert not app.exception
    history = app.session_state['history']
    saved_labels = [entry['label'] for entry in history]
    assert len(saved_labels) == 2
    latest = app.session_state['run']
    experiment = app.session_state['last_experiment']
    assert experiment['prediction'] == 'Lower'
    baseline = experiment['baseline']
    assert baseline.mission == latest.mission and baseline.ambient == latest.ambient
    assert latest.p['sim']['speedMultiplier'] == baseline.p['sim']['speedMultiplier'] * 1.2
    np.testing.assert_array_equal(latest.battery, baseline.battery)
    motor_temperatures = latest.motor.copy()
    airspeed = latest.velocity.copy()

    app.button(key='experiment_results').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Results & comparison'
    selector_label = 'Compare current simulation against a saved run'
    comparison, = [widget for widget in app.selectbox if widget.label == selector_label]
    comparison.select(0).run()
    assert not app.exception
    expected_comparison, = [metric.value for metric in app.metric if metric.label == 'Motor peak change']

    app.button(key='return_to_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Experiment lab'
    app.button(key='previous_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Simulation dashboard'
    app.button(key='next_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Experiment lab'
    show_page(app, 'Start here')
    show_page(app, 'Simulation dashboard')
    assert app.selectbox(key='level').value == 'Student'
    assert app.selectbox(key='mission').value == 3
    assert app.number_input(key='ambient').value == 31.0
    assert app.session_state['params']['m3']['currentCruise'] == cruise_current
    assert [entry['label'] for entry in app.session_state['history']] == saved_labels
    np.testing.assert_array_equal(app.session_state['run'].motor, motor_temperatures)
    np.testing.assert_array_equal(app.session_state['run'].velocity, airspeed)

    app.button(key='simulation_results').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Results & comparison'
    comparison, = [widget for widget in app.selectbox if widget.label == selector_label]
    assert comparison.value == 0
    comparison_metric, = [metric.value for metric in app.metric if metric.label == 'Motor peak change']
    assert comparison_metric == expected_comparison
    app.button(key='return_to_stage').click().run()
    assert not app.exception
    assert app.session_state['page'] == 'Simulation dashboard'
