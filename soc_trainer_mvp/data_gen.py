"""
data_gen.py
-----------
Offline synthetic 24-hour SOC telemetry generator supporting three difficulty tiers:
  - tier1: Tier 1 (Foundational)
  - tier2: Tier 2 (Gray-Area & Cross-Log Correlation)
  - tier3: Tier 3 (Stealth & Persistence)

Generates:
  - data/signin_logs.csv
  - data/activity_logs.csv
  - data/answer_key.json (hidden ground truth used by grader.py)

Uses only the Python standard library so it can run anywhere without external APIs.
"""

from __future__ import annotations

import csv
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any


BASE_DIR = Path(__file__).resolve().parent
KB_PATH = BASE_DIR / "knowledge_base.json"
DEFAULT_DATA_DIR = BASE_DIR / "data"

DIFFICULTY_TIERS = {
    "tier1": "Tier 1: Foundational",
    "tier2": "Tier 2: Gray-Area & Cross-Log Correlation",
    "tier3": "Tier 3: Stealth & Persistence",
}


def load_knowledge_base(kb_path: Path = KB_PATH) -> dict[str, Any]:
    """Load the local JSON knowledge base (NIST playbook, users, IP intel)."""
    with kb_path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _iso(dt: datetime) -> str:
    """Format a UTC datetime cleanly as YYYY-MM-DDTHH:MM:SSZ."""
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def generate_shift_data(
    seed: int = 42,
    difficulty: str = "tier1",
    output_dir: Path = DEFAULT_DATA_DIR,
    kb_path: Path = KB_PATH,
) -> dict[str, Any]:
    """
    Build a deterministic 24-hour SOC shift dataset for the given seed and difficulty tier.
    difficulty must be one of: 'tier1', 'tier2', 'tier3'.
    """
    if difficulty not in DIFFICULTY_TIERS:
        raise ValueError(
            f"Unsupported difficulty '{difficulty}'. Expected one of {list(DIFFICULTY_TIERS)}"
        )

    rng = random.Random(seed)
    kb = load_knowledge_base(kb_path)
    users = kb["users"]
    ip_intel_map = {item["ip"]: item for item in kb["ip_intel"]}

    output_dir.mkdir(parents=True, exist_ok=True)

    shift_date = datetime(2026, 11, 26, 0, 0, 0, tzinfo=timezone.utc) + timedelta(
        days=(seed % 7)
    )

    signin_rows: list[dict[str, str]] = []
    activity_rows: list[dict[str, str]] = []
    answer_key: dict[str, Any] = {
        "shift_seed": seed,
        "difficulty": difficulty,
        "difficulty_label": DIFFICULTY_TIERS[difficulty],
        "shift_date": shift_date.strftime("%Y-%m-%d"),
        "alerts": {},
    }

    signin_counter = 1
    activity_counter = 1

    def add_signin(
        ts: datetime,
        user_upn: str,
        source_ip: str,
        device_os: str,
        browser: str,
        app_name: str,
        status: str,
        mfa_result: str,
        failure_reason: str,
        risk_flag: str,
    ) -> str:
        nonlocal signin_counter
        intel = ip_intel_map.get(source_ip, {"country": "US", "city": "Unknown"})
        event_id = f"SI-{signin_counter:04d}"
        signin_counter += 1
        signin_rows.append(
            {
                "event_id": event_id,
                "timestamp": _iso(ts),
                "user_upn": user_upn,
                "source_ip": source_ip,
                "country": intel["country"],
                "city": intel["city"],
                "device_os": device_os,
                "browser": browser,
                "app_name": app_name,
                "status": status,
                "mfa_result": mfa_result,
                "failure_reason": failure_reason,
                "risk_flag": risk_flag,
            }
        )
        return event_id

    def add_activity(
        ts: datetime,
        user_upn: str,
        source_ip: str,
        workload: str,
        operation: str,
        target_resource: str,
        details: str,
        status: str = "Success",
    ) -> str:
        nonlocal activity_counter
        activity_id = f"ACT-{activity_counter:04d}"
        activity_counter += 1
        activity_rows.append(
            {
                "activity_id": activity_id,
                "timestamp": _iso(ts),
                "user_upn": user_upn,
                "source_ip": source_ip,
                "workload": workload,
                "operation": operation,
                "target_resource": target_resource,
                "details": details,
                "status": status,
            }
        )
        return activity_id

    # ------------------------------------------------------------------
    # 1. Generate realistic 24h baseline traffic
    # ------------------------------------------------------------------
    normal_ip_by_user = {
        "elena.vance@northstar.corp": "73.165.42.18",
        "marcus.chen@northstar.corp": "66.214.88.12",
        "priya.nair@northstar.corp": "98.116.54.31",
        "david.kim@northstar.corp": "72.48.110.5",
        "sophia.martinez@northstar.corp": "198.51.100.24",
        "liam.oconnor@northstar.corp": "203.0.113.40",
        "hannah.weber@northstar.corp": "80.147.33.19",
        "noah.brooks@northstar.corp": "172.58.44.91",
        "amara.okafor@northstar.corp": "198.51.100.24",
        "lucas.silva@northstar.corp": "198.51.100.24",
        "claire.dubois@northstar.corp": "198.51.100.24",
    }
    routine_apps = ["Microsoft 365", "SharePoint Online", "Microsoft Teams", "Exchange Online"]
    routine_devices = [
        ("Windows 11 (Managed)", "Edge 130"),
        ("macOS 15 (Managed)", "Chrome 131"),
        ("Windows 11 (Managed)", "Chrome 131"),
    ]
    routine_ops = [
        ("SharePoint", "FileAccessed", "Q4_Roadmap_Draft.docx", "Read document via browser"),
        ("Teams", "MessageSent", "Engineering-General", "Posted channel update"),
        ("Exchange", "MailItemsAccessed", "Inbox", "Routine mail sync"),
        ("SharePoint", "FileModified", "Sprint_Planning_Notes.xlsx", "Updated sheet row"),
    ]

    human_users = [u for u in users if u["role"] != "Service_Account"]
    for _ in range(135):
        user = rng.choice(human_users)
        upn = user["user_upn"]
        if upn == "priya.nair@northstar.corp":
            continue
        ts = shift_date + timedelta(
            hours=rng.randint(7, 21),
            minutes=rng.randint(0, 59),
            seconds=rng.randint(0, 59),
        )
        ip = normal_ip_by_user.get(upn, "198.51.100.24")
        os_name, browser = rng.choice(routine_devices)
        app = rng.choice(routine_apps)
        add_signin(
            ts=ts,
            user_upn=upn,
            source_ip=ip,
            device_os=os_name,
            browser=browser,
            app_name=app,
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="None",
        )
        if rng.random() < 0.55:
            wl, op, target, details = rng.choice(routine_ops)
            add_activity(
                ts=ts + timedelta(minutes=rng.randint(2, 16)),
                user_upn=upn,
                source_ip=ip,
                workload=wl,
                operation=op,
                target_resource=target,
                details=details,
            )

    # ------------------------------------------------------------------
    # 2. Inject Scenarios for the Selected Difficulty Tier
    # ------------------------------------------------------------------
    if difficulty == "tier1":
        # T1-1: Clear single-IP brute force (failed-only)
        t1 = shift_date + timedelta(hours=8, minutes=15 + (seed % 15))
        bf_ip = "45.142.212.19"
        noah_upn = "noah.brooks@northstar.corp"
        for i in range(10):
            add_signin(
                ts=t1 + timedelta(seconds=i * 35),
                user_upn=noah_upn,
                source_ip=bf_ip,
                device_os="Linux",
                browser="Python-Requests/2.31",
                app_name="Microsoft 365",
                status="Failure",
                mfa_result="Not_Required",
                failure_reason="InvalidPassword",
                risk_flag="T1_BruteForceFailedOnly",
            )
        answer_key["alerts"]["ALT-001"] = {
            "alert_id": "ALT-001",
            "scenario": "Single-IP Brute Force (Failed-Only)",
            "verdict": "True Positive",
            "severity": "Medium",
            "recommended_action": "Block Malicious IP & Monitor User",
            "nist_phase": "Detect (DE.CM-01) -> Respond (RS.MI-01)",
            "required_entities": [noah_upn, bf_ip, "InvalidPassword"],
            "summary_points": [
                f"Known malicious host {bf_ip} (Moscow, RU) generated 10 rapid InvalidPassword attempts against {noah_upn}.",
                "All 10 attempts failed at the authentication boundary with zero activity_logs entries.",
                f"Block {bf_ip} and monitor {noah_upn} for follow-on attempts.",
            ],
        }

        # T1-2: Single-IP brute force with eventual success + bulk_export
        t2 = shift_date + timedelta(hours=11, minutes=10 + (seed % 15))
        tor_ip = "185.220.101.44"
        david_upn = "david.kim@northstar.corp"
        for i in range(7):
            add_signin(
                ts=t2 + timedelta(minutes=i),
                user_upn=david_upn,
                source_ip=tor_ip,
                device_os="Linux",
                browser="Tor Browser 13",
                app_name="Legacy Auth Endpoint",
                status="Failure",
                mfa_result="Not_Required",
                failure_reason="InvalidPassword",
                risk_flag="T1_BruteForceEventualSuccess",
            )
        add_signin(
            ts=t2 + timedelta(minutes=8),
            user_upn=david_upn,
            source_ip=tor_ip,
            device_os="Linux",
            browser="Tor Browser 13",
            app_name="Legacy Auth Endpoint",
            status="Success",
            mfa_result="Not_Required",
            failure_reason="None",
            risk_flag="T1_BruteForceEventualSuccess",
        )
        add_activity(
            ts=t2 + timedelta(minutes=12),
            user_upn=david_upn,
            source_ip=tor_ip,
            workload="SharePoint",
            operation="bulk_export",
            target_resource="Employee_Benefits_Export.csv",
            details="Exported 640 employee benefit rows from HR SharePoint site",
        )
        answer_key["alerts"]["ALT-002"] = {
            "alert_id": "ALT-002",
            "scenario": "Brute Force Eventual Success + bulk_export",
            "verdict": "True Positive",
            "severity": "High",
            "recommended_action": "Escalate to Tier 2 & Revoke Sessions / Disable Account",
            "nist_phase": "Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)",
            "required_entities": [david_upn, tor_ip, "bulk_export"],
            "summary_points": [
                f"Tor exit node {tor_ip} ran 7 InvalidPassword attempts against {david_upn} before achieving a Success login via Legacy Auth.",
                "Pivot to activity_logs.csv confirms immediate SharePoint bulk_export of Employee_Benefits_Export.csv.",
                "Escalate to Tier 2, revoke sessions, disable account, and block legacy auth.",
            ],
        }

        # T1-3: Textbook Impossible Travel + Success + Obvious Malicious bulk_export
        t3 = shift_date + timedelta(hours=14, minutes=5 + (seed % 15))
        elena_upn = "elena.vance@northstar.corp"
        proxy_ip = "194.26.135.82"
        add_signin(
            ts=t3,
            user_upn=elena_upn,
            source_ip="73.165.42.18",
            device_os="Windows 11 (Managed)",
            browser="Edge 130",
            app_name="Microsoft 365",
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="None",
        )
        add_signin(
            ts=t3 + timedelta(minutes=18),
            user_upn=elena_upn,
            source_ip=proxy_ip,
            device_os="Linux",
            browser="Firefox 128",
            app_name="SharePoint Online",
            status="Success",
            mfa_result="Bypassed_SessionToken",
            failure_reason="None",
            risk_flag="T1_ImpossibleTravel,AnonymousProxy",
        )
        add_activity(
            ts=t3 + timedelta(minutes=22),
            user_upn=elena_upn,
            source_ip=proxy_ip,
            workload="SharePoint",
            operation="bulk_export",
            target_resource="Q4_Wire_Transfers.xlsx",
            details="Malicious bulk_export of 580 finance archive files (142 MB)",
        )
        answer_key["alerts"]["ALT-003"] = {
            "alert_id": "ALT-003",
            "scenario": "Textbook Impossible Travel + Malicious bulk_export",
            "verdict": "True Positive",
            "severity": "Critical",
            "recommended_action": "Escalate to Tier 2 & Revoke Sessions / Disable Account",
            "nist_phase": "Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)",
            "required_entities": [elena_upn, proxy_ip, "bulk_export", "Q4_Wire_Transfers.xlsx"],
            "summary_points": [
                f"{elena_upn} (VP of Finance, VIP) signed in from Chicago (73.165.42.18) and 18 minutes later from Amsterdam proxy {proxy_ip}.",
                "Post-auth activity confirms obvious malicious bulk_export of Q4_Wire_Transfers.xlsx.",
                "Immediate Tier 2 escalation, token revocation, and account disablement required.",
            ],
        }

        # T1-4: Clean Benign Activity (Corporate HQ VPN)
        t4 = shift_date + timedelta(hours=16, minutes=30 + (seed % 15))
        sophia_upn = "sophia.martinez@northstar.corp"
        corp_ip = "198.51.100.24"
        add_signin(
            ts=t4,
            user_upn=sophia_upn,
            source_ip=corp_ip,
            device_os="Windows 11 (Managed)",
            browser="Edge 130",
            app_name="SharePoint Online",
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="T1_BenignSessionTrigger",
        )
        add_activity(
            ts=t4 + timedelta(minutes=6),
            user_upn=sophia_upn,
            source_ip=corp_ip,
            workload="SharePoint",
            operation="FileAccessed",
            target_resource="Board_Minutes_Review.docx",
            details="Routine single-file read from managed Legal workstation",
        )
        answer_key["alerts"]["ALT-004"] = {
            "alert_id": "ALT-004",
            "scenario": "Clean Benign Corporate Activity",
            "verdict": "False Positive",
            "severity": "Informational",
            "recommended_action": "Tune Detection Rule / Close as False Positive",
            "nist_phase": "Detect (DE.CM-06) -> Respond (RS.AN-03)",
            "required_entities": [sophia_upn, corp_ip, "Board_Minutes_Review.docx"],
            "summary_points": [
                f"{sophia_upn} logged in from Benign Corporate HQ VPN {corp_ip} on a managed device with Passed MFA.",
                "Activity logs show only routine single-file access to Board_Minutes_Review.docx.",
                "Close as False Positive and tune threshold sensitivity.",
            ],
        }

    elif difficulty == "tier2":
        # T2-1: Corporate VPN "Impossible Travel" (FP once IP is checked)
        t1 = shift_date + timedelta(hours=9, minutes=10 + (seed % 15))
        amara_upn = "amara.okafor@northstar.corp"
        hq_ip = "198.51.100.24"
        eu_ip = "203.0.113.40"
        add_signin(
            ts=t1,
            user_upn=amara_upn,
            source_ip=hq_ip,
            device_os="macOS 15 (Managed)",
            browser="Chrome 131",
            app_name="Microsoft 365",
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="None",
        )
        add_signin(
            ts=t1 + timedelta(minutes=14),
            user_upn=amara_upn,
            source_ip=eu_ip,
            device_os="macOS 15 (Managed)",
            browser="Chrome 131",
            app_name="SharePoint Online",
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="T2_CorpVpnImpossibleTravel",
        )
        add_activity(
            ts=t1 + timedelta(minutes=19),
            user_upn=amara_upn,
            source_ip=eu_ip,
            workload="SharePoint",
            operation="FileAccessed",
            target_resource="Cloud_Failover_Runbook.md",
            details="Reviewed infrastructure runbook while connected to London corporate VPN",
        )
        answer_key["alerts"]["ALT-001"] = {
            "alert_id": "ALT-001",
            "scenario": "Corporate VPN Impossible Travel (False Positive)",
            "verdict": "False Positive",
            "severity": "Informational",
            "recommended_action": "Tune Detection Rule / Close as False Positive",
            "nist_phase": "Detect (DE.AE-03) -> Respond (RS.AN-03)",
            "required_entities": [amara_upn, eu_ip, "Corporate"],
            "summary_points": [
                f"{amara_upn} triggered impossible travel between Chicago ({hq_ip}) and London ({eu_ip}) 14 minutes apart.",
                "IP Threat Intel confirms both IPs belong to Northstar Benign Corporate VPN gateways, with Passed MFA on a managed device.",
                "Close as False Positive and exclude corporate VPN egress ranges from impossible-travel alerting.",
            ],
        }

        # T2-2: Authorized Business Traveler (Managed device + MFA + approved_travel -> BTP)
        t2 = shift_date + timedelta(hours=12, minutes=15 + (seed % 15))
        priya_upn = "priya.nair@northstar.corp"
        tokyo_ip = "210.148.92.14"
        add_signin(
            ts=t2,
            user_upn=priya_upn,
            source_ip=tokyo_ip,
            device_os="macOS 15 (Managed)",
            browser="Chrome 131",
            app_name="SharePoint Online",
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="T2_UnfamiliarCountryTravel",
        )
        add_activity(
            ts=t2 + timedelta(minutes=8),
            user_upn=priya_upn,
            source_ip=tokyo_ip,
            workload="SharePoint",
            operation="FileAccessed",
            target_resource="APAC_Partner_Deck.pptx",
            details="Opened sales presentation from managed laptop",
        )
        add_activity(
            ts=t2 + timedelta(minutes=19),
            user_upn=priya_upn,
            source_ip=tokyo_ip,
            workload="Teams",
            operation="MeetingJoined",
            target_resource="APAC Q4 Partner Sync",
            details="Joined scheduled calendar meeting",
        )
        answer_key["alerts"]["ALT-002"] = {
            "alert_id": "ALT-002",
            "scenario": "Authorized Business Traveler (Benign Positive)",
            "verdict": "Benign Positive",
            "severity": "Low",
            "recommended_action": "Confirm with User / Close as Benign Positive",
            "nist_phase": "Detect (DE.AE-03) -> Respond (RS.MA-02 / RS.AN-03)",
            "required_entities": [priya_upn, tokyo_ip, "Tokyo"],
            "summary_points": [
                f"{priya_upn} logged in from Tokyo, JP ({tokyo_ip}, Clean ISP) on a managed device with Passed MFA.",
                "User Directory lists approved_travel: Tokyo, JP (Nov 25 - Nov 30) and activity_logs show routine APAC_Partner_Deck.pptx access.",
                "Confirm briefly if needed and close as Benign Positive.",
            ],
        }

        # T2-3: Off-hours Service_Account routine activity (BTP)
        t3 = shift_date + timedelta(hours=2, minutes=15 + (seed % 20))
        svc_upn = "svc-backup@northstar.corp"
        svc_ip = "10.40.12.99"
        add_signin(
            ts=t3,
            user_upn=svc_upn,
            source_ip=svc_ip,
            device_os="Linux (Managed Server)",
            browser="BackupAgent/4.2",
            app_name="SharePoint Backup API",
            status="Success",
            mfa_result="Not_Required",
            failure_reason="None",
            risk_flag="T2_OffHoursServiceAccount",
        )
        add_activity(
            ts=t3 + timedelta(minutes=4),
            user_upn=svc_upn,
            source_ip=svc_ip,
            workload="SharePoint",
            operation="BackupSnapshotSync",
            target_resource="Nightly_DB_Archive",
            details="Scheduled 02:00 UTC Service_Account incremental backup completed",
        )
        answer_key["alerts"]["ALT-003"] = {
            "alert_id": "ALT-003",
            "scenario": "Off-Hours Service_Account Routine Activity (Benign Positive)",
            "verdict": "Benign Positive",
            "severity": "Low",
            "recommended_action": "Confirm with User / Close as Benign Positive",
            "nist_phase": "Detect (DE.AE-03) -> Respond (RS.MA-02)",
            "required_entities": [svc_upn, svc_ip, "BackupSnapshotSync"],
            "summary_points": [
                f"Service_Account {svc_upn} authenticated at 02:15 UTC from authorized internal host {svc_ip}.",
                "Activity logs confirm routine scheduled BackupSnapshotSync on Nightly_DB_Archive matching its maintenance window.",
                "Close as Benign Positive.",
            ],
        }

        # T2-4: Subtle login followed by HR bulk_export visible only when pivoting to activity_logs.csv
        t4 = shift_date + timedelta(hours=15, minutes=20 + (seed % 15))
        hr_upn = "david.kim@northstar.corp"
        vps_ip = "103.149.28.77"
        add_signin(
            ts=t4,
            user_upn=hr_upn,
            source_ip=vps_ip,
            device_os="Windows 11",
            browser="Chrome 131",
            app_name="Microsoft 365",
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="T2_SubtleSessionAnomaly",
        )
        add_activity(
            ts=t4 + timedelta(minutes=9),
            user_upn=hr_upn,
            source_ip=vps_ip,
            workload="SharePoint",
            operation="bulk_export",
            target_resource="HR_Employee_SSN_Compensation_2026.csv",
            details="Exported 1,420 sensitive HR employee compensation and SSN records",
        )
        answer_key["alerts"]["ALT-004"] = {
            "alert_id": "ALT-004",
            "scenario": "Subtle Login + HR bulk_export (Cross-Log Pivot)",
            "verdict": "True Positive",
            "severity": "Critical",
            "recommended_action": "Escalate to Tier 2 & Revoke Sessions / Disable Account",
            "nist_phase": "Detect (DE.AE-04 / DE.AE-06) -> Respond (RS.MA-03 / RS.MI-01)",
            "required_entities": [
                hr_upn,
                vps_ip,
                "bulk_export",
                "HR_Employee_SSN_Compensation_2026.csv",
            ],
            "summary_points": [
                f"{hr_upn} (HR Operations Lead) had a single subtle Success sign-in from unmanaged Singapore VPS {vps_ip}.",
                "Pivoting to activity_logs.csv reveals an unauthorized HR bulk_export of HR_Employee_SSN_Compensation_2026.csv (1,420 records).",
                "Immediately escalate to Tier 2, revoke sessions, and disable account.",
            ],
        }

    else:  # tier3
        # T3-1: Low-and-slow Password Spray (1-2 failed attempts per user across 9 accounts from one VPS IP)
        t1 = shift_date + timedelta(hours=7, minutes=20 + (seed % 15))
        spray_ip = "185.156.73.54"
        spray_targets = [
            "elena.vance@northstar.corp",
            "marcus.chen@northstar.corp",
            "david.kim@northstar.corp",
            "sophia.martinez@northstar.corp",
            "liam.oconnor@northstar.corp",
            "hannah.weber@northstar.corp",
            "noah.brooks@northstar.corp",
            "amara.okafor@northstar.corp",
            "lucas.silva@northstar.corp",
        ]
        for idx, target_upn in enumerate(spray_targets):
            attempts = 2 if idx % 3 == 0 else 1
            for attempt in range(attempts):
                add_signin(
                    ts=t1 + timedelta(minutes=idx * 16 + attempt * 4),
                    user_upn=target_upn,
                    source_ip=spray_ip,
                    device_os="Windows 11",
                    browser="Edge 130",
                    app_name="Microsoft 365",
                    status="Failure",
                    mfa_result="Not_Required",
                    failure_reason="InvalidPassword",
                    risk_flag="T3_LowAndSlowSpray",
                )
        answer_key["alerts"]["ALT-001"] = {
            "alert_id": "ALT-001",
            "scenario": "Low-and-Slow Password Spray (9 Accounts)",
            "verdict": "True Positive",
            "severity": "Medium",
            "recommended_action": "Block Malicious IP & Monitor User",
            "nist_phase": "Detect (DE.CM-01 / DE.AE-06) -> Respond (RS.MI-01)",
            "required_entities": [spray_ip, "InvalidPassword", "Spray"],
            "summary_points": [
                f"Unmanaged Cloud VPS {spray_ip} spaced 1-2 InvalidPassword attempts per user across 9 Northstar accounts over ~2.5 hours to evade per-user lockout.",
                "All attempts failed at authentication with zero activity_logs entries from this IP.",
                f"Block {spray_ip} and monitor targeted users.",
            ],
        }

        # T3-2: MFA Fatigue (mfa_denied burst followed by success + sneaky inbox_rule_created & oauth_app_consent)
        t2 = shift_date + timedelta(hours=13, minutes=10 + (seed % 15))
        marcus_upn = "marcus.chen@northstar.corp"
        nl_ip = "194.26.135.82"
        for i in range(6):
            add_signin(
                ts=t2 + timedelta(minutes=i),
                user_upn=marcus_upn,
                source_ip=nl_ip,
                device_os="Windows 10",
                browser="Chrome 129",
                app_name="Microsoft 365",
                status="Failure",
                mfa_result="mfa_denied",
                failure_reason="mfa_denied",
                risk_flag="T3_MFAFatigue",
            )
        add_signin(
            ts=t2 + timedelta(minutes=7),
            user_upn=marcus_upn,
            source_ip=nl_ip,
            device_os="Windows 10",
            browser="Chrome 129",
            app_name="Microsoft 365",
            status="Success",
            mfa_result="Passed",
            failure_reason="None",
            risk_flag="T3_MFAFatigue",
        )
        add_activity(
            ts=t2 + timedelta(minutes=11),
            user_upn=marcus_upn,
            source_ip=nl_ip,
            workload="Exchange",
            operation="inbox_rule_created",
            target_resource="AutoArchiveExternal",
            details="Silently forwards security alert notifications to external-drop@relay.example",
        )
        add_activity(
            ts=t2 + timedelta(minutes=13),
            user_upn=marcus_upn,
            source_ip=nl_ip,
            workload="EntraID",
            operation="oauth_app_consent",
            target_resource="MailSync Pro (Unverified App)",
            details="Granted Mail.Read, Files.Read.All, offline_access",
        )
        answer_key["alerts"]["ALT-002"] = {
            "alert_id": "ALT-002",
            "scenario": "MFA Fatigue + Persistence (inbox_rule_created & oauth_app_consent)",
            "verdict": "True Positive",
            "severity": "High",
            "recommended_action": "Escalate to Tier 2 & Revoke Sessions / Disable Account",
            "nist_phase": "Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)",
            "required_entities": [
                marcus_upn,
                nl_ip,
                "inbox_rule_created",
                "oauth_app_consent",
            ],
            "summary_points": [
                f"{marcus_upn} received a burst of 6 mfa_denied events from Amsterdam proxy {nl_ip} before a Success login.",
                "Pivoting to activity_logs.csv reveals stealth persistence: Exchange inbox_rule_created and EntraID oauth_app_consent (MailSync Pro).",
                "Escalate to Tier 2 immediately to revoke sessions, remove the inbox rule and OAuth grant, and reset credentials.",
            ],
        }

        # T3-3: Compromised IT_Admin performing role_privilege_change in AWS_Console
        t3 = shift_date + timedelta(hours=17, minutes=5 + (seed % 15))
        admin_upn = "liam.oconnor@northstar.corp"
        tor_ip = "185.220.101.44"
        add_signin(
            ts=t3,
            user_upn=admin_upn,
            source_ip=tor_ip,
            device_os="Linux",
            browser="Tor Browser 13",
            app_name="AWS_Console",
            status="Success",
            mfa_result="Bypassed_SessionToken",
            failure_reason="None",
            risk_flag="T3_PrivilegedCloudHijack",
        )
        add_activity(
            ts=t3 + timedelta(minutes=6),
            user_upn=admin_upn,
            source_ip=tor_ip,
            workload="AWS_Console",
            operation="role_privilege_change",
            target_resource="IAM Role: svc-deploy-temp",
            details="Attached AdministratorAccess policy to svc-deploy-temp in production AWS account",
        )
        answer_key["alerts"]["ALT-003"] = {
            "alert_id": "ALT-003",
            "scenario": "Compromised IT_Admin + AWS_Console role_privilege_change",
            "verdict": "True Positive",
            "severity": "Critical",
            "recommended_action": "Escalate to Tier 2 & Revoke Sessions / Disable Account",
            "nist_phase": "Detect (DE.AE-04) -> Respond (RS.MA-03 / RS.MI-01)",
            "required_entities": [
                admin_upn,
                tor_ip,
                "AWS_Console",
                "role_privilege_change",
            ],
            "summary_points": [
                f"IT_Admin {admin_upn} authenticated to AWS_Console from Tor exit node {tor_ip} using Bypassed_SessionToken.",
                "Post-auth AWS_Console logs show role_privilege_change attaching AdministratorAccess to svc-deploy-temp.",
                "Immediate Tier 2 escalation, AWS/Entra session revocation, IT_Admin account disablement, and IAM rollback required.",
            ],
        }

    signin_rows.sort(key=lambda r: r["timestamp"])
    activity_rows.sort(key=lambda r: r["timestamp"])

    signin_fields = [
        "event_id",
        "timestamp",
        "user_upn",
        "source_ip",
        "country",
        "city",
        "device_os",
        "browser",
        "app_name",
        "status",
        "mfa_result",
        "failure_reason",
        "risk_flag",
    ]
    activity_fields = [
        "activity_id",
        "timestamp",
        "user_upn",
        "source_ip",
        "workload",
        "operation",
        "target_resource",
        "details",
        "status",
    ]

    signin_csv = output_dir / "signin_logs.csv"
    activity_csv = output_dir / "activity_logs.csv"
    answer_json = output_dir / "answer_key.json"

    with signin_csv.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=signin_fields)
        writer.writeheader()
        writer.writerows(signin_rows)

    with activity_csv.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=activity_fields)
        writer.writeheader()
        writer.writerows(activity_rows)

    with answer_json.open("w", encoding="utf-8") as handle:
        json.dump(answer_key, handle, indent=2)

    return {
        "seed": seed,
        "difficulty": difficulty,
        "shift_date": answer_key["shift_date"],
        "signin_count": len(signin_rows),
        "activity_count": len(activity_rows),
        "alert_count": len(answer_key["alerts"]),
        "signin_csv": str(signin_csv),
        "activity_csv": str(activity_csv),
        "answer_key_json": str(answer_json),
    }


if __name__ == "__main__":
    summary = generate_shift_data(seed=42, difficulty="tier1")
    print(json.dumps(summary, indent=2))
