"""
app.py
------
Interactive Tier 1 SOC Triage & Incident Reporting Trainer (Streamlit).
Run locally with:
    streamlit run app.py
"""

from __future__ import annotations

from pathlib import Path
import time

import pandas as pd
import streamlit as st

from data_gen import DEFAULT_DATA_DIR, DIFFICULTY_TIERS, generate_shift_data
from grader import (
    ACTION_OPTIONS,
    SEVERITY_ORDER,
    VERDICT_OPTIONS,
    compute_session_scorecard,
    format_duration,
    grade_submission,
    load_answer_key,
)
from soc_engine import SOCEngine


st.set_page_config(
    page_title="Tier 1 SOC Triage Trainer",
    layout="wide",
    initial_sidebar_state="expanded",
)


def init_shift(seed: int, difficulty: str) -> None:
    """Generate a fresh 24-hour shift dataset and reset session triage state."""
    generate_shift_data(seed=seed, difficulty=difficulty, output_dir=DEFAULT_DATA_DIR)
    st.session_state["shift_seed"] = seed
    st.session_state["difficulty"] = difficulty
    st.session_state["submissions"] = {}
    st.session_state["alert_start_times"] = {}
    st.session_state["selected_alert_id"] = "ALT-001"


if "shift_seed" not in st.session_state:
    data_exists = (
        (DEFAULT_DATA_DIR / "signin_logs.csv").exists()
        and (DEFAULT_DATA_DIR / "activity_logs.csv").exists()
        and (DEFAULT_DATA_DIR / "answer_key.json").exists()
    )
    if not data_exists:
        generate_shift_data(seed=42, difficulty="tier1", output_dir=DEFAULT_DATA_DIR)
    st.session_state["shift_seed"] = 42
    st.session_state["difficulty"] = "tier1"
    st.session_state["submissions"] = {}
    st.session_state["alert_start_times"] = {}
    st.session_state["selected_alert_id"] = "ALT-001"

if "alert_start_times" not in st.session_state:
    st.session_state["alert_start_times"] = {}


engine = SOCEngine(data_dir=DEFAULT_DATA_DIR)
answer_key = load_answer_key(DEFAULT_DATA_DIR / "answer_key.json")
submissions = st.session_state["submissions"]
scorecard = compute_session_scorecard(submissions, len(engine.alerts))


# ------------------------------------------------------------------
# Sidebar: Shift Controls & Alert Triage Queue
# ------------------------------------------------------------------
with st.sidebar:
    st.title("SOC Shift Console")
    st.caption(
        f"Shift Date: {answer_key['shift_date']} · {answer_key.get('difficulty_label', 'Tier 1: Foundational')} · Seed #{st.session_state['shift_seed']}"
    )

    selected_difficulty = st.selectbox(
        "Difficulty Tier",
        options=list(DIFFICULTY_TIERS.keys()),
        index=list(DIFFICULTY_TIERS.keys()).index(
            st.session_state.get("difficulty", "tier1")
        ),
        format_func=lambda k: DIFFICULTY_TIERS[k],
    )

    col_seed, col_btn = st.columns([1, 1])
    with col_seed:
        new_seed = st.number_input("Shift Seed", min_value=1, max_value=9999, value=st.session_state["shift_seed"] + 1)
    with col_btn:
        st.write("")
        if st.button("New 24h Shift", use_container_width=True):
            init_shift(int(new_seed), selected_difficulty)
            st.rerun()

    if selected_difficulty != st.session_state.get("difficulty"):
        init_shift(int(st.session_state["shift_seed"]), selected_difficulty)
        st.rerun()

    st.divider()
    st.subheader(f"Alert Queue ({scorecard['completed']}/{len(engine.alerts)} Triaged)")

    for alert in engine.alerts:
        graded = submissions.get(alert.alert_id)
        status_label = f"[{graded['total_score']}/100]" if graded else "[Pending]"
        btn_label = f"{alert.alert_id} · {alert.preliminary_severity} {status_label}"
        if st.button(btn_label, key=f"q_{alert.alert_id}", use_container_width=True):
            st.session_state["selected_alert_id"] = alert.alert_id
            st.rerun()

    st.divider()
    st.metric("Session Avg Score", f"{scorecard['average_score']}/100")
    st.metric("Verdict Accuracy", f"{scorecard['verdict_accuracy_pct']}%")


# ------------------------------------------------------------------
# Main Workspace Tabs
# ------------------------------------------------------------------
tab_triage, tab_explorer, tab_playbook, tab_scorecard = st.tabs(
    ["Alert Investigation", "24h Log Explorer", "NIST SP 800-61 Playbook", "Session Scorecard"]
)


