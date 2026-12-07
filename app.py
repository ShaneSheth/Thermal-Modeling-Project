"""Thermal Learning Studio: Streamlit teaching app built from USC ADT thermal model.
Run with: python -m streamlit run app.py
"""
from __future__ import annotations
from copy import deepcopy
from datetime import datetime
from uuid import uuid4
import io
import json
import html
import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st
import streamlit.components.v1 as components
from thermal_model import defaults,simulate,analyse,challenge_score,Run
from aircraft import aircraft_html
from mission_view import mission_playback_html
from learning import insights,compare
from design_system import COLORS,STYLE_TOKENS
from workshop_view import render_workshop
from flight_game import game_html
from propulsion import Choice

st.set_page_config(page_title='Aircraft Propulsion Lab | USC AeroDesign',page_icon='✈️',layout='wide',initial_sidebar_state='auto')

CSS='''
<style>
:root { __STYLE_TOKENS__ }
[data-testid="stAppViewContainer"] {
  background:radial-gradient(ellipse at 70% 0%,#172a3b 0%,var(--canvas) 48%,#090f19 100%);
}
[data-testid="stSidebar"]{background:var(--surface);border-right:1px solid var(--line-soft);}
[data-testid="stHeader"]{background:transparent;}
.block-container{padding-top:clamp(2.75rem,4vw,4rem);padding-bottom:4.5rem;max-width:1500px;}
h1,h2,h3{color:var(--text);font-family:var(--font-ui);letter-spacing:-.033em;}
h1{font-weight:760!important;font-size:clamp(2rem,3.5vw,3.35rem)!important;line-height:1.12!important;}
h2{font-size:clamp(1.35rem,2.2vw,1.65rem)!important;}
button[kind="primary"]{background:var(--accent)!important;color:#071924!important;border:0!important;font-weight:720!important;}
button[kind="primary"]:enabled:hover{background:#78e6ed!important;}
.stButton button:focus-visible{outline:2px solid #b0f5f9;outline-offset:3px;}
[data-testid="stMetric"] {padding:1rem;border:1px solid #243a50;border-radius:14px;background:#142237;}
[data-testid="stMetricLabel"]{color:#9db2c4!important;}
[data-testid="stMetricValue"]{color:#eaf8fa!important;}
.stTabs [data-baseweb="tab-list"]{gap:16px;}
.st-key-mission_player{container-type:inline-size}
.st-key-mission_player .element-container{height:auto!important;flex-basis:auto!important;min-height:0!important}
.st-key-mission_player iframe{display:block;scroll-margin-top:3.25rem;height:var(--mission-frame-height,calc(min(41.36cqw - 69.5px,505px) + 544px))!important}
@container (max-width:640px){
  .st-key-mission_player iframe{height:var(--mission-frame-height,calc(41.36cqw + 641px))!important}
}
@container (max-width:365px){
  .st-key-mission_player iframe{height:var(--mission-frame-height,calc(41.36cqw + 664px))!important}
}
.softlabel{color:#74dce5;text-transform:uppercase;letter-spacing:2px;font-weight:760;font-size:12px;margin-bottom:9px}
.hero{padding:38px 40px 34px;border:1px solid #2e4659;border-radius:24px;background:linear-gradient(120deg,#173447 0%,#132438 52%,#132034 100%);margin:0 0 23px}
.hero h1{margin:4px 0 10px!important;line-height:1.1!important;}
.hero p{font-size:1.06rem;line-height:1.75;color:#bad0db;max-width:790px;margin:0}
.welcome-intro .hero{padding:clamp(1.25rem,3vw,2.5rem);margin-bottom:1.4rem}
.welcome-intro .hero h1{padding:0}
.welcome-intro .hero p{line-height:1.6}
.welcome-intro h2{font-size:1.25rem!important;margin:0 0 .7rem;padding:0}
.welcome-intro h3{font-size:1rem!important;margin:0;padding:0}
.welcome-steps,.welcome-flow{list-style:none;margin:0;padding:0!important}
.welcome-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.7rem;margin-bottom:1.1rem}
.welcome-steps li{display:flex;gap:.7rem;align-items:flex-start;padding:.9rem;border:1px solid #2c4357;border-radius:13px;background:#142337}
.welcome-steps .step-number{display:grid;place-items:center;flex:0 0 1.65rem;height:1.65rem;border-radius:50%;background:#204759;color:#a3edf3;font-size:.8rem;font-weight:750}
.welcome-steps p,.welcome-panel p{margin:.28rem 0 0;color:#b8cbd9;font-size:.86rem;line-height:1.45}
.welcome-panel{container-type:inline-size;border:1px solid #2c4357;border-radius:16px;padding:clamp(.95rem,2vw,1.4rem);background:#111f31}
.welcome-flow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1.55rem}
.welcome-flow li{position:relative;padding:.75rem;border:1px solid #2c465b;border-radius:10px;background:#172c40}
.welcome-flow strong,.welcome-flow span{display:block}
.welcome-flow strong{color:#edf6fa}
.welcome-flow span{margin-top:.15rem;color:#bad0dd;font-size:.82rem}
.welcome-flow .heat-indicator{margin-top:.55rem;color:#ffd095;font-size:.76rem;font-weight:700}
.welcome-flow .heat-indicator::before{content:"";display:inline-block;vertical-align:middle;width:.38rem;height:.38rem;margin-right:.32rem;border-radius:50%;background:#f6be74}
.welcome-flow li:not(:last-child)::after{content:"→";position:absolute;top:50%;left:calc(100% + .32rem);transform:translateY(-50%);color:#75d7e3;font-size:1.1rem}
.welcome-legend{border-top:1px solid #2c4357;margin-top:.95rem;padding-top:.8rem}
.welcome-legend .temperature-ramp{height:.5rem;border-radius:999px;margin:.65rem 0 .3rem;background:linear-gradient(90deg,#2fc4dc,#f6be4a,#f35c52)}
.welcome-legend .temperature-keys{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem;color:#d6e2ea;font-size:.78rem}
.welcome-legend .temperature-keys span:nth-child(2){text-align:center}
.welcome-legend .temperature-keys span:last-child{text-align:right}
@container (max-width:34rem){
  .welcome-flow{grid-template-columns:1fr;gap:1.25rem}
  .welcome-flow li{display:flex;flex-wrap:wrap;align-items:center;gap:0 .55rem;padding:.55rem .65rem}
  .welcome-flow span,.welcome-flow .heat-indicator{margin:0}
  .welcome-flow li:not(:last-child)::after{content:"↓";top:100%;left:50%;line-height:1.25rem;transform:translateX(-50%)}
}
.eyebrow,.section-kicker{color:var(--accent);font:650 .71rem/1.4 var(--font-mono);letter-spacing:.16em;text-transform:uppercase}
.section-kicker{margin-bottom:.45rem}
.info-card{border:1px solid #294258;background:#142237;border-radius:17px;padding:24px 25px;min-height:138px;margin-bottom:10px}
.info-card h3{font-size:1.14rem;margin:0 0 10px!important}
.info-card p{color:#b8c8d5;font-size:.95rem;line-height:1.55;margin:0}
.infobadge{color:#67e0e2;font-weight:760;text-transform:uppercase;letter-spacing:1.1px;font-size:11px}
.metric-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:10px}
.thermal-card{background:#142235;border:1px solid #31465b;border-top:4px solid var(--accent);border-radius:14px;padding:21px 22px;}
.thermal-card .name{text-transform:uppercase;letter-spacing:2px;color:#b4c9d6;font-size:12px;font-weight:760;}
.thermal-card .value{font-size:2.2rem;line-height:1.2;font-weight:820;color:#edf7fa;margin:11px 0 6px}
.thermal-card .small{color:#adbdcc;font-size:13px}
.thermal-card .status{font-size:12px;font-weight:700;margin-top:11px;color:#afc6d5}
.thermal-card .status[data-above="true"]{color:#ffaaa2}
.st-key-challenge_controls,.st-key-challenge_feedback,.st-key-experiment_controls,.st-key-experiment_feedback{background:#111f31;border-color:#2c4357;border-radius:14px}
.st-key-simulate_setup{background:linear-gradient(90deg,var(--surface) 0%,#101d2e80 100%);border-color:var(--line);border-radius:12px;}
.energy-row{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin:14px 0 22px}
.energy-step{padding:15px 20px;border-radius:13px;border:1px solid #2b4d60;background:#172d40;min-width:170px;text-align:center;flex:1}
.energy-step span{display:block;font-weight:780;font-size:1.15rem}
.energy-step small{display:block;color:#acc3d1;font-size:12px;margin-top:6px}
.arrow{font-size:27px;color:#5ce1e8}
.mode-note{border-left:3px solid #46d6e4;background:#142537;padding:12px 17px;border-radius:0 8px 8px 0;color:#bad0df;font-size:14px;margin:10px 0 20px}
.disclaimer{font-size:12px;color:#8caabc;padding:13px 0 4px;line-height:1.65}
.learning-path {
  container-type:inline-size;list-style:none;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));
  margin:0 0 clamp(1rem,2vw,1.6rem);padding:0!important;border:1px solid var(--line-soft);
  border-radius:10px;overflow:hidden;background:linear-gradient(180deg,var(--surface),#0e1929);
}
.learning-path li{
  display:flex;align-items:center;justify-content:center;gap:.6rem;min-width:0;margin:0!important;
  padding:.67rem .18rem;font:600 .86rem/1.25 var(--font-ui);color:var(--muted);
}
.learning-path li+li{border-inline-start:1px solid var(--line-soft);}
.learning-path .step-index{color:#8faabd;font:650 .68rem/1 var(--font-mono);font-variant-numeric:tabular-nums;}
.learning-path .step-title{min-width:0;}
.learning-path [aria-current="step"]{
  background:linear-gradient(180deg,#193c4d,#132c3f);box-shadow:inset 0 -2px var(--accent);
  color:#f0fcff;font-weight:740;
}
.learning-path [aria-current="step"] .step-index{color:#92eef4;}
@container(max-width:610px){
  .learning-path{display:flex;overflow-x:auto;}
  .learning-path li{flex:0 0 102px;flex-direction:column;gap:.26rem;padding:.52rem .06rem;font-size:.75rem}
  .learning-path .step-index{font-size:.64rem;}
}
.st-key-learning_footer{border-top:1px solid var(--line-soft);padding-top:1.1rem;margin-top:.65rem;}
.st-key-learning_footer .stButton button{min-height:2.7rem;font-size:.88rem;}
@media (max-width:850px){.metric-grid{grid-template-columns:1fr}.hero{padding:24px 20px}.energy-row{flex-direction:column;align-items:stretch}.arrow{transform:rotate(90deg);text-align:center}}
@media(max-width:640px){
  .st-key-challenge_feedback [data-testid="stTable"] table{width:100%;table-layout:fixed}
  .st-key-challenge_feedback [data-testid="stTable"] :is(th,td){padding:.35rem .3rem;font-size:.8rem;white-space:normal;overflow-wrap:anywhere;vertical-align:top}
  .st-key-challenge_feedback [data-testid="stTable"] :is(th,td):first-child{width:35%}
}
</style>'''.replace('__STYLE_TOKENS__',STYLE_TOKENS)
st.markdown(CSS,unsafe_allow_html=True)

