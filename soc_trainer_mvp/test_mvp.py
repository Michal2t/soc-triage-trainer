import py_compile
import tempfile
import unittest
from pathlib import Path

from data_gen import BASE_DIR, generate_shift_data
from grader import compute_session_scorecard, grade_submission, load_answer_key


class SocTrainerMvpTests(unittest.TestCase):
    def test_python_files_compile_cleanly(self) -> None:
        for filename in ("data_gen.py", "soc_engine.py", "grader.py", "app.py"):
            py_compile.compile(str(BASE_DIR / filename), doraise=True)

    def test_all_difficulty_tiers_generate_and_grade(self) -> None:
        expected_counts = {"tier1": 4, "tier2": 4, "tier3": 3}
        for tier, count in expected_counts.items():
            with tempfile.TemporaryDirectory() as tmp:
                out_dir = Path(tmp)
                summary = generate_shift_data(seed=55, difficulty=tier, output_dir=out_dir)
                self.assertEqual(summary["alert_count"], count)
                answer_key = load_answer_key(out_dir / "answer_key.json")
                self.assertEqual(answer_key["difficulty"], tier)

                if tier == "tier1":
                    res = grade_submission(
                        alert_id="ALT-003",
                        user_verdict="True Positive",
                        user_severity="Critical",
                        user_action="Escalate to Tier 2 & Revoke Sessions / Disable Account",
                        handover_note="elena.vance@northstar.corp impossible travel from 194.26.135.82 with bulk_export of Q4_Wire_Transfers.xlsx",
                        answer_key=answer_key,
                    )
                    self.assertEqual(res["total_score"], 100)
                elif tier == "tier2":
                    res = grade_submission(
                        alert_id="ALT-004",
                        user_verdict="True Positive",
                        user_severity="Critical",
                        user_action="Escalate to Tier 2 & Revoke Sessions / Disable Account",
                        handover_note="david.kim@northstar.corp from 103.149.28.77 executed HR bulk export of HR_Employee_SSN_Compensation_2026.csv",
                        answer_key=answer_key,
                    )
                    self.assertEqual(res["total_score"], 100)
                else:
                    res = grade_submission(
                        alert_id="ALT-003",
                        user_verdict="True Positive",
                        user_severity="Critical",
                        user_action="Escalate to Tier 2 & Revoke Sessions / Disable Account",
                        handover_note="IT_Admin liam.oconnor@northstar.corp from 185.220.101.44 performed role privilege change in AWS Console",
                        answer_key=answer_key,
                        elapsed_seconds=420,
                        target_sla_seconds=360,
                    )
                    self.assertEqual(res["total_score"], 100)
                    self.assertFalse(res["triage_time"]["within_sla"])
                    self.assertEqual(res["triage_time"]["formatted_elapsed"], "7m 00s")
                    self.assertEqual(res["triage_time"]["formatted_target"], "6m 00s")

                scorecard = compute_session_scorecard({res["alert_id"]: res}, count)
                self.assertEqual(scorecard["completed"], 1)


if __name__ == "__main__":
    unittest.main()
