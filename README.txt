================================================================================
SOC TRIAGE TRAINER
Offline Tier 1 SOC Triage & NIST SP 800-61 Rev. 3 Incident Reporting Simulator
================================================================================

OVERVIEW & PURPOSE
------------------
SOC Triage Trainer is an offline cybersecurity training simulator designed for
aspiring and junior Tier 1 Security Operations Center (SOC) analysts. It lets
you practice realistic 24-hour alert triage, cross-log pivoting, threat
intelligence enrichment, and concise incident handover reporting without relying
on external APIs, cloud accounts, or runtime LLMs.

Everything runs deterministically on your local machine.

CORE FUNCTIONALITY
------------------
1. 24-Hour Shift Queue & 3 Scenario Difficulty Tiers
   - Tier 1 (Foundational): Single-IP brute force (failed-only & eventual
     success), textbook Impossible Travel + bulk_export, and benign corporate
     activity.
   - Tier 2 (Gray-Area & Cross-Log Correlation): Corporate VPN "Impossible
     Travel" false positives, authorized business travelers (approved_travel +
     managed device + MFA), off-hours Service_Account scheduled jobs, and subtle
     logins whose malicious HR bulk_export is only visible by pivoting into
     activity_logs.csv.
   - Tier 3 (Stealth & Persistence): Low-and-slow distributed password sprays
     across 9 accounts, MFA fatigue bursts followed by inbox_rule_created and
     oauth_app_consent persistence, and compromised IT_Admin sessions executing
     role_privilege_change inside AWS_Console.

2. Investigation & Cross-Log Pivoting
   - Inspect correlated sign-in events (signin_logs.csv) and post-auth activity
     logs (activity_logs.csv), User Directory profiles, and IP Threat Intel.
   - Use 1-click "Pivot User 24h", "Pivot IP 24h", and "Log Explorer" CSV
     search/download tools to confirm or rule out post-authentication impact.

3. Threat Intelligence View
   - Dynamically analyzes IPs, domains (including WHOIS domain age and DNS
     authentication posture), and behavioral signatures (MITRE ATT&CK mappings)
     for entities currently visible in your active alert or filtered Log
     Explorer view.

4. Deterministic Rubric Grading & Explicit Per-Alert SLA Timer
   - Grades Verdict (30 pts), Severity (20 pts), NIST Respond Action (25 pts),
     and Handover Note Entity Coverage (25 pts), generating a copy-ready Gold
     Standard Model Ticket after every submission.
   - Triage timers do not auto-start when clicking through the queue; prioritize
     High/Critical alerts first and press "Start Timer" when ready to begin.
     Once started, an alert timer runs until you submit triage, pause the
     session, or exit the simulator.
   - Tracks elapsed triage time against an estimated SOC target SLA (green
     "Within Target SLA" / red "Over Target SLA") purely as informative feedback
     that never reduces your 0-100 score.

5. Opt-In Save Results, Saved Attempts Review, Theme & Session Controls
   - Shift attempts are NOT saved automatically—if you reload or start a new
     shift without saving, that attempt is discarded.
   - Click "Save Attempt" on the Session Scorecard to keep a reviewable copy
     in the "Saved Attempts" tab (stored locally in your browser).
   - Export or import individual session JSON files or full Saved Attempts
     archives to back up progress or share reviews across PCs and sessions.
   - Toggle Light / Dark mode, pause the workspace (freezing active timers
     behind a blurred screen), or exit safely via confirmation dialog from the
     sidebar.

--------------------------------------------------------------------------------
RUNNING LOCALLY ON YOUR PC
--------------------------------------------------------------------------------

OPTION A: Interactive Web App (React + Vite)
Prerequisites: Node.js 18+ and npm

  1. Clone or download this repository and open a terminal in the project root.
  2. Install dependencies:
       npm install
  3. Start the local development server:
       npm run dev
  4. Open http://localhost:3000 in your browser.
  5. Press "Start" on the welcome screen to begin your first 24-hour shift.

  Optional production build:
       npm run build
       npm run preview

OPTION B: Plain-Python Streamlit Edition (soc_trainer_mvp/)
Prerequisites: Python 3.10+ and pip

  1. Open a terminal and navigate into soc_trainer_mvp/:
       cd soc_trainer_mvp
  2. Install Python dependencies (streamlit and pandas):
       pip install -r requirements.txt
  3. Launch the Streamlit dashboard:
       streamlit run app.py
  4. Your browser will open the offline Streamlit trainer automatically.

--------------------------------------------------------------------------------
LICENSE / USAGE
--------------------------------------------------------------------------------
Built for hands-on cybersecurity education and self-paced SOC analyst drills.
All users, IP addresses, domains, and log telemetry in this simulator are
synthetic training data.
