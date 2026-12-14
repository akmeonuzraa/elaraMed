# ADR-004: Safety-first scope — never diagnose

- **Status:** Accepted
- **Context:** Health information can harm if wrong. Current code has
  hazards: random fallback medical output and a random MRI placeholder
  (`01-safety.md` `SAF-HAZ-001/002`).
- **Decision:** ElaraMed provides orientation only: possible causes with
  uncertainty, urgency, suggested specialty. No diagnosis, no treatment or
  dosage advice. No fabricated output ever; failures show the emergency
  fallback (SAMU 141, Protection civile 15, see a doctor). Release gates
  in `01-safety.md` §8 must pass before real patients.
- **Consequences:** Some features stay hidden until clinically reviewed;
  wording and model claims are constrained by `SAF-AI-*` rules.