STAGES={
    'Start here':'Welcome',
    'Aircraft explorer':'Inspect',
    'Propulsion workshop':'Build',
    'Simulation dashboard':'Simulate',
    'Experiment lab':'Experiment',
    'Flight game':'Fly',
    'Design challenges':'Challenge',
}
TOOLS={
    'Results & comparison':'Results & comparison',
    'Model parameters':'Model parameters (advanced)',
}
PAGE_LABELS={**STAGES,**TOOLS}

if 'params' not in st.session_state:st.session_state.params=defaults()
if 'mission' not in st.session_state:st.session_state.mission=2
if 'ambient' not in st.session_state:st.session_state.ambient=25.
if 'level' not in st.session_state:st.session_state.level='Explorer'
if 'run' not in st.session_state:st.session_state.run=simulate(2,25.,st.session_state.params)
if 'history' not in st.session_state:st.session_state.history=[]
if 'edit_version' not in st.session_state:st.session_state.edit_version=0
if 'challenge' not in st.session_state:st.session_state.challenge=1
if 'page' not in st.session_state:st.session_state.page='Start here'
if 'return_stage' not in st.session_state:st.session_state.return_stage='Simulation dashboard'
if 'parameter_draft' not in st.session_state:st.session_state.parameter_draft={}


def go_to_page(page):
    if st.session_state.page in STAGES:
        st.session_state.return_stage=st.session_state.page
    st.session_state.page=page


def select_page():
    go_to_page(st.session_state.page_navigation)


def show_learning_path(page):
    steps=[]
    for number,(route,label) in enumerate(STAGES.items(),start=1):
        current=' aria-current="step"' if route==page else ''
        steps.append(
            f'<li{current}><span class="step-index" aria-hidden="true">{number:02}</span>'
            f'<span class="step-title">{label}</span></li>'
        )
    st.markdown('<ol class="learning-path" aria-label="Learning path">'+''.join(steps)+'</ol>',unsafe_allow_html=True)


def show_stage_navigation(page):
    with st.container(key='learning_footer'):
        if page in TOOLS:
            stage=st.session_state.return_stage
            st.button(f'← Back to {STAGES[stage]}',key='return_to_stage',on_click=go_to_page,args=(stage,))
            return

        routes=list(STAGES)
        index=routes.index(page)
        previous=routes[index-1] if index>0 else None
        following=routes[index+1] if index<len(routes)-1 else None
        previous_label=f'← Previous · {STAGES[previous]}' if previous else '← Previous'
        next_label=f'Next · {STAGES[following]} →' if following else 'Next →'
        if page=='Start here':
            next_label='Explore the aircraft'

        left,right=st.columns(2)
        with left:
            st.button(previous_label,key='previous_stage',use_container_width=True,disabled=previous is None,
                      on_click=go_to_page,args=(previous,))
        with right:
            st.button(next_label,key='next_stage',type='primary' if following else 'secondary',
                      use_container_width=True,disabled=following is None,on_click=go_to_page,args=(following,))


def remember_comparison():
    st.session_state.comparison_index=st.session_state.comparison_run