# TAB 1: Alert Investigation & Triage Submission
with tab_triage:
    selected_id = st.session_state.get("selected_alert_id", "ALT-001")
    alert = engine.get_alert(selected_id) or engine.alerts[0]
    if alert.alert_id not in st.session_state["alert_start_times"]:
        st.session_state["alert_start_times"][alert.alert_id] = time.time()
    evidence = engine.get_alert_evidence(alert.alert_id)

    st.header(f"{alert.alert_id}: {alert.rule_name}")
    st.caption(
        f"Rule {alert.rule_id} · Detected {alert.detected_at} · "
        f"Preliminary Severity: {alert.preliminary_severity} · "
        f"Target SOC SLA: {format_duration(alert.target_sla_seconds)} · Events: {alert.event_count}"
    )
    st.info(alert.trigger_summary)

    # Enrichment Row: User Directory + IP Threat Intel
    col_user, col_ip = st.columns(2)
    with col_user:
        st.subheader("Identity Enrichment (User Directory)")
        if "@" in alert.primary_user:
            user_profile = engine.users_by_upn.get(alert.primary_user)
            if user_profile:
                st.write(f"**Name:** {user_profile['display_name']} ({user_profile['risk_tier']})")
                st.write(f"**UPN:** `{user_profile['user_upn']}`")
                st.write(f"**Department / Role:** {user_profile['department']} — {user_profile['role']}")
                st.write(f"**Home Location:** {user_profile['home_city']}, {user_profile['home_country']}")
                st.write(f"**Travel Notice:** {user_profile['travel_notice']}")
                st.write(f"**MFA Method:** {user_profile['mfa_method']}")
        else:
            st.write(f"Targeted Scope: **{alert.primary_user}**")
            st.caption("Use the Log Explorer or IP Pivot below to inspect all targeted accounts.")

    with col_ip:
        st.subheader("Network Enrichment (IP Threat Intel)")
        ip_intel = engine.ip_intel_by_ip.get(alert.primary_ip)
        if ip_intel:
            st.write(f"**Source IP:** `{ip_intel['ip']}`")
            st.write(f"**Reputation:** {ip_intel['reputation']}")
            st.write(f"**ASN / Category:** {ip_intel['asn']} · {ip_intel['category']}")
            st.write(f"**Geo:** {ip_intel['city']}, {ip_intel['country']}")
            st.write(f"**Analyst Note:** {ip_intel['notes']}")

    # Evidence Tables: Sign-In Logs & Post-Auth Activity Logs
    st.subheader("1. Correlated Sign-In Events (signin_logs.csv)")
    st.dataframe(evidence["signin_logs"], use_container_width=True, hide_index=True)

    st.subheader("2. Correlated Post-Auth Activity (activity_logs.csv)")
    if evidence["activity_logs"].empty:
        st.warning("No post-authentication activity logs linked to this alert IP/window.")
    else:
        st.dataframe(evidence["activity_logs"], use_container_width=True, hide_index=True)

    # Quick Pivot Controls
    with st.expander("Cross-Log Pivot Tool (Lookup full 24h history by User or IP)"):
        p_col1, p_col2 = st.columns(2)
        with p_col1:
            pivot_upn = st.selectbox(
                "Pivot by User UPN",
                options=[u["user_upn"] for u in engine.kb["users"]],
                index=0,
            )
            u_res = engine.lookup_user(pivot_upn)
            st.caption(f"Sign-ins: {len(u_res['signin_logs'])} · Activities: {len(u_res['activity_logs'])}")
            st.dataframe(u_res["signin_logs"].tail(8), use_container_width=True, hide_index=True)
        with p_col2:
            pivot_ip = st.selectbox(
                "Pivot by Source IP",
                options=[i["ip"] for i in engine.kb["ip_intel"]],
                index=0,
            )
            ip_res = engine.lookup_ip(pivot_ip)
            st.caption(f"Sign-ins: {len(ip_res['signin_logs'])} · Activities: {len(ip_res['activity_logs'])}")
            st.dataframe(ip_res["activity_logs"], use_container_width=True, hide_index=True)

    st.divider()
    st.subheader("Tier 1 Triage & Escalation Submission")

    with st.form(key=f"triage_form_{alert.alert_id}"):
        f_col1, f_col2, f_col3 = st.columns(3)
        with f_col1:
            verdict_choice = st.selectbox("Verdict (30 pts)", VERDICT_OPTIONS)
        with f_col2:
            severity_choice = st.selectbox("Severity (20 pts)", SEVERITY_ORDER, index=2)
        with f_col3:
            action_choice = st.selectbox("NIST Respond Action (25 pts)", ACTION_OPTIONS)

        handover_note = st.text_area(
            "Escalation / Closure Handover Note (25 pts — include UPN, IP, and key evidence)",
            height=110,
            placeholder="Example: Confirmed compromised session for elena.vance@northstar.corp from 194.26.135.82...",
        )
        submitted = st.form_submit_button("Submit & Grade Triage", type="primary")

    if submitted:
        start_ts = st.session_state["alert_start_times"].get(alert.alert_id, time.time())
        elapsed_secs = max(1, int(round(time.time() - start_ts)))
        result = grade_submission(
            alert_id=alert.alert_id,
            user_verdict=verdict_choice,
            user_severity=severity_choice,
            user_action=action_choice,
            handover_note=handover_note,
            answer_key=answer_key,
            elapsed_seconds=elapsed_secs,
            target_sla_seconds=alert.target_sla_seconds,
        )
        st.session_state["submissions"][alert.alert_id] = result
        st.rerun()

    # Display Grading Result & Model Ticket if graded
    if alert.alert_id in st.session_state["submissions"]:
        res = st.session_state["submissions"][alert.alert_id]
        b = res["breakdown"]
        t_info = res["triage_time"]
        status_text = "PASS" if res["passed"] else "NEEDS REVIEW"
        st.success(f"Score: {res['total_score']} / 100 ({status_text})")

        m1, m2, m3, m4 = st.columns(4)
        m1.metric("Verdict", f"{b['verdict_score']}/{b['verdict_max']}", "Correct" if b["verdict_correct"] else f"Expected: {b['expected_verdict']}")
        m2.metric("Severity", f"{b['severity_score']}/{b['severity_max']}", "Correct" if b["severity_correct"] else f"Expected: {b['expected_severity']}")
        m3.metric("Action", f"{b['action_score']}/{b['action_max']}", "Correct" if b["action_correct"] else "Mismatch")
        m4.metric("Note Entities", f"{b['note_score']}/{b['note_max']}")

        sla_msg = (
            f"Triage Speed (Informative — Unscored): "
            f"Took {t_info['formatted_elapsed']} vs. Estimated SOC Target {t_info['formatted_target']} — "
            + ("Within Target SLA" if t_info["within_sla"] else "Over Target SLA")
        )
        if t_info["within_sla"]:
            st.success(sla_msg)
        else:
            st.error(sla_msg)

        st.write(f"**Entity Check:** {b['note_feedback']}")
        st.subheader("Model Handover Ticket (Gold Standard)")
        st.code(res["model_ticket"], language="text")


