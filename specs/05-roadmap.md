# 05 — Roadmap

> One developer, no deadline. Phases are ordered by safety dependency, not
> by feature attractiveness. A phase starts only when the previous phase's
> exit criteria pass. Legal items run in parallel from Phase 0 because
> CNDP/regulatory timelines may be long (`02-privacy-legal.md`).

## Phase 0 — Foundation and safety debt

Goal: stop showing false medical output; set up review processes.

- Remove random/simulated fallbacks in UI and Edge Functions
  (`SAF-HAZ-001`, `SAF-HAZ-002`); failures show the `01-safety.md` §1
  fallback (SAMU 141, Protection civile 15, see a doctor).
- Correct emergency numbers in chat prompt and UI (`SAF-HAZ-003`).
- Fix `ML.ipynb` export path (`api/models/`) and duplicate model file;
  single specialty list source (model classes) in UI.
- CI: API tests + frontend typecheck/lint/build on every push; align
  default branch (`main`).
- Engage Moroccan counsel (Law 09-08, CNDP, Law 84-12/AMMPS questions in
  `02-privacy-legal.md`) and recruit a clinical reviewer.

**Exit criteria:** no reachable random medical output (audited); CI green
with tests; counsel engaged with written questions; clinician reviewer
named or explicitly still open (blocks Phase 2+ medical claims).

## Phase 1 — Consultation core with safety screening

Goal: one honest end-to-end symptom journey (no diagnosis).

- Wire body zone + age/pain/severity from UI → Edge Function → API
  (fixes root `README.md` §6 issues 1–3); symptom terms canonicalised to
  English HPO for the model, French labels for display.
- Red-flag screening flow (`01-safety.md` §3.5) before possible causes;
  `specs/data/red-flags.json` + `test-cases.json` created, every `RF-*`
  has a test case (tasks in `specs/data/tasks.json`).
- Build the real unified dataset in cleaning (no silent simulation);
  retrain and evaluate; publish measured results honestly or none.
- Clinician reviews red flags and possible-cause wording.

**Exit criteria:** end-to-end tests pass with valid zone; 100% red-flag
test cases pass; clinician sign-off recorded (`validated` flags set by
review); model evaluation report on real data exists (or model stays
labelled experimental and hidden from patients).

## Phase 2 — Chat hardening, accounts decision, doctor finder

Goal: safe follow-up questions and find-a-doctor, on a decided data basis.

- Chat: apply `SAF-AI-*` fully; re-screen free text (`SAF-SCREEN-002`);
  remove dangerous-access header; Morocco emergency wording.
- Auth decision implemented (`features/auth.md`): accounts or ephemeral,
  with migration-002-style RLS and consent records (`02-privacy-legal.md` §6–7).
- Doctor finder: directory built from a licensed source; specialty +
  location search; distance computed client/server from user-provided
  location (consent-based).
- English UI pass (copy + chat rules), French retained.

**Exit criteria:** RLS tests prove per-user isolation; consent captured
before LLM/health processing; doctor results verified against source;
usability test round 1 completed in Morocco.

## Phase 3 — 3D bodies (`.glb`) and languages

Goal: male/female/child bodies with general/nervous/muscle views.

- Source `.glb` files with recorded licences (`specs/data/body-regions.json`
  mesh names filled from the files); region IDs per combination.
- Replace procedural viewer; keep dropdown fallback and WebGL checks;
  child body routes to `RF-CHILD-*` screening; pregnancy body/rules where
  clinician advises.
- Arabic/Darija localisation assessment (right-to-left, dialect wording
  reviewed by native speakers + clinician).

**Exit criteria:** every region in `body-regions.json` maps to a real mesh
in all three bodies; accessibility fallback tested; licence file per model
committed.

## Phase 4 — Chest X-ray pneumonia check

Goal: plain-language X-ray impression, clearly non-diagnostic.

- Regulatory assessment first (`02-privacy-legal.md` §5) — a "no-go" here
  stops the phase regardless of technical readiness.
- Dataset with licence + clinician-labelled evaluation set; model card
  with measured performance and known failures.
- Private storage, lifecycle deletion, `SAF-AI-011` plain-language output;
  red flags still override.

**Exit criteria:** written regulatory position; evaluation report reviewed
by clinician; storage/deletion tested; kill switch verified.

## Phase 5 — Launch readiness for real patients

Goal: meet every gate, then open gradually.

- `01-safety.md` §8 gates all green; legal texts published (terms, privacy
  policy, consent) per counsel; CNDP formalities completed.
- Production hosting decided (self-hosted Supabase on Oracle Cloud
  Casablanca per ADR-002, or alternative) with backups tested by restore,
  monitoring/alerts live, incident log process rehearsed.
- Closed beta with clinician-monitored feedback, then gradual opening.

**Exit criteria:** checklist in root `README.md` §7 (deployment readiness)
re-audited: no "Missing" items in Legal/Clinical/Security; incident +
deletion drills passed.

## Open questions

1. Phase order swap risk: if CNDP/AMMPS timelines are long, should Phase 2
   auth/consent start during Phase 1? (Counsel input.)
2. Clinician reviewer availability — the critical path for Phases 1, 4, 5.
3. Doctor directory source/licence — may gate Phase 2.
4. `.glb` sourcing (author/commission vs. licensed libraries) and budget.
5. Closed-beta cohort definition (who, how many, how monitored)?
