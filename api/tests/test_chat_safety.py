"""Phase 2 chat-safety static guards (T-012).

The chat Edge Function is Deno/TypeScript and cannot be imported from
pytest; these tests guard its source contract instead:
- no dangerous-direct-browser-access header (removed in Phase 0);
- server-side red-flag scan runs before the LLM call (SAF-SCREEN-002);
- Moroccan emergency numbers present; French "15 (SAMU)" gone;
- no treatment-advice canned fallbacks (old 'repos et froid/chaud' text);
- confidence percentages are never formatted into the LLM context;
- screening keyword lists stay in sync frontend <-> Edge Function.
"""

import re
import unicodedata
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
CHAT_TS = (REPO / "supabase/functions/elaramed-chat/index.ts").read_text(encoding="utf-8")
SCREENING_TS = (REPO / "frontend/lib/screening.ts").read_text(encoding="utf-8")


def test_no_dangerous_browser_header():
    assert "anthropic-dangerous-direct-browser-access" not in CHAT_TS


def test_server_side_scan_before_llm():
    scan_pos = CHAT_TS.index("scanTextForRedFlags(lastUser.content)")
    llm_pos = CHAT_TS.index("callClaudeAPI(contextMessages)")
    assert 0 < scan_pos < llm_pos


def test_moroccan_emergency_numbers_present():
    assert "SAMU 141" in CHAT_TS
    assert "Protection civile 15" in CHAT_TS
    assert "15 (SAMU)" not in CHAT_TS


def test_no_treatment_advice_in_fallbacks():
    assert "froid/chaud" not in CHAT_TS
    assert "repos et" not in CHAT_TS


def test_no_confidence_percentage_in_context():
    assert "(prediction.confidence * 100)" not in CHAT_TS
    assert ".toFixed(1)" not in CHAT_TS


def _keywords(src: str) -> dict[str, list[str]]:
    """Extract TEXT_TRIGGERS rfId -> normalized keyword set from TS source."""
    block = src[src.index("TEXT_TRIGGERS"):]
    block = block[: block.index("];")]
    out: dict[str, list[str]] = {}
    for rf_id, kw_block in re.findall(r'rfId:\s*"(RF-[^"]+)".*?keywords:\s*\[([^\]]*)\]', block, re.S):
        words = re.findall(r'"([^"]+)"', kw_block)
        out[rf_id] = sorted(
            unicodedata.normalize("NFKD", w.lower()).encode("ascii", "ignore").decode()
            for w in words
        )
    return out


def test_keyword_lists_in_sync_frontend_edge():
    assert _keywords(CHAT_TS) == _keywords(SCREENING_TS)


def test_prompt_rules_mention_numbers_and_no_dosage():
    assert "SAMU 141" in CHAT_TS.split("SYSTEM_PROMPT")[1].split("`")[1]
    assert "dosages" in CHAT_TS.split("SYSTEM_PROMPT")[1].split("`")[1]
