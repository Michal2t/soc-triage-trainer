# Tier 1 SOC Triage & Incident Reporting Trainer (Offline Python / Streamlit MVP)

An offline, plain-Python Tier 1 SOC training simulator using **Streamlit**, **pandas**, and the Python standard library (no LLMs, no external APIs).

## Quick Start (Local)

```bash
cd soc_trainer_mvp
pip install -r requirements.txt
streamlit run app.py
```

## Features
- **3 Difficulty Tiers**:
  - `Tier 1: Foundational` — single-IP brute force (failed-only & eventual success), textbook Impossible Travel + `bulk_export`, clean benign traffic.
  - `Tier 2: Gray-Area & Cross-Log Correlation` — corporate VPN impossible travel, approved business traveler (`approved_travel`), off-hours `Service_Account`, subtle sign-in + HR `bulk_export` pivot.
  - `Tier 3: Stealth & Persistence` — low-and-slow spray across 9 accounts, MFA fatigue (`mfa_denied` burst + `inbox_rule_created`/`oauth_app_consent`), compromised `IT_Admin` `role_privilege_change` in `AWS_Console`.
- **NIST SP 800-61 Rev. 3** *Detect* & *Respond* workflow playbook and gold-standard Model Handover Tickets.
- **Informative Triage Speed SLA**: Tracks elapsed time against estimated Tier 1 SOC targets without affecting your `0–100` score.