# TAB 2: 24h Log Explorer
with tab_explorer:
    st.header("24-Hour Shift Log Explorer")
    e_col1, e_col2, e_col3 = st.columns([1, 2, 1])
    with e_col1:
        source_choice = st.radio("Log Source", ["signin", "activity"], horizontal=True)
    with e_col2:
        search_q = st.text_input("Search by UPN, IP, operation, or detail")
    with e_col3:
        status_opt = st.selectbox("Status Filter", ["All", "Success", "Failure"])

    filtered_df = engine.filter_logs(
        log_type=source_choice,
        query=search_q,
        status_filter=status_opt,
    )
    st.caption(f"Showing {len(filtered_df)} events")
    st.dataframe(filtered_df, use_container_width=True, hide_index=True)


# TAB 3: NIST SP 800-61 Rev. 3 Playbook
with tab_playbook:
    st.header("NIST SP 800-61 Rev. 3 Tier 1 Playbook")
    st.subheader("Detect Workflow")
    for step in engine.kb["nist_playbook"]["detect_steps"]:
        st.markdown(f"**{step['step']}** (`{step['nist_ref']}`) — {step['guidance']}")

    st.subheader("Respond Decision Matrix")
    st.dataframe(
        pd.DataFrame(engine.kb["nist_playbook"]["respond_actions"]),
        use_container_width=True,
        hide_index=True,
    )

    st.subheader("Common Tier 1 Scenario Patterns")
    st.dataframe(
        pd.DataFrame(engine.kb["nist_playbook"]["scenario_guides"]),
        use_container_width=True,
        hide_index=True,
    )


# TAB 4: Session Scorecard
with tab_scorecard:
    st.header("Shift Session Scorecard")
    s1, s2, s3, s4, s5 = st.columns(5)
    s1.metric("Alerts Triaged", f"{scorecard['completed']} / {scorecard['total_alerts']}")
    s2.metric("Average Score", f"{scorecard['average_score']} / 100")
    s3.metric("Verdict Accuracy", f"{scorecard['verdict_accuracy_pct']}%")
    s4.metric("Action Accuracy", f"{scorecard['action_accuracy_pct']}%")
    s5.metric("Avg Time (Unscored)", format_duration(scorecard["avg_triage_seconds"]) if scorecard["completed"] else "—")

    if submissions:
        rows = []
        for aid, item in submissions.items():
            bd = item["breakdown"]
            tt = item["triage_time"]
            rows.append(
                {
                    "Alert ID": aid,
                    "Score": item["total_score"],
                    "Passed": item["passed"],
                    "Triage Time": tt["formatted_elapsed"],
                    "Target SLA": tt["formatted_target"],
                    "SLA Status": "Within SLA" if tt["within_sla"] else "Over Target",
                    "Expected Verdict": bd["expected_verdict"],
                    "Action Correct": bd["action_correct"],
                }
            )
        st.dataframe(pd.DataFrame(rows), use_container_width=True, hide_index=True)
    else:
        st.info("No alerts triaged yet. Complete an alert in the Alert Investigation tab to populate your scorecard.")
