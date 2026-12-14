# ADR-007: User accounts vs. ephemeral sessions

- **Status:** Open — blocked on legal input (`02-privacy-legal.md` §7)
- **Context:** Today there are no accounts and no data is stored, yet the
  schema (migration 002) assumes per-user data. Rights handling, consent
  proof, and safety logging (`SAF-AI-012`) all depend on this choice.
- **Options:** A ephemeral-only · B anonymous + optional account ·
  C account always. Detailed in `features/auth.md`.
- **Decision needed before:** Phase 2 of `05-roadmap.md`. The choice also
  settles whether migration 002's RLS model becomes the target.
