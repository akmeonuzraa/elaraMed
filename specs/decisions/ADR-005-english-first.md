# ADR-005: English-first interface

- **Status:** Proposed (product target; code is French today)
- **Context:** Target users are patients in Morocco; the product direction
  is English first, other languages (French, Arabic/Darija) later. All
  current UI copy, chat prompt, and canned responses are French
  (`html lang="fr"`).
- **Proposal:** New user-facing copy written in English first; French kept
  during transition; medical wording in every language is
  clinician-reviewed per `01-safety.md`.
- **Consequences:** Translation + review workload per language; model
  symptom terms stay canonical English HPO internally either way
  (`features/consultation.md`).
