# Feature: Chest X-ray pneumonia check

**Status: Planned** (no code, dataset, model, or route exists; today's MRI
tab is a random placeholder — `SAF-HAZ-002`) · Spec refs: `01-safety.md`
§4 (`SAF-AI-011`), §8; `02-privacy-legal.md` §5, §8
**Depends on:** regulatory assessment (Phase 4 gate), private file storage
(`04-data-model.md` §5), clinician reviewer

## Goal

Let a user upload a chest X-ray and receive a **plain-language impression**
about pneumonia signs — clearly **not a diagnosis** — with limits stated,
plus urgency guidance consistent with `01-safety.md`.

## User stories

- As a patient, I upload my chest X-ray and get a simple explanation I can
  discuss with my doctor.
- As a patient, I learn the limits of the check and what to do next.
- As a clinician reviewer, I can see exactly what the model saw, its
  version, and its measured performance.

## Flow

1. Consent + disclaimer (feature-specific, `02-privacy-legal.md` §6).
2. Upload image → server-side type/size/QC checks (`SEC-009`).
3. Store to private bucket under a random key; classify with the model;
   record model version.
4. Produce plain-language output: impression category, what it means,
   what it does **not** mean, limitations, next step (doctor; emergency
   numbers if accompanying symptoms are red flags).
5. Delete image per retention rule (default: after processing, unless the
   user consents to keeping it for follow-up — period To confirm).

## Inputs and outputs

- **Inputs:** one chest X-ray image (formats/resolution per model card —
  to define), optional accompanying symptoms (screened per `RF-*`).
- **Outputs:** category label (labels TBD by clinician + model card),
  calibrated confidence in plain words (`SAF-AI-010`), plain-language
  summary, limitations, next step. Never a diagnosis sentence.

## API and data used

- Planned: `POST /xray-analyses` (upload), `GET /xray-analyses/{id}`
  (result) — see `specs/api/openapi.yaml`.
- Data: `xray_analyses` table + private object storage
  (`04-data-model.md` §3, §5).
- Dataset: **none chosen** — licence, labelling (clinician), and consent
  for training use are prerequisites (Open questions).

## Error and safety cases

- Unreadable/wrong-type image → plain error, no result fabricated.
- Model/service failure → `01-safety.md` §1 fallback (SAMU 141,
  Protection civile 15, see a doctor).
- Symptoms with red flags → emergency handling overrides image output
  (`SAF-AI-011`).
- Child X-rays: paediatric rules (`01-safety.md` §5.1); model must state
  if it was not trained/evaluated on children — if unevaluated, refuse
  with a plain message.
- Low-quality/ambiguous image → "cannot assess" output, routed to doctor.
- Kill switch (`01-safety.md` §7) disables the feature server-side.

## Acceptance criteria

- [ ] Written Law 84-12/AMMPS regulatory position obtained before build
      commitment (`02-privacy-legal.md` §5).
- [ ] Model card published in-repo: dataset (+licence), labelling process,
      measured sensitivity/specificity on a held-out clinician-labelled
      set, known failure modes, populations covered/excluded.
- [ ] Clinician reviews output wording and test set results.
- [ ] Storage lifecycle/deletion tested; signed-URL access only.
- [ ] No result reachable when the feature kill switch is off (fallback shown).

## Limitations

- Screening-style impression only; a negative result never rules out
  pneumonia. Wording for this is clinician-approved text, not marketing copy.
