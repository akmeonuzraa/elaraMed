# Feature: AI follow-up chat

**Status: Partial** · Spec refs: `01-safety.md` §4–§5, `02-privacy-legal.md` §4, `03-architecture.md` §4.2
**Decision:** ADR-006 (provider) · ADR-004 (scope)

## Goal

Let the patient ask follow-up questions in their own words after a
consultation — what a cause means, what to do next, which doctor — without
ever receiving a diagnosis or treatment advice.

## User stories

- As a patient, I ask "what does this specialty do?" before booking.
- As a patient, I describe a new symptom in chat and get re-screened.
- As a worried patient, I get calm, plain-language answers that point me
  to a professional.

## Flow

1. User opens chat (optionally pre-loaded with consultation context).
2. User sends a message → Edge Function `elaramed-chat`.
3. Red-flag re-screen of the text (`SAF-SCREEN-002`) runs before the LLM
   answer is accepted for display.
4. LLM answers under system prompt = rules `SAF-AI-001…012`; canned
   fallback only if the LLM is unavailable **and** the canned text is a
   safe, non-medical redirect (today's fallbacks need clinical review).
5. Every answer ends appropriately: professional/next-step advice where
   relevant; emergency message if triggered.

## Inputs and outputs

- **Inputs:** message history `[{role, content}]`, optional consultation
  context (specialty, symptoms — today the code reads `prediction.symptoms`,
  which responses never contain; fix to pass consultation fields).
- **Outputs:** `{response: string}` in the UI language (French today;
  English target per ADR-005).

## API and data used

- Existing: `POST /functions/v1/elaramed-chat` → Claude API
  (`claude-sonnet-4-20250514`), header set includes an unnecessary
  `anthropic-dangerous-direct-browser-access` — remove (`SEC-001` hygiene).
- Data: `chat_messages` / `consultation_messages` (Planned link to
  consultation); retention per `02-privacy-legal.md` §8.

## Error and safety cases

- LLM/API failure → §1 fallback (SAMU 141, Protection civile 15, see a
  doctor) or a safe canned redirect — never a guessed medical answer
  (`SAF-AI-009`).
- Self-harm content → `RF-MH-*` handling (`01-safety.md` §5.3), calm
  emergency message; clinician-approved resources.
- User asks for diagnosis/dosage → rules `SAF-AI-001/002` refusal + redirect.
- Prompt injection in user text → treated as user text only; system rules
  (`SAF-AI-*`) cannot be overridden by messages.
- Child/pregnancy context → population rules apply to answers too.

## Acceptance criteria

- [ ] Sampled outputs reviewed by clinician: 0 diagnosis/dosage statements.
- [ ] Red-flag phrases in chat produce mapped urgency (test cases green).
- [ ] LLM outage shows fallback; no fabricated content.
- [ ] Only minimum context leaves the country-side boundary
      (`02-privacy-legal.md` §4) — prompt contents audited.
- [ ] "Report a problem with this answer" path exists (Planned, §7 of 01).

## Limitations

- No grounding in a medical knowledge base today (answers rely on the LLM
  + prompt rules); retrieval grounding is a future option, not promised.
- French only today.
