"""Interactive propulsion design workshop. All catalog entries are teaching examples."""
from __future__ import annotations
import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st
from propulsion import MOTORS, BATTERIES, PROPELLERS, Choice, solve_point, motor_curve, mission_trace

C = dict(cyan="#58dce9", amber="#f6bb71", green="#78d3a4", red="#f17d75", muted="#93a6b9")


def _chart_layout(fig, title, ytitle):
    fig.update_layout(
        template="plotly_dark", paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(15,30,49,.65)", title=title,
        height=330, margin=dict(l=26,r=18,t=54,b=28),
        xaxis=dict(gridcolor="#274052", zeroline=False),
        yaxis=dict(title=ytitle,gridcolor="#274052",zeroline=False),
        legend=dict(orientation="h",y=1.12,x=0),
    )
    return fig


def render_workshop(run):
    st.markdown("### Design your propulsion system")
    st.write(
        "Build a system that can turn stored electrical energy into thrust. "
        "Pick each component, predict what will change, then run the design analysis. "
        "This is a simplified teaching model, not a manufacturer-validated performance simulator."
    )
    st.info("Your task: change **one component at a time**. Watch how RPM, thrust, energy use, and heat respond.")
    with st.expander("How does the propulsion system work?",expanded=False):
        st.markdown(
            "**Battery** supplies electrical energy → **ESC** regulates power → "
            "**motor** produces torque → **propeller** accelerates air to produce thrust. "
            "Electrical and mechanical losses become heat. The selected propeller loads the motor, "
            "so a bigger propeller does not automatically mean greater RPM or thrust."
        )
        st.caption("Unlike the legacy thermal simulator, the workshop solves a coupled approximate motor–propeller operating point.")

    with st.form("propulsion_design"):
        st.markdown("#### 1 · Choose your components")
        a,b,c = st.columns(3)
        motor = a.selectbox("Motor type",list(MOTORS),index=1,help="KV indicates approximate no-load RPM per volt. Winding resistance influences heating.")
        battery = b.selectbox("Battery pack",list(BATTERIES),index=1,help="Cell count changes pack voltage. Capacity changes how long the battery can supply current.")
        prop = c.selectbox("Propeller",list(PROPELLERS),index=1,help="Diameter and pitch influence load, thrust, and advance ratio.")
        st.markdown("#### 2 · Choose how to fly")
        x,y,z = st.columns(3)
        takeoff = x.slider("Takeoff throttle",25,100,82,5,help="Higher throttle increases applied voltage, subject to motor and propeller loading.")
        cruise = y.slider("Cruise throttle",15,100,58,5,help="The prescribed mission airspeed is not recalculated when throttle changes.")
        soc = z.slider("Starting battery charge (%)",20,100,100,5,help="Initial state of charge. Less charge means lower approximate open-circuit voltage.")
        guess = st.radio("3 · Predict: which result will change most?",[
            "Motor RPM / thrust","Battery energy use","Component temperatures"
        ],horizontal=True)
        submitted = st.form_submit_button("Analyze this propulsion design",type="primary",use_container_width=True)
    current=(motor,battery,prop,takeoff,cruise,soc,run.mission,run.ambient)
    if submitted:
        try:
            choice=Choice(motor,battery,prop)
            trace=mission_trace(choice,run,takeoff_throttle=takeoff/100,cruise_throttle=cruise/100,initial_soc=soc/100)
            st.session_state.workshop_analysis=(current,choice,trace,guess)
        except Exception as exc:
            st.error(f"Unable to run the design: {exc}")

    stored=st.session_state.get("workshop_analysis")
    if not stored:
        st.caption("Choose your design above, then select **Analyze this propulsion design** to see the results.")
        return
    fingerprint,choice,trace,prediction=stored
    if current!=fingerprint:
        st.warning("The controls have changed. Select **Analyze** again to update these results.")
    st.markdown("### 4 · Inspect your design")
    mid=float(run.p[f"m{run.mission}"]["takeoffDuration"])
    cruise_idx=int(np.searchsorted(trace["time"],mid))
    cruise_idx=min(cruise_idx,len(trace["time"])-1)
    point=solve_point(choice,cruise/100,float(trace["airspeed_mps"][cruise_idx]),float(trace["soc"][cruise_idx]),rho=run.p["air"]["rho"])
    m1,m2,m3,m4=st.columns(4)
    m1.metric("Cruise propeller RPM",f'{point.rpm:,.0f}')
    m2.metric("Cruise thrust",f'{point.thrust_n:.1f} N')
    m3.metric("Energy used",f'{trace["energy_used_wh"][-1]:.1f} Wh')
    m4.metric("Battery charge remaining",f'{trace["soc"][-1]*100:.0f}%')
    st.caption("These estimates use generic example components and the **recorded** flight airspeed. They do not predict a new speed or guarantee flight capability.")

    if point.warnings:
        for warning in point.warnings:
            st.warning(warning + " The rating is an illustrative catalog value, not verified hardware data.")

    motor_tab,prop_tab,energy_tab,heat_tab=st.tabs([
        "Motor curves","Propeller & load","Battery & flight energy","Thermal response"
    ])
    with motor_tab:
        curves=motor_curve(choice)
        fig=go.Figure()
        fig.add_trace(go.Scatter(x=curves["rpm"],y=curves["torque_nm"],name="Torque",line_color=C["cyan"]))
        st.plotly_chart(_chart_layout(fig,"Motor torque vs RPM (fixed nominal voltage)","Torque (N·m)"),use_container_width=True)
        fig=go.Figure()
        fig.add_trace(go.Scatter(x=curves["rpm"],y=curves["shaft_w"],name="Shaft output",line_color=C["green"]))
        fig.add_trace(go.Scatter(x=curves["rpm"],y=curves["electrical_w"],name="Electrical input",line_color=C["amber"]))
        st.plotly_chart(_chart_layout(fig,"Power vs RPM (motor characteristic)","Power (W)"),use_container_width=True)
        fig=go.Figure(go.Scatter(x=curves["rpm"],y=curves["efficiency"]*100,line_color=C["cyan"],name="Motor efficiency"))
        st.plotly_chart(_chart_layout(fig,"Approximate motor efficiency (not a measured map)","Efficiency (%)"),use_container_width=True)
        st.info("A faster motor can produce less torque at a given current. The propeller determines where the motor actually operates on these curves.")
    with prop_tab:
        speeds=np.linspace(0,35,36)
        points=[solve_point(choice,cruise/100,float(v),float(soc/100),rho=run.p["air"]["rho"]) for v in speeds]
        fig=go.Figure()
        fig.add_trace(go.Scatter(x=speeds,y=[p.thrust_n for p in points],name="Thrust",line_color=C["cyan"]))
        st.plotly_chart(_chart_layout(fig,"Propeller thrust vs airspeed","Thrust (N)"),use_container_width=True)
        fig=go.Figure()
        fig.add_trace(go.Scatter(x=speeds,y=[p.rpm for p in points],name="Loaded RPM",line_color=C["amber"]))
        st.plotly_chart(_chart_layout(fig,"Loaded propeller RPM vs airspeed","RPM"),use_container_width=True)
        st.caption("Approximate coefficients represent a generic propeller family. Static thrust and forward-flight thrust differ; no blade-element or CFD analysis is used.")
    with energy_tab:
        fig=go.Figure()
        fig.add_trace(go.Scatter(x=trace["time"],y=trace["soc"]*100,name="SOC",line_color=C["green"]))
        st.plotly_chart(_chart_layout(fig,"Battery state of charge during recorded flight","Charge (%)"),use_container_width=True)
        fig=go.Figure()
        fig.add_trace(go.Scatter(x=trace["time"],y=trace["battery_v"],name="Terminal voltage",line_color=C["amber"]))
        fig.add_trace(go.Scatter(x=trace["time"],y=trace["amps"],name="Current (A)",line_color=C["cyan"],yaxis="y2"))
        _chart_layout(fig,"Battery voltage sag and draw","Voltage (V)")
        fig.update_layout(yaxis2=dict(title="Current (A)",overlaying="y",side="right",showgrid=False))
        st.plotly_chart(fig,use_container_width=True)
        used=float(trace["energy_used_wh"][-1])
        remain=float(trace["soc"][-1]*BATTERIES[choice.battery].capacity_ah*BATTERIES[choice.battery].cells*3.75)
        st.write(f"**Estimated electrical energy used:** {used:.1f} Wh. "
                 f"**Approximate nominal energy remaining:** {remain:.1f} Wh.")
        st.caption("Endurance depends on the assumed load profile. Battery aging, temperature-dependent capacity, and detailed discharge curves are not included.")
    with heat_tab:
        fig=go.Figure()
        for name,color in [("motor",C["red"]),("esc",C["cyan"]),("battery",C["green"])]:
            fig.add_trace(go.Scatter(x=trace["time"],y=trace[name+"_c"],name=name.title(),line_color=color))
        fig.add_vline(x=mid,line_dash="dash",line_color=C["amber"])
        st.plotly_chart(_chart_layout(fig,"Predicted lumped temperatures","Temperature (°C)"),use_container_width=True)
        st.caption("Heat sources use the coupled design model; convection and thermal capacities use the existing model assumptions. These are **component-average** temperatures, not local hotspots.")
    st.markdown("#### 5 · What did you learn?")
    st.write(
        f"You predicted that **{prediction.lower()}** would be the most noticeable result. "
        "Compare this design with a different motor, battery, or propeller. "
        "Increasing electrical loading can increase thrust but also losses and battery drain. "
        "Your next step is to test one change and compare the curves."
    )
    df=pd.DataFrame({k:np.asarray(v) for k,v in trace.items()})
    st.download_button("Download this design's time history (CSV)",df.to_csv(index=False).encode(),file_name="propulsion_design.csv",mime="text/csv")