def save_run(label=None,*,run:Run|None=None):
    if run is None:
        run=st.session_state.run
    st.session_state.history.append({'label': label or f'M{run.mission} • {len(st.session_state.history)+1:02d}',
                                     'run':deepcopy(run)})
    overflow=max(0,len(st.session_state.history)-20)
    if overflow:
        st.session_state.history=st.session_state.history[overflow:]
        selected=st.session_state.get('comparison_index')
        if selected is not None:
            st.session_state.comparison_index=selected-overflow if selected>=overflow else None


def run_now(save=False):
    if save:save_run('Before change • '+datetime.now().strftime('%H:%M:%S'))
    st.session_state.run=simulate(st.session_state.mission,st.session_state.ambient,st.session_state.params)


def run_selected_flight():
    try:
        run_now()
    except Exception as exc:
        st.session_state.run_error=str(exc)
    else:
        st.session_state.run_updated=True


def remember_parameter(group,key,widget_key):
    st.session_state.parameter_draft[(group,key)]=st.session_state[widget_key]


GUIDED_EXPERIMENTS={
    'Hotter day':{
        'label':'Ambient temperature',
        'question':'How does the outside temperature affect component peaks?',
        'input':'Ambient temperature change (°C)', 'default':10., 'range':(-30.,30.), 'focus':'Motor',
    },
    'More current':{
        'label':'Electrical current',
        'question':'What happens when the aircraft draws more or less current?',
        'input':'Takeoff and cruise current change (%)', 'default':15., 'range':(-50.,50.), 'focus':'Battery',
    },
    'Faster airflow':{
        'label':'Prescribed airflow',
        'question':'How does faster or slower prescribed airflow affect cooling?',
        'input':'Prescribed airflow change (%)', 'default':20., 'range':(-50.,50.), 'focus':'Motor',
    },
}

ADVANCED_EXPERIMENTS={
    'Better motor efficiency':'Raise motor efficiency by up to 2 percentage points.',
    'Improve ESC efficiency':'Raise ESC efficiency by up to 1 percentage point.',
    'Less battery resistance':'Reduce takeoff and cruise battery resistance by 20%.',
}


def remember_experiment_input(field,key):
    st.session_state.experiment_inputs[field]=st.session_state[key]


def run_experiment_pair(kind,amount=None,prediction=None):
    mission=st.session_state.mission
    ambient=st.session_state.ambient
    current_params=st.session_state.params
    proposed=deepcopy(current_params)
    proposed_ambient=ambient
    profile=proposed[f'm{mission}']
    if kind=='Hotter day':
        proposed_ambient=ambient+amount
    elif kind=='More current':
        profile['currentTakeoff']*=1+amount/100
        profile['currentCruise']*=1+amount/100
    elif kind=='Faster airflow':
        proposed['sim']['speedMultiplier']*=1+amount/100
    elif kind=='Better motor efficiency':
        profile['motorEfficiency']=max(profile['motorEfficiency'],min(.99,profile['motorEfficiency']+.02))
    elif kind=='Improve ESC efficiency':
        efficiency=proposed['esc']['efficiency']
        proposed['esc']['efficiency']=max(efficiency,min(.999,efficiency+.01))
    elif kind=='Less battery resistance':
        proposed['battery']['resistanceTakeoff']*=.8
        proposed['battery']['resistanceCruise']*=.8
    elif kind=='Baseline':
        proposed=defaults()
        proposed_ambient=25.
    elif kind=='High performance':
        profile['currentTakeoff']*=1.20
        profile['currentCruise']*=1.15
    elif kind=='High efficiency':
        profile['motorEfficiency']=max(profile['motorEfficiency'],min(.99,profile['motorEfficiency']+.025))
        efficiency=proposed['esc']['efficiency']
        proposed['esc']['efficiency']=max(efficiency,min(.999,efficiency+.01))
    elif kind=='Maximum cooling':
        proposed['sim']['speedMultiplier']*=1.25
        proposed['battery']['h']*=1.3

    if not -40<=proposed_ambient<=90:
        st.session_state.experiment_error='Choose a change that keeps ambient temperature within the sidebar range of −40°C to 90°C.'
        return
    try:
        active=st.session_state.run
        matches_setup=(active.mission==mission and active.ambient==ambient and active.p==current_params)
        baseline=active if matches_setup else simulate(mission,ambient,current_params)
        trial=simulate(mission,proposed_ambient,proposed)
    except Exception as exc:
        st.session_state.experiment_error=str(exc)
        return

    label=GUIDED_EXPERIMENTS.get(kind,{}).get('label',kind)
    save_run('Before '+label.lower(),run=baseline)
    st.session_state.params=proposed
    st.session_state.ambient=proposed_ambient
    st.session_state.run=trial
    st.session_state.edit_version+=1
    st.session_state.last_experiment={
        'kind':kind, 'baseline':baseline, 'trial':trial, 'prediction':prediction,
    }


def apply_experiment(kind):
    spec=GUIDED_EXPERIMENTS.get(kind)
    run_experiment_pair(kind,amount=spec['default'] if spec else None)


def run_guided_experiment(kind,change_key,prediction_key):
    run_experiment_pair(kind,st.session_state[change_key],st.session_state[prediction_key])


def describe_experiment_input(kind,mission,ambient,params):
    if kind=='Hotter day':
        return f'Ambient temperature {ambient:g}°C'
    if kind=='More current':
        profile=params[f'm{mission}']
        return f"Current {profile['currentTakeoff']:g} A at takeoff and {profile['currentCruise']:g} A in cruise"
    if kind=='Faster airflow':
        return f"Prescribed speed multiplier {params['sim']['speedMultiplier']:g}×"
    return ''


