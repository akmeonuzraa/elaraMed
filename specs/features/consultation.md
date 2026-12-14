# Feature: Symptom consultation

**Status: Partial — wired path currently broken** · Spec refs: `01-safety.md` (all), `03-architecture.md` §4.1, `04-data-model.md` §3
**Data:** `specs/data/red-flags.json`, `specs/data/test-cases.json` · **Decisions:** ADR-004, ADR-009

## Goal

From a clicked body zone, selected/described symptoms, and short safety
answers, produce **possible causes (never a diagnosis)**, a plain-language
urgency, and a suggested specialty — then hand over to chat and doctor
finder.

## User stories

- As a patient, I tap where it hurts and tick my symptoms to see what could
  be causing them.
- As a patient with unusual symptoms, I type them in my own words.
- As a patient, I learn whether this is an emergency, today, or bookable.
- As a parent, I answer for my child and get child-appropriate urgency.

## Flow

1. Pick zone on the 3D body (`features/body-3d.md`).
2. **Safety screening first** (`SAF-SCREEN-001`): red-flag questions
   (`RF-*`). Any trigger → urgency message (`U-EMERGENCY`/`U-URGENT`),
   emergency numbers, stop or continue only as `01-safety.md` allows.
3. Select symptoms (canonical HPO terms; display labels localised) and/or
   describe symptoms in free text.
4. Answer context questions: age (months if child), pain intensity,
   severity/duration — fields the API already accepts but the UI does not
   yet collect.
5. Submit → Edge Function → FastAPI (`POST /predict-symptoms`) → ranked
   specialties.
6. Show possible causes in plain language with uncertainty (`SAF-AI-001`,
   `SAF-AI-003`), urgency level, suggested specialty.
7. User picks a cause or describes their own → follow-up chat
   (`features/chat.md`) → doctor finder (`features/doctor-finder.md`).

## Inputs and outputs

- **Inputs:** `body_zone` (one of 16 IDs), `symptoms[]` (1–30 canonical
  terms), `age`, `pain` 0–10, `severity` 0–4, safety answers, free text.
- **Outputs:** urgency (`U-*`), ranked specialties with probabilities
  (internal; user-facing wording per `SAF-AI-010`), possible causes with
  plain-language explanations (knowledge source: Planned — today the
  Edge Function returns `diseases: []`), disclaimer.

## API and data used

- Existing: `POST /functions/v1/elaramed-predict` (`action:"symptoms"`),
  `POST /predict-symptoms` (FastAPI, `X-API-Key`).
- Planned: red-flag screening endpoint or client-side rule evaluation from
  `specs/data/red-flags.json`; possible-causes knowledge base (source Open).
- Data: `consultations` table (Planned, `04-data-model.md` §3).

## Error and safety cases

- **Any downstream failure → `01-safety.md` §1 fallback** (SAMU 141,
  Protection civile 15, see a doctor). The current random-simulated-result
  fallback must be deleted (`SAF-HAZ-001`, `SAF-AI-009`).
- Unknown/out-of-vocabulary symptoms: counted, flagged to user as
  "not recognised — try describing differently", never silently ignored.
- Out-of-range age/pain/severity: validation error in plain language.
- New symptoms added later (text/chat) → re-screen (`SAF-SCREEN-002`).
- Child/pregnancy/mental-health triggers → population rules
  (`01-safety.md` §5) override model urgency.

## Acceptance criteria

- [ ] Zone sent end-to-end; valid payload returns 200 (fails today).
- [ ] No fabricated output on any error path (fault-injection tests).
- [ ] Every `RF-*` answered by screening produces its mapped urgency;
      test cases in `specs/data/test-cases.json` green.
- [ ] Model retrained on real data with published evaluation, or the
      feature stays hidden from patients (ADR-009).
- [ ] Free-text entry + pick-a-cause flow usable in usability tests.

## Limitations

- Served model today: KNN trained on simulated data (ADR-009); French UI
  labels sent where English terms are expected — both fixed by this spec's
  tasks (`specs/data/tasks.json` Phase 1).
