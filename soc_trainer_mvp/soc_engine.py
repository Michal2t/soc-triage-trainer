"""
soc_engine.py
-------------
Deterministic Tier 1 SOC detection, alert grouping, and cross-log pivot engine.
Reads signin_logs.csv, activity_logs.csv, and knowledge_base.json using pandas.
Supports Tier 1, Tier 2, and Tier 3 shift scenarios cleanly.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd


BASE_DIR = Path(__file__).resolve().parent
KB_PATH = BASE_DIR / "knowledge_base.json"
DEFAULT_DATA_DIR = BASE_DIR / "data"


@dataclass
class AlertRecord:
    alert_id: str
    rule_id: str
    rule_name: str
    detected_at: str
    primary_user: str
    primary_ip: str
    preliminary_severity: str
    target_sla_seconds: int
    event_count: int
    trigger_summary: str
    related_signin_ids: list[str]
    related_activity_ids: list[str]


class SOCEngine:
    """Loads shift CSVs, runs deterministic detection rules, and provides pivot lookups."""

    def __init__(
        self,
        data_dir: Path = DEFAULT_DATA_DIR,
        kb_path: Path = KB_PATH,
    ) -> None:
        self.data_dir = Path(data_dir)
        self.kb_path = Path(kb_path)

        with self.kb_path.open("r", encoding="utf-8") as handle:
            self.kb: dict[str, Any] = json.load(handle)

        self.users_by_upn = {u["user_upn"]: u for u in self.kb["users"]}
        self.ip_intel_by_ip = {ip["ip"]: ip for ip in self.kb["ip_intel"]}

        self.signin_df = pd.read_csv(self.data_dir / "signin_logs.csv")
        self.activity_df = pd.read_csv(self.data_dir / "activity_logs.csv")

        self.signin_df["ts_dt"] = pd.to_datetime(self.signin_df["timestamp"], utc=True)
        self.activity_df["ts_dt"] = pd.to_datetime(self.activity_df["timestamp"], utc=True)

        self.alerts: list[AlertRecord] = self._detect_and_group_alerts()

    def _add_if_present(
        self,
        alerts: list[AlertRecord],
        flag: str,
        rule_id: str,
        rule_name: str,
        severity: str,
        summary_fn: Any,
        include_user_window: bool = False,
        multi_user: bool = False,
    ) -> None:
        rows = self.signin_df[self.signin_df["risk_flag"].str.contains(flag, na=False)]
        if rows.empty:
            return

        alert_id = f"ALT-{len(alerts) + 1:03d}"
        first = rows.iloc[0]
        last = rows.iloc[-1]
        upn = str(first["user_upn"])
        ip = str(first["source_ip"])

        if include_user_window:
            w_start = first["ts_dt"] - pd.Timedelta(minutes=45)
            w_end = first["ts_dt"] + pd.Timedelta(minutes=60)
            rel_si = self.signin_df[
                (self.signin_df["user_upn"] == upn)
                & (self.signin_df["ts_dt"] >= w_start)
                & (self.signin_df["ts_dt"] <= w_end)
            ]
        else:
            rel_si = rows

        if multi_user:
            rel_act = self.activity_df[self.activity_df["source_ip"] == ip]
            primary_user = f"Multiple ({rows['user_upn'].nunique()} accounts)"
        else:
            rel_act = self.activity_df[
                (self.activity_df["user_upn"] == upn)
                & (self.activity_df["source_ip"] == ip)
            ]
            primary_user = upn

        if rule_id.startswith("RULE-3"):
            target_sla = 360  # 6m target for Tier 3 stealth & persistence
        elif rule_id.startswith("RULE-2"):
            target_sla = 300  # 5m target for Tier 2 gray-area & cross-log pivot
        else:
            target_sla = 180 if severity in ("High", "Critical") else 240

        alerts.append(
            AlertRecord(
                alert_id=alert_id,
                rule_id=rule_id,
                rule_name=rule_name,
                detected_at=str(last["timestamp"]),
                primary_user=primary_user,
                primary_ip=ip,
                preliminary_severity=severity,
                target_sla_seconds=target_sla,
                event_count=len(rel_si) + len(rel_act),
                trigger_summary=summary_fn(rows, rel_act),
                related_signin_ids=rel_si["event_id"].tolist(),
                related_activity_ids=rel_act["activity_id"].tolist(),
            )
        )

    def _detect_and_group_alerts(self) -> list[AlertRecord]:
        alerts: list[AlertRecord] = []

        # Tier 1 rules
        self._add_if_present(
            alerts,
            "T1_BruteForceFailedOnly",
            "RULE-101",
            "Single-IP Brute Force (Failed Attempts)",
            "Medium",
            lambda r, _: f"{len(r)} failed password attempts against {r.iloc[0]['user_upn']} from {r.iloc[0]['source_ip']}.",
        )
        self._add_if_present(
            alerts,
            "T1_BruteForceEventualSuccess",
            "RULE-102",
            "Single-IP Brute Force Followed by Success",
            "High",
            lambda r, a: f"{r.iloc[0]['source_ip']} hit {r.iloc[0]['user_upn']} with failed logins ending in Success ({len(a)} post-auth events).",
        )
        self._add_if_present(
            alerts,
            "T1_ImpossibleTravel",
            "RULE-103",
            "Impossible Travel & Anomalous Proxy",
            "High",
            lambda r, _: f"{r.iloc[0]['user_upn']} authenticated from {r.iloc[0]['city']}, {r.iloc[0]['country']} ({r.iloc[0]['source_ip']}) minutes after a domestic login.",
            include_user_window=True,
        )
        self._add_if_present(
            alerts,
            "T1_BenignSessionTrigger",
            "RULE-104",
            "High-Sensitivity Session Anomaly",
            "Low",
            lambda r, _: f"Baseline session anomaly flagged for {r.iloc[0]['user_upn']} from {r.iloc[0]['source_ip']}.",
        )

        # Tier 2 rules
        self._add_if_present(
            alerts,
            "T2_CorpVpnImpossibleTravel",
            "RULE-201",
            "Cross-Country Rapid Session (Impossible Travel)",
            "Medium",
            lambda r, _: f"{r.iloc[0]['user_upn']} authenticated from {r.iloc[0]['city']}, {r.iloc[0]['country']} ({r.iloc[0]['source_ip']}) shortly after a US login.",
            include_user_window=True,
        )
        self._add_if_present(
            alerts,
            "T2_UnfamiliarCountryTravel",
            "RULE-202",
            "Sign-In from Unfamiliar Country",
            "Medium",
            lambda r, _: f"{r.iloc[0]['user_upn']} signed in from {r.iloc[0]['city']}, {r.iloc[0]['country']} ({r.iloc[0]['source_ip']}).",
        )
        self._add_if_present(
            alerts,
            "T2_OffHoursServiceAccount",
            "RULE-203",
            "Off-Hours Service_Account Activity",
            "Low",
            lambda r, _: f"Service_Account {r.iloc[0]['user_upn']} authenticated at {r.iloc[0]['timestamp']} from {r.iloc[0]['source_ip']}.",
        )
        self._add_if_present(
            alerts,
            "T2_SubtleSessionAnomaly",
            "RULE-204",
            "Subtle External Session Anomaly",
            "Medium",
            lambda r, _: f"Subtle external session observed for {r.iloc[0]['user_upn']} from {r.iloc[0]['source_ip']}. Pivot to activity_logs.csv to verify post-auth actions.",
        )

        # Tier 3 rules
        self._add_if_present(
            alerts,
            "T3_LowAndSlowSpray",
            "RULE-301",
            "Low-and-Slow Distributed Password Spray",
            "Medium",
            lambda r, _: f"{r.iloc[0]['source_ip']} spread {len(r)} failed logins across {r['user_upn'].nunique()} accounts over ~2.5 hours.",
            multi_user=True,
        )
        self._add_if_present(
            alerts,
            "T3_MFAFatigue",
            "RULE-302",
            "MFA Fatigue Burst Followed by Auth",
            "High",
            lambda r, _: f"{len(r)} rapid MFA events (mfa_denied burst -> Success) for {r.iloc[0]['user_upn']} from {r.iloc[0]['source_ip']}.",
        )
        self._add_if_present(
            alerts,
            "T3_PrivilegedCloudHijack",
            "RULE-303",
            "Privileged IT_Admin AWS_Console Session Anomaly",
            "High",
            lambda r, _: f"IT_Admin {r.iloc[0]['user_upn']} accessed {r.iloc[0]['app_name']} from {r.iloc[0]['source_ip']} with Bypassed_SessionToken.",
        )

        return alerts

    def get_alert(self, alert_id: str) -> AlertRecord | None:
        for alert in self.alerts:
            if alert.alert_id == alert_id:
                return alert
        return None

    def lookup_user(self, user_upn: str) -> dict[str, Any]:
        profile = self.users_by_upn.get(user_upn)
        signins = self.signin_df[self.signin_df["user_upn"] == user_upn].drop(
            columns=["ts_dt"]
        )
        activities = self.activity_df[self.activity_df["user_upn"] == user_upn].drop(
            columns=["ts_dt"]
        )
        return {
            "profile": profile,
            "signin_logs": signins,
            "activity_logs": activities,
        }

    def lookup_ip(self, source_ip: str) -> dict[str, Any]:
        intel = self.ip_intel_by_ip.get(source_ip)
        signins = self.signin_df[self.signin_df["source_ip"] == source_ip].drop(
            columns=["ts_dt"]
        )
        activities = self.activity_df[self.activity_df["source_ip"] == source_ip].drop(
            columns=["ts_dt"]
        )
        return {
            "intel": intel,
            "signin_logs": signins,
            "activity_logs": activities,
        }

    def get_alert_evidence(self, alert_id: str) -> dict[str, pd.DataFrame]:
        alert = self.get_alert(alert_id)
        if not alert:
            return {"signin_logs": pd.DataFrame(), "activity_logs": pd.DataFrame()}
        si = self.signin_df[
            self.signin_df["event_id"].isin(alert.related_signin_ids)
        ].drop(columns=["ts_dt"])
        act = self.activity_df[
            self.activity_df["activity_id"].isin(alert.related_activity_ids)
        ].drop(columns=["ts_dt"])
        return {"signin_logs": si, "activity_logs": act}

    def filter_logs(
        self,
        log_type: str = "signin",
        query: str = "",
        status_filter: str = "All",
    ) -> pd.DataFrame:
        df = (
            self.signin_df.drop(columns=["ts_dt"])
            if log_type == "signin"
            else self.activity_df.drop(columns=["ts_dt"])
        )
        if status_filter != "All" and "status" in df.columns:
            df = df[df["status"] == status_filter]
        if query.strip():
            q = query.strip().lower()
            mask = df.apply(
                lambda row: any(q in str(val).lower() for val in row.values),
                axis=1,
            )
            df = df[mask]
        return df