def show_experiment_outcome(outcome):
    baseline=outcome['baseline']
    trial=outcome['trial']
    kind=outcome['kind']
    before=analyse(baseline)
    after=analyse(trial)
    differences={name:round(after['peaks'][name]-before['peaks'][name],2) for name in after['peaks']}
    st.markdown('### Compare with the baseline')
    label=GUIDED_EXPERIMENTS.get(kind,{}).get('label',kind)
    st.caption(f"Latest experiment · {label} · Mission {trial.mission}. Dotted lines show the baseline and solid lines show the experiment.")
    input_before=describe_experiment_input(kind,baseline.mission,baseline.ambient,baseline.p)
    input_after=describe_experiment_input(kind,trial.mission,trial.ambient,trial.p)
    if input_before:
        st.write(f'**Tested input** · {input_before} → {input_after}')
    elif kind in ADVANCED_EXPERIMENTS:
        st.caption(ADVANCED_EXPERIMENTS[kind])
    if outcome['prediction']:
        focus=GUIDED_EXPERIMENTS[kind]['focus']
        delta=differences[focus]
        observed='Higher' if delta>0 else 'Lower' if delta<0 else 'About the same'
        st.info(f"Your prediction for the {focus} peak was **{outcome['prediction'].lower()}**. "
                f"The model showed **{observed.lower()}** at the displayed precision.")
    cards=[]
    for name,change in differences.items():
        delta=f'{change:+.2f}°C' if change else '0.00°C'
        cards.append(f'''<div class="thermal-card" style="--accent:{COLORS[name]}">
            <div class="name">{name} peak change</div><div class="value">{delta}</div>
            <div class="small">{before["peaks"][name]:.2f}°C baseline → {after["peaks"][name]:.2f}°C experiment</div>
            </div>''')
    st.markdown('<div class="metric-grid">'+''.join(cards)+'</div>',unsafe_allow_html=True)
    st.plotly_chart(plot_run(trial,compare_run=baseline,comparison_labels=('Experiment','Baseline')),
                    use_container_width=True)

    st.markdown('#### What changed?')
    if kind=='Hotter day':
        st.write(f"The starting and surrounding temperatures went from {baseline.ambient:g}°C to {trial.ambient:g}°C together. "
                 'The modeled temperature rise above ambient stayed the same.')
    elif kind=='More current':
        st.write(f"Electrical energy went from {before['electrical_j']/1000:.1f} to {after['electrical_j']/1000:.1f} kJ. "
                 'Battery resistance heating depends on current squared. The prescribed speed stayed the same.')
    elif kind=='Faster airflow':
        st.write(f"Mean prescribed airspeed went from {before['mean_speed']:.1f} to {after['mean_speed']:.1f} m/s. "
                 f"Net convective heat transfer went from {before['total_convection']/1000:.2f} to {after['total_convection']/1000:.2f} kJ.")
        if trial.p['sim']['coolingMode']=='Velocity dependent':
            st.caption('In this setting, prescribed speed changes motor and ESC cooling. The battery’s modeled cooling coefficient is fixed.')
        else:
            st.caption('This run uses fixed cooling coefficients. Changing prescribed speed alone leaves the temperature curves unchanged.')
    else:
        st.write(f"Electrical energy went from {before['electrical_j']/1000:.1f} to {after['electrical_j']/1000:.1f} kJ. "
                 f"The sum of the three peak rises above ambient went from {before['sum_rise']:.1f}°C to {after['sum_rise']:.1f}°C.")


def reset():
    st.session_state.params=defaults();st.session_state.ambient=25.;st.session_state.mission=2
    st.session_state.parameter_draft.clear()
    st.session_state.edit_version+=1
    run_now()


def apply_preset():
    run_experiment_pair(st.session_state.preset)


CHALLENGE_SCENARIOS={
    1:(
        'Efficiency challenge',
        'Keep all three component peaks within their classroom caps while meeting a minimum prescribed mean airspeed.',
        'With velocity-dependent cooling, compare a run with faster prescribed airflow. Check which component has the smallest temperature margin.',
    ),
    2:(
        'Thermal stress test',
        'Bring the motor peak close to its classroom cap while meeting the temperature, airspeed, and shaft-energy requirements.',
        'Watch the ESC and battery as the motor warms. Raising current also increases battery heating through electrical resistance.',
    ),
    3:(
        'Design challenge',
        'Reduce the combined peak temperature rise of the three components while meeting the temperature, airspeed, and shaft-energy requirements.',
        'Start with the component that contributes most to the total rise. Change one cooling or efficiency input and compare the new peaks.',
    ),
    4:(
        'Optimization challenge',
        'Lower the largest peak temperature rise and electrical energy used while meeting the temperature, airspeed, and shaft-energy requirements.',
        'After improving efficiency, try reducing current. Compare the resulting temperature rise, electrical energy, and shaft energy together.',
    ),
}


def remember_challenge_setting(setting,widget_key):
    st.session_state[setting]=st.session_state[widget_key]


def evaluate_challenge():
    choice=st.session_state.challenge_scenario
    target=st.session_state.challenge_speed_input
    ratio=st.session_state.get('challenge_output_input',st.session_state.get('challenge_output',85))/100
    try:
        candidate=simulate(st.session_state.mission,st.session_state.ambient,st.session_state.params)
        baseline=simulate(candidate.mission,candidate.ambient,defaults())
    except ValueError as exc:
        st.session_state.challenge_error=str(exc)
        return

    attempts=st.session_state.setdefault('challenge_attempts',{})
    number=attempts[choice]['number']+1 if choice in attempts else 1
    attempts[choice]={
        'number':number,'mission':candidate.mission,'ambient':candidate.ambient,'params':candidate.p,
        'target':target,'ratio':ratio,'analysis':analyse(candidate),'baseline':analyse(baseline),
        'outcome':challenge_score(candidate,baseline,choice,target,ratio),
    }
    st.session_state.run=candidate


def show_challenge_outcome(choice,attempt):
    outcome=attempt['outcome']
    analysis=attempt['analysis']
    baseline=attempt['baseline']
    limits=analysis['limits']
    if choice==1:
        # Match the existing efficiency challenge's classroom cap.
        limits={name:min(limit,60.) for name,limit in limits.items()}
    margins={name:limit-analysis['peaks'][name] for name,limit in limits.items()}

    details,score=st.columns([2,1])
    with details:
        st.subheader(f"Attempt {attempt['number']}")
        st.caption(f"Mission {attempt['mission']} · {attempt['ambient']:g}°C ambient")
        if outcome['passed']:
            st.success('All required constraints met.')
        else:
            st.warning('Review the requirements below and run another attempt.')
    with score:
        st.metric('Classroom score',f"{outcome['score']:.1f} / 100")

    st.markdown('#### Objective result')
    if choice==1:
        closest=min(margins,key=margins.get)
        st.metric(f'Smallest temperature margin · {closest}',f'{margins[closest]:+.2f}°C')
    elif choice==2:
        st.metric('Motor temperature margin',f"{margins['Motor']:+.2f}°C",
                  help='A smaller nonnegative margin puts the motor closer to its classroom cap.')
    elif choice==3:
        difference=analysis['sum_rise']-baseline['sum_rise']
        st.metric('Combined peak temperature rise',f"{analysis['sum_rise']:.2f}°C",
                  delta=f'{difference:+.2f}°C vs default',delta_color='inverse')
    else:
        temperature,energy=st.columns(2)
        temperature.metric('Largest peak temperature rise',f"{analysis['peak_rise']:.2f}°C",
                           delta=f"{analysis['peak_rise']-baseline['peak_rise']:+.2f}°C vs default",
                           delta_color='inverse')
        energy.metric('Electrical energy used',f"{analysis['electrical_j']/1000:.2f} kJ",
                      delta=f"{(analysis['electrical_j']-baseline['electrical_j'])/1000:+.2f} kJ vs default",
                      delta_color='inverse')

    st.markdown('#### Requirement checks')
    checks=[{
        'Requirement':'Mean prescribed airspeed','Simulated':f"{analysis['mean_speed']:.2f} m/s",
        'Target':f"≥ {attempt['target']:g} m/s",'Result':'Met' if outcome['speed_ok'] else 'Below target',
    }]
    if choice!=1:
        checks.append({
            'Requirement':'Modeled shaft energy','Simulated':f"{analysis['shaft_j']/1000:.2f} kJ",
            'Target':f"≥ {attempt['ratio']*baseline['shaft_j']/1000:.2f} kJ",
            'Result':'Met' if outcome['power_ok'] else 'Below target',
        })
    checks.extend({
        'Requirement':f'{name} peak temperature','Simulated':f"{analysis['peaks'][name]:.2f}°C",
        'Target':f'≤ {limit:g}°C','Result':'Met' if margins[name]>=0 else 'Above cap',
    } for name,limit in limits.items())
    component_colors={f'{name} peak temperature':color for name,color in COLORS.items()}
    table=pd.DataFrame(checks).set_index('Requirement').style
    table=table.map_index(lambda requirement:f'color:{component_colors.get(requirement,"#c8d8e2")}',axis=0)
    table=table.apply(lambda status:[
        'color:#55d9ab' if result=='Met' else 'color:#f2c46f' for result in status
    ],subset=['Result'])
    st.table(table)


