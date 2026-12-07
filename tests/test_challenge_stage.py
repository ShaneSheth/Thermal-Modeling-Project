from pathlib import Path

from streamlit.testing.v1 import AppTest

from thermal_model import challenge_score, defaults, simulate


APP = Path(__file__).resolve().parents[1] / 'app.py'


def test_challenge_reports_classroom_cap_and_preserves_attempt_settings():
    app = AppTest.from_file(str(APP), default_timeout=10).run()
    app.sidebar.radio(key='page_navigation').set_value('Design challenges').run()
    app.sidebar.selectbox(key='mission').select(3)
    app.sidebar.number_input(key='ambient').set_value(70.).run()
    params = defaults()
    params['limits'] = dict.fromkeys(params['limits'], 150.)
    app.session_state['params'] = params
    app.number_input(key='challenge_speed_input').set_value(0.).run()
    app.button(key='challenge_evaluate').click().run()
    assert not app.exception

    attempt = app.session_state['challenge_attempts'][1]
    assert not attempt['outcome']['passed']
    assert attempt['outcome']['limit_ok']
    for component in ('Motor', 'ESC', 'Battery'):
        check = app.table[0].value.loc[f'{component} peak temperature']
        assert check['Target'] == '≤ 60°C'
        assert check['Result'] == 'Above cap'

    app.sidebar.number_input(key='ambient').set_value(31.)
    app.selectbox(key='challenge_scenario').select(3).run()
    app.slider(key='challenge_output_input').set_value(75).run()
    app.button(key='challenge_evaluate').click().run()
    assert not app.exception
    selected_run = app.session_state['run']
    expected = challenge_score(selected_run, simulate(3, 31., defaults()), 3, 0., .75)
    assert app.session_state['challenge_attempts'][3]['outcome'] == expected

    app.sidebar.radio(key='page_navigation').set_value('Start here').run()
    app.sidebar.radio(key='page_navigation').set_value('Design challenges').run()
    assert not app.exception
    assert app.selectbox(key='challenge_scenario').value == 3
    assert app.number_input(key='challenge_speed_input').value == 0.
    assert app.slider(key='challenge_output_input').value == 75
    assert app.session_state['challenge_attempts'][3]['number'] == 1
    app.button(key='challenge_evaluate').click().run()
    assert not app.exception
    assert app.session_state['challenge_attempts'][3]['number'] == 2
    assert app.session_state['challenge_attempts'][1]['number'] == 1
    assert app.session_state['run'].p == params
