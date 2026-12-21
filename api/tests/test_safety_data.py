"""Phase 1 safety data tests (T-009).

Guards the contract between specs/ (source of truth for IDs/urgencies) and
frontend/lib/screening.ts:
- every RF-* in specs/data/red-flags.json has >= 1 test case in
  specs/data/test-cases.json (01-safety.md SAF-SCREEN-004);
- every red flag is still validated=false (no clinician sign-off yet);
- every RF-* in the JSON appears in screening.ts with the same urgency,
  and screening.ts contains no extra RF IDs;
- failure-fallback test cases (TC-FB-*) exist (01-safety.md §1).
"""

import json
import re
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
RED_FLAGS = json.loads((REPO / "specs/data/red-flags.json").read_text(encoding="utf-8"))["red_flags"]
TEST_CASES = json.loads((REPO / "specs/data/test-cases.json").read_text(encoding="utf-8"))["test_cases"]
SCREENING_TS = (REPO / "frontend/lib/screening.ts").read_text(encoding="utf-8")

RF_RE = re.compile(r"\{\s*rfId:\s*\"(RF-[A-Z]+-\d{3})\",\s*population:\s*\"[a-z-]+\",\s*urgency:\s*\"(U-[A-Z]+)\"")


def test_every_red_flag_has_a_test_case():
    covered = {tc["related_red_flag"] for tc in TEST_CASES if tc["related_red_flag"]}
    missing = [rf["id"] for rf in RED_FLAGS if rf["id"] not in covered]
    assert missing == [], f"Red flags without test cases: {missing}"


def test_test_case_urgency_matches_red_flag():
    by_id = {rf["id"]: rf for rf in RED_FLAGS}
    for tc in TEST_CASES:
        rf_id = tc["related_red_flag"]
        if rf_id:
            assert tc["expected_urgency"] == by_id[rf_id]["urgency"], (tc["id"], rf_id)


def test_all_red_flags_unvalidated():
    unvalidated = [rf["id"] for rf in RED_FLAGS if rf["validated"] is not False]
    assert unvalidated == [], f"validated=true without clinician review: {unvalidated}"


def test_screening_ts_matches_red_flags_json():
    ts_map = dict(RF_RE.findall(SCREENING_TS))
    json_map = {rf["id"]: rf["urgency"] for rf in RED_FLAGS}
    assert ts_map == json_map


def test_failure_fallback_cases_exist():
    fb = [tc for tc in TEST_CASES if tc["id"].startswith("TC-FB-")]
    assert len(fb) >= 1
    for tc in fb:
        assert tc["expected_urgency"] == "U-EMERGENCY"
        assert "141" in tc["expected_behaviour"]


@pytest.mark.parametrize("rf", RED_FLAGS, ids=[rf["id"] for rf in RED_FLAGS])
def test_red_flag_shape(rf):
    assert rf["trigger_conditions"]
    assert rf["message_draft"]
    assert rf["clinical_source"]
    assert rf["urgency"] in {"U-EMERGENCY", "U-URGENT", "U-SOON", "U-ROUTINE"}