def mode_note():
    m=st.session_state.level
    text={'Explorer':'Real engineering controls, clear explanations. You can adjust operating conditions, thermal properties, and cooling without managing every solver parameter.',
          'Student':'Adds geometry and material properties and more detailed thermodynamics explanations.',
          'Engineer':'Full model access: all assumptions, correlations, fluid properties, solver controls, and demonstration limits.'}[m]
    st.markdown(f'<div class="mode-note"><b>{m} level</b> — {text}</div>',unsafe_allow_html=True)


def heading(kicker,title,description=''):
    st.markdown(f'<div class="eyebrow">{html.escape(kicker)}</div>',unsafe_allow_html=True)
    st.title(title)
    if description:st.write(description)


def card(title,body):
    st.markdown(f'<div class="info-card"><h3>{html.escape(title)}</h3><p>{body}</p></div>',unsafe_allow_html=True)


def plot_run(r:Run,compare_run:Run|None=None,*,comparison_labels=('Current','Baseline')):
    fig=go.Figure()
    temps=r.temperatures
    reference=compare_run.temperatures if compare_run is not None else None
    for name in temps:
        fig.add_trace(go.Scatter(x=r.time,y=temps[name],name=name,legendgroup=name,mode='lines',
            line=dict(color=COLORS[name],width=3),
            hovertemplate=f'%{{y:.2f}}°C<extra>{name}'+(f' · {comparison_labels[0]}' if reference is not None else '')+'</extra>'))
        if reference is not None:
            fig.add_trace(go.Scatter(x=compare_run.time,y=reference[name],name=f'{name} · {comparison_labels[1]}',
                legendgroup=name,showlegend=False,mode='lines',line=dict(color=COLORS[name],width=2,dash='dot'),
                opacity=.75,hovertemplate='%{y:.2f}°C'))
    fig.update_layout(height=375,margin=dict(l=12,r=12,t=44,b=18),
        paper_bgcolor='#101d2e',plot_bgcolor='#101d2e',font=dict(color='#a8bfd0'),
        legend=dict(orientation='h',y=1.03,yanchor='bottom',x=0,groupclick='togglegroup'),
        hovermode='x unified',
        xaxis=dict(title='Time (s)',gridcolor='#203349',zeroline=False,automargin=True),
        yaxis=dict(title='Temperature (°C)',gridcolor='#203349',zeroline=False,automargin=True))
    return fig


def temperature_cards(r:Run,t=None):
    a=analyse(r); t=r.time[-1] if t is None else t
    cols=[]
    for name,series in r.temperatures.items():
        now=float(np.interp(t,r.time,series));peak=a['peaks'][name]; limit=a['limits'][name]
        status=f'{abs(limit-now):.1f}°C {"above" if now>limit else "below"} example limit'
        if now==limit:
            status='At example limit'
        cols.append(f'''<div class="thermal-card" style="--accent:{COLORS[name]}"><div class="name">{name}</div>
            <div class="value">{now:.1f}°C</div><div class="small">Flight peak {peak:.1f}°C</div>
            <div class="status" data-above="{str(now>limit).lower()}">{status} ({limit:g}°C)</div></div>''')
    st.markdown('<div class="metric-grid">'+''.join(cols)+'</div>',unsafe_allow_html=True)


def select_flight_profile():
    st.selectbox('Flight profile',[2,3],key='mission',format_func=lambda x:f'Mission {x} · Recorded aircraft')


def set_ambient_temperature():
    st.number_input('Ambient temperature (°C)',min_value=-40.,max_value=90.,step=1.,key='ambient')


# The flight controls move into Simulate while retaining their shared session values.
st.session_state.mission=st.session_state.mission
st.session_state.ambient=st.session_state.ambient

with st.sidebar:
    st.markdown('<div class="eyebrow">USC AERODESIGN · THERMAL LAB</div>',unsafe_allow_html=True)
    st.markdown('### Aircraft Propulsion Lab')
    st.caption('Inspect. Build. Simulate. Fly. Learn.')
    st.divider()
    st.session_state.page_navigation=st.session_state.page
    st.radio('Navigation',list(PAGE_LABELS),format_func=PAGE_LABELS.__getitem__,key='page_navigation',
             on_change=select_page)
    st.divider()
    st.selectbox('Learning level', ['Explorer','Student','Engineer'],key='level',help='The same thermal solver powers all three levels. This changes visible inputs and depth of explanations.')
    st.caption({'Explorer':'22+ meaningful controls · explanation-first','Student':'More physical properties · deeper analysis','Engineer':'All technical controls · full detail'}[st.session_state.level])
    if st.session_state.page!='Simulation dashboard':
        select_flight_profile()
        set_ambient_temperature()
    st.caption(f'Active results: M{st.session_state.run.mission} · {st.session_state.run.ambient:.0f}°C')
    st.divider()
    st.caption('Thermal thresholds are editable classroom examples, not verified manufacturer safety limits.')

page=st.session_state.page
if page in STAGES:
    show_learning_path(page)

r:Run=st.session_state.run
a=analyse(r)

if page=='Start here':
    st.markdown('''<div class="welcome-intro">
      <div class="hero">
        <h1>How can you power an airplane and keep it cool?</h1>
        <p><strong>Propulsion</strong> is what makes an aircraft move forward. A battery sends electricity through a controller to a motor, which spins a propeller and pushes air backward. That makes the airplane move forward! But some energy becomes heat. Can you pick a good design, fly a mission, and land with battery power left?</p>
      </div>
      <section aria-labelledby="welcome-how">
        <h2 id="welcome-how">Your flight adventure — start here</h2>
        <ol class="welcome-steps" role="list">
          <li><span class="step-number" aria-hidden="true">1</span><div><h3>Inspect</h3><p>Look inside the aircraft. Select a part to discover its job.</p></div></li>
           <li><span class="step-number" aria-hidden="true">2</span><div><h3>Build</h3><p>Choose a motor, battery, and propeller. Predict the results.</p></div></li>
           <li><span class="step-number" aria-hidden="true">3</span><div><h3>Simulate</h3><p>Watch the real flight data and see how temperatures change.</p></div></li>
           <li><span class="step-number" aria-hidden="true">4</span><div><h3>Fly</h3><p>Steer through checkpoints and keep enough battery power to land.</p></div></li>
         </ol>
      </section>
      <section class="welcome-panel" aria-labelledby="welcome-energy">
        <h2 id="welcome-energy">Energy through the aircraft</h2>
        <ol class="welcome-flow" role="list">
          <li><strong>Battery</strong><span>Supplies power</span><span class="heat-indicator">Generates heat</span></li>
          <li><strong>ESC</strong><span>Regulates power</span><span class="heat-indicator">Generates heat</span></li>
          <li><strong>Motor</strong><span>Turns the shaft</span><span class="heat-indicator">Generates heat</span></li>
          <li><strong>Propeller</strong><span>Produces thrust</span></li>
        </ol>
        <div class="welcome-legend">
          <h3>Aircraft temperature colors</h3>
          <div class="temperature-ramp" aria-hidden="true"></div>
          <div class="temperature-keys"><span>Ambient</span><span>Warming</span><span>Example limit or higher</span></div>
          <p>The colors show each component’s temperature relative to ambient and its example limit.</p>
        </div>
      </section>
    </div>''',unsafe_allow_html=True)

elif page=='Aircraft explorer':
    heading('INTERACTIVE AIRCRAFT INSPECTION','Look inside your aircraft','Click the battery, motor, ESC, wires, or propeller to understand its job. Switch between a translucent and solid shell. Then watch how component temperatures change during the recorded flight.')
    if error:=st.session_state.pop('experiment_error',None):
        st.error(error)
    components.html(aircraft_html(r),height=740,scrolling=False)
    st.markdown('### Try a controlled change')
    cols=st.columns(3)
    for col,label,note in zip(cols,['Hotter day','More current','Faster airflow'],['+10°C ambient','+15% takeoff and cruise current','+20% prescribed speed']):
        with col:
            st.button(label,use_container_width=True,key='air_'+label,on_click=apply_experiment,args=(label,))
            st.caption(note)
    st.markdown('<div class="disclaimer">The side view is a conceptual cutaway, not a CAD-accurate 3D reconstruction. Particle paths are illustrative; they do not represent computed streamlines or CFD.</div>',unsafe_allow_html=True)

elif page=='Propulsion workshop':
    heading('PROPULSION DESIGN WORKSHOP','Build an aircraft power system',
            'Choose a motor, battery, and propeller. Watch how electrical energy becomes torque and thrust, and see how each choice changes the results.')
    render_workshop(r)

elif page=='Simulation dashboard':
    heading('MISSION PLAYBACK','Simulate a flight')
    with st.container(key='simulate_setup'):
        profile_col,ambient_col,run_col=st.columns([2,1.4,1],vertical_alignment='bottom')
        with profile_col:
            select_flight_profile()
        with ambient_col:
            set_ambient_temperature()
        with run_col:
            st.button('Run Flight',key='run_simulation',type='primary',use_container_width=True,
                      on_click=run_selected_flight)
        if error:=st.session_state.pop('run_error',None):
            st.error(error)
        elif (r.mission,r.ambient,r.p)!=(st.session_state.mission,st.session_state.ambient,st.session_state.params):
            st.caption(f'Playing Mission {r.mission} at {r.ambient:g} °C. Run Flight to apply the selected setup.')

    autoplay=st.session_state.pop('run_updated',False)
    if st.session_state.get('mission_player_run') is not r:
        st.session_state.mission_player_run=r
        st.session_state.mission_player_id=uuid4().hex
    if 'mission_player_session' not in st.session_state:
        st.session_state.mission_player_session=uuid4().hex
    with st.container(key='mission_player'):
        components.html(mission_playback_html(
            r,level=st.session_state.level,autoplay=autoplay,
            storage_key='thermal-studio:'+st.session_state.mission_player_session,
            run_id=st.session_state.mission_player_id,
            visible_curves=st.session_state.get('simulation_inspector',{}).get('curves'),
        ),height=850,scrolling=False)

    with st.expander('How to read this flight'):
        st.caption('The timeline marks when the model switches power settings. Airspeed is prescribed, and the temperature curves show the model’s response.')
        flight_insights=insights(r,st.session_state.level)
        for title,body in flight_insights[2:3]+flight_insights[4:]:
            st.markdown(f'**{title}** {body}')
    st.button('View results & comparison',key='simulation_results',on_click=go_to_page,args=('Results & comparison',))

elif page=='Experiment lab':
    heading('CONTROLLED FLIGHT TEST','Experiment with the aircraft',
            'Change one input and compare two flights. The modified flight becomes the active setup for your next test.')
    saved_inputs=st.session_state.setdefault('experiment_inputs',{})
    mission=st.session_state.mission
    ambient=st.session_state.ambient
    st.caption(f'Current setup · Mission {mission} · {ambient:g}°C ambient')
    with st.container(border=True,key='experiment_controls'):
        st.markdown('### Ask a question')
        questions=list(GUIDED_EXPERIMENTS)
        kind=st.selectbox('Experiment preset',questions,index=questions.index(saved_inputs.get('question',questions[0])),
                          format_func=lambda question:GUIDED_EXPERIMENTS[question]['label'],
                          key='experiment_question',on_change=remember_experiment_input,args=('question','experiment_question'))
        spec=GUIDED_EXPERIMENTS[kind]
        st.markdown(f"**{spec['question']}**")
        change_key='experiment_change_'+kind
        prediction_key='experiment_prediction_'+kind
        change_col,prediction_col=st.columns(2)
        with change_col:
            minimum,maximum=spec['range']
            st.number_input(spec['input'],min_value=minimum,max_value=maximum,
                            value=saved_inputs.get(change_key,spec['default']),step=1.,key=change_key,
                            on_change=remember_experiment_input,args=(change_key,change_key))
            st.caption(describe_experiment_input(kind,mission,ambient,st.session_state.params))
        with prediction_col:
            predictions=['Higher','Lower','About the same']
            saved_prediction=saved_inputs.get(prediction_key)
            prediction_index=predictions.index(saved_prediction) if saved_prediction else None
            st.selectbox(f"Predict the {spec['focus']} peak",predictions,index=prediction_index,
                         placeholder='Choose a prediction (optional)',key=prediction_key,
                         on_change=remember_experiment_input,args=(prediction_key,prediction_key))
        st.button('Run experiment',key='run_experiment',type='primary',on_click=run_guided_experiment,
                  args=(kind,change_key,prediction_key))
        if error:=st.session_state.pop('experiment_error',None):
            st.error(error)

    if outcome:=st.session_state.get('last_experiment'):
        with st.container(border=True,key='experiment_feedback'):
            show_experiment_outcome(outcome)

    with st.expander('Advanced experiments and design presets'):
        st.caption('These shortcuts change component properties. The design presets can change several settings together.')
        for col,(name,description) in zip(st.columns(3),ADVANCED_EXPERIMENTS.items()):
            with col:
                st.button(name,key='exp_'+name,use_container_width=True,on_click=apply_experiment,args=(name,))
                st.caption(description)
        st.divider()
        presets=['Baseline','High performance','High efficiency','Maximum cooling']
        st.selectbox('Design preset',presets,index=presets.index(saved_inputs.get('preset',presets[0])),key='preset',
                     on_change=remember_experiment_input,args=('preset','preset'))
        st.button('Apply preset and simulate',on_click=apply_preset)
        st.button('Open model parameters',key='experiment_parameters',on_click=go_to_page,args=('Model parameters',))
    with st.expander('Save the current run'):
        save_label=st.text_input('Name this run',value=f'M{r.mission} — {len(st.session_state.history)+1:02d}')
        if st.button('Save run to this session'):
            save_run(save_label)
            st.success('Saved for before-and-after comparison.')
    st.button('View results & comparison',key='experiment_results',on_click=go_to_page,args=('Results & comparison',))

elif page=='Flight game':
    heading('FLIGHT MISSION · INTERACTIVE','Can you fly the route and land?',
            'This separate educational game lets you steer, change throttle, collect checkpoints, and watch battery energy and component heat. Flight motion is deliberately simplified.')
    design=st.session_state.get('workshop_analysis')
    active_choice=design[1] if design else Choice()
    st.caption(f'Hardware: {active_choice.motor} · {active_choice.battery} · {active_choice.propeller}. Change these in Build.')
    components.html(game_html(active_choice,r,capacity_retention=design[0][6]/100 if design else 1.),height=850,scrolling=False)
    st.caption('The game uses an approximate aerodynamic drag and steering model, not recorded M2/M3 trajectory data or validated aircraft flight dynamics. Its temperature thresholds are illustrative classroom settings.')
    st.button('Return to design workshop',on_click=go_to_page,args=('Propulsion workshop',),key='fly_to_build')

elif page=='Design challenges':
    heading('ENGINEERING SCENARIOS','Meet a design objective',
            'Pick a classroom scenario, set its requirements, and test your design on either recorded mission.')
    with st.container(border=True,key='challenge_controls'):
        choice=st.selectbox('Challenge scenario',list(CHALLENGE_SCENARIOS),index=st.session_state.challenge-1,
                            format_func=lambda i:CHALLENGE_SCENARIOS[i][0],key='challenge_scenario',
                            on_change=remember_challenge_setting,args=('challenge','challenge_scenario'))
        _,objective,hint=CHALLENGE_SCENARIOS[choice]
        st.markdown('**Objective**')
        st.write(objective)
        speed,output=st.columns(2) if choice!=1 else (st.container(),None)
        with speed:
            target=st.number_input('Minimum mean airspeed (m/s)',min_value=0.,max_value=120.,step=.5,
                                   value=st.session_state.get('challenge_speed',20.),key='challenge_speed_input',
                                   on_change=remember_challenge_setting,args=('challenge_speed','challenge_speed_input'))
        minimum_output=st.session_state.get('challenge_output',85)
        if output is not None:
            with output:
                minimum_output=st.slider('Minimum shaft energy (% of default)',0,100,step=5,
                                         value=minimum_output,key='challenge_output_input',
                                         on_change=remember_challenge_setting,args=('challenge_output','challenge_output_input'))
        ratio=minimum_output/100
        st.caption(f"Next attempt uses Mission {st.session_state.mission}, {st.session_state.ambient:g}°C ambient, and the applied model inputs.")
        st.button('Run and evaluate',type='primary',key='challenge_evaluate',on_click=evaluate_challenge)
        if error:=st.session_state.pop('challenge_error',None):
            st.error(error)

    attempt=st.session_state.get('challenge_attempts',{}).get(choice)
    if attempt is not None:
        with st.container(border=True,key='challenge_feedback'):
            if (attempt['mission']!=st.session_state.mission or attempt['ambient']!=st.session_state.ambient
                    or attempt['params']!=st.session_state.params or attempt['target']!=target
                    or (choice!=1 and attempt['ratio']!=ratio)):
                st.info('Inputs or requirements have changed. Run another attempt to update these results.')
            show_challenge_outcome(choice,attempt)

    with st.expander('Hint and scoring details'):
        st.write(hint)
        if choice==1:
            st.caption('This scenario uses the lower of each configured classroom cap and 60°C.')
        else:
            st.caption('The default comparison uses the same mission and ambient temperature with default model inputs.')
        st.caption('Scores are classroom feedback. Airspeed is prescribed, and shaft energy is a modeled output proxy.')

    experiment,parameters=st.columns(2)
    experiment.button('Try a change in Experiment',on_click=go_to_page,args=('Experiment lab',),use_container_width=True)
    parameters.button('Open model parameters',on_click=go_to_page,args=('Model parameters',),use_container_width=True)

elif page=='Results & comparison':
    heading('INTERPRET THE EVIDENCE','What did the simulation show?','Key outcomes and explanations based on the actual numerical histories—not canned examples.')
    temperature_cards(r)
    c1,c2,c3,c4=st.columns(4)
    c1.metric('Total convective energy',f'{a["total_convection"]/1000:,.1f} kJ')
    c2.metric('Input electrical energy',f'{a["electrical_j"]/1000:,.1f} kJ')
    c3.metric('Mean prescribed airspeed',f'{a["mean_speed"]:.1f} m/s')
    c4.metric('Smallest temperature margin',f'{a["margins"][a["closest"]]:.1f}°C')
    st.markdown('### Here is what you can conclude')
    for title,body in insights(r,st.session_state.level):
        with st.container(border=True):
            st.markdown('**'+title+'**');st.write(body)
    st.divider();st.markdown('### Before-and-after comparison')
    if st.session_state.history:
        labels=[entry['label'] for entry in st.session_state.history]
        options=list(range(len(labels)))
        selected=st.session_state.get('comparison_index')
        idx=st.selectbox('Compare current simulation against a saved run',options,
                         index=selected if selected in options else len(options)-1,
                         format_func=labels.__getitem__,
                         key='comparison_run',on_change=remember_comparison)
        previous=st.session_state.history[idx]['run']
        difference=compare(previous,r)
        cols=st.columns(3)
        for col,name in zip(cols,('Motor','ESC','Battery')):
            with col:st.metric(name+' peak change',f'{difference[name]:+.2f}°C',delta=f'{difference[name]:+.2f}°C',delta_color='inverse')
        st.caption('Solid lines show the current run. Dotted lines show the selected saved run.')
        st.plotly_chart(plot_run(r,compare_run=previous),use_container_width=True)
        if previous.mission!=r.mission:st.warning('These runs use different aircraft missions. Interpret differences with caution because operating conditions and durations also differ.')
    else:st.info('No earlier runs saved yet. Run a test in Experiment to save its baseline for comparison.')
    export=pd.DataFrame({'Time_s':r.time,'Motor_C':r.motor,'ESC_C':r.esc,'Battery_C':r.battery,'Airspeed_m_s':r.velocity,'Motor_h_W_m2K':r.h_motor,'ESC_h_W_m2K':r.h_esc})
    st.download_button('Download current simulation as CSV',export.to_csv(index=False).encode(),file_name=f'thermal_M{r.mission}_results.csv',mime='text/csv')
    st.markdown('<div class="disclaimer">Example operating limits are not verified hardware ratings. The motor/ESC convection correlation is approximate; this app does not compute CFD, propeller aerodynamics, or aircraft flight performance.</div>',unsafe_allow_html=True)

elif page=='Model parameters':
    heading('EXPLORE THE EQUATIONS','Model parameters','Edit the actual thermal-system inputs. The learning level determines which parameters are exposed; the numerical model is identical for every level.')
    mode_note()
    st.caption('Change learning level in the sidebar to see more parameter groups. Draft edits stay in this session. Select Apply all changes and run simulation to calculate results with them.')
    if st.session_state.pop('parameters_updated',False):
        st.success('Parameters applied. The previous run is available for comparison.')
    st.write(f'Editing aircraft **Mission {st.session_state.mission}** profile. M2 and M3 have independent current, voltage, efficiency, and duration settings.')
    # Explorer has extensive power, thermal and cooling parameters; Student and Engineer progressively unlock detail.
    FIELD_GROUPS=[
      ('Flight profile', 'mX', [
          ('voltageTakeoff','Takeoff voltage','V',1),('voltageCruise','Cruise voltage','V',1),
          ('currentTakeoff','Takeoff current','A',1),('currentCruise','Cruise current','A',1),
          ('motorEfficiency','Motor efficiency','fraction',1),('takeoffDuration','Takeoff duration','s',1),('cruiseDuration','Cruise duration','s',1)]),
      ('Motor', 'motor', [('mass','Mass','kg',1),('area','Cooling area','m²',1),('cp','Specific heat','J/(kg K)',2),
                          ('length','Characteristic length','m',2),('constantH','Fixed convection h','W/(m² K)',3)]),
      ('Electronic speed controller', 'esc', [('efficiency','Electrical efficiency','fraction',1),('mass','Mass','kg',1),
                    ('area','Cooling area','m²',1),('cp','Specific heat','J/(kg K)',2),('length','Characteristic length','m',2),
                    ('constantH','Fixed convection h','W/(m² K)',3)]),
      ('Battery','battery',[('mass','Mass','kg',1),('area','Cooling area','m²',1),('h','Effective convection h','W/(m² K)',1),
             ('resistanceTakeoff','Takeoff resistance','Ω',1),('resistanceCruise','Cruise resistance','Ω',1),('cp','Specific heat','J/(kg K)',2)]),
      ('Cooling & airspeed','sim',[('speedMultiplier','Airspeed multiplier','×',1),('constantSpeed','Prescribed airspeed','m/s',1),
                                  ('sampleRateHz','Data sampling rate','Hz',3),('finalTime','Custom duration','s',3),('timeStep','Euler time step','s',3)]),
      ('Air properties','air',[('rho','Air density','kg/m³',2),('k','Thermal conductivity','W/(m K)',2),('mu','Dynamic viscosity','Pa·s',3),('Pr','Prandtl number','dimensionless',3)]),
      ('Demonstration thermal limits','limits',[('motor','Motor threshold','°C',1),('esc','ESC threshold','°C',1),('battery','Battery threshold','°C',1)])
    ]
    levels={'Explorer':1,'Student':2,'Engineer':3};maxlevel=levels[st.session_state.level]
    count=sum(1 for title,section,fields in FIELD_GROUPS for k,label,unit,lvl in fields if lvl<=maxlevel)
    st.markdown(f'**{count} numerical controls visible** in {st.session_state.level} mode.')
    # All levels get meaningful simulation controls, not just scalar numeric values.
    # Store draft inputs as widgets change so leaving this page preserves them.
    draft=st.session_state.parameter_draft
    with st.container():
        new_values={}
        for title,section,fields in FIELD_GROUPS:
            subset=[f for f in fields if f[3]<=maxlevel]
            if not subset:continue
            with st.expander(f'{title}  ·  {len(subset)} controls',expanded=(section=='mX')):
                cols=st.columns(2)
                for j,(key,label,unit,tier) in enumerate(subset):
                    group=f'm{st.session_state.mission}' if section=='mX' else section
                    applied=float(st.session_state.params[group][key])
                    val=draft.get((group,key),applied)
                    wid=f'param_{st.session_state.edit_version}_{group}_{key}'
                    fmt='%.6f' if abs(applied)<.01 else '%.4f' if abs(applied)<1 else '%.2f'
                    with cols[j%2]:
                        nv=st.number_input(f'{label} · {unit}',value=val,format=fmt,key=wid,
                                           on_change=remember_parameter,args=(group,key,wid),
                                           help=f'{group}.{key}. SI units except temperature limits.')
                    new_values[(group,key)]=nv
        with st.expander('Model / simulation switches',expanded=True):
            keys=['speedSource','coolingMode']+(['durationMode'] if maxlevel>=2 else [])+(['timeSource'] if maxlevel>=3 else [])
            new_options={}
            options={'speedSource':['Recorded','Constant speed'],'coolingMode':['Velocity dependent','Constant h'],
                     'durationMode':['Auto','Custom'],'timeSource':['Recorded timestamps','Uniform samples']}
            for key in keys:
                val=draft.get(('sim',key),st.session_state.params['sim'][key])
                wid=f'opt_{st.session_state.edit_version}_{key}'
                new_options[key]=st.selectbox(key,options[key],index=options[key].index(val),key=wid,
                                              on_change=remember_parameter,args=('sim',key,wid))
        submitted=st.button('Apply all changes and run simulation',type='primary',use_container_width=True)
    if submitted:
        p=deepcopy(st.session_state.params)
        for (section,key),val in new_values.items():p[section][key]=float(val)
        for k,v in new_options.items():p['sim'][k]=v
        try:
            trial=simulate(st.session_state.mission,st.session_state.ambient,p)
            save_run('Before parameter changes');st.session_state.params=p;st.session_state.run=trial
            for group,key in new_values:
                draft.pop((group,key),None)
            for key in new_options:
                draft.pop(('sim',key),None)
            st.session_state.edit_version+=1
            st.session_state.parameters_updated=True
            st.rerun()
        except Exception as exc:st.error(f'Invalid configuration: {exc}')
    c1,c2=st.columns(2)
    with c1:
        st.button('Reset all inputs to original ADT values',use_container_width=True,on_click=reset)
    with c2:
        if st.button('Save the current run for comparison',use_container_width=True):save_run();st.success('Saved to this session.')
    st.markdown('<div class="disclaimer">Ranges in this editor are not guaranteed safe operating values. You should use component data sheets for real maximum temperatures and only draw design conclusions within this simplified model’s assumptions.</div>',unsafe_allow_html=True)

    with st.expander('How the thermal model works'):
        st.markdown('<div class="section-kicker">THE PROPULSION ENERGY PATH</div>',unsafe_allow_html=True)
        st.markdown('''<div class="energy-row"><div class="energy-step"><span>🔋 Battery</span><small>Stores energy · internal resistance generates heat</small></div>
        <div class="arrow">→</div><div class="energy-step"><span>⚡ ESC</span><small>Controls electrical power · some energy becomes heat</small></div>
        <div class="arrow">→</div><div class="energy-step"><span>⚙️ Motor</span><small>Turns electrical input into shaft power · loses energy as heat</small></div>
        <div class="arrow">→</div><div class="energy-step"><span>✈️ Propeller</span><small>Accelerates air to generate thrust (not solved by this model)</small></div></div>''',unsafe_allow_html=True)
        c1,c2,c3=st.columns(3)
        with c1:card('01 · Heat generation','Inefficiency produces heat in the motor and ESC. The battery heats through <b>I²R</b> resistance losses. Try changing current to see the difference.')
        with c2:card('02 · Thermal mass','Mass and specific heat determine how much energy is needed to raise a component’s temperature. A small part can warm quickly.')
        with c3:card('03 · Convective cooling','Moving air takes heat away. The motor and ESC are exposed; the battery sits inside the fuselage with a much lower assumed cooling coefficient.')
        st.markdown('### The engineering equation')
        st.latex(r'mc_p\frac{dT}{dt}=\dot Q_{\mathrm{generated}}-hA(T-T_\infty)')
        st.caption('This exact lumped-energy-balance idea drives the three numerical temperature histories; the app uses a forward-Euler numerical solution.')

show_stage_navigation(page)
