# 00 — Vision

> ElaraMed specifications. This document describes the product we intend to
> build and the product that exists today. The two are kept separate on
> purpose. Anything not yet built is marked **Planned**. Unknowns are listed
> at the end, not guessed.

## 1. The problem

A person in Morocco who feels unwell often does not know:

- what could be causing the symptom,
- whether it is urgent or can wait,
- which doctor (which specialty) to see first.

Searching the internet makes this worse: results are alarming, in foreign
languages, or written for professionals. People delay care, waste time in
the wrong waiting room, or worry unnecessarily.

## 2. Who it is for

- **Primary users:** real patients of all ages in Morocco who feel unwell
  and need orientation before seeing a doctor.
- **Included groups that need specific rules** (see `01-safety.md`):
  children (used with a parent or guardian), pregnant women, and people
  reporting mental-health symptoms.
- **Not users:** doctors making clinical decisions, hospitals, or anyone
  looking for a diagnosis or a treatment.

## 3. The intended user journey (target)

1. The patient opens ElaraMed and **clicks the painful area on a 3D body**
   (male, female, or child body as `.glb` files; views: general, nervous
   system, muscle).
2. The app asks **safety questions** first (red flags, see `01-safety.md`).
   If anything looks urgent, the journey stops being about information and
   becomes about getting help now.
3. The patient gets **possible causes in plain language — never a
   diagnosis** — with an urgency level explained in simple words.
4. The patient **picks one suggestion or describes their own symptoms** in
   their own words, and can **ask follow-up questions** in a chat.
5. The patient finds **nearby doctors** of the suggested specialty.
6. **Planned, separate journey:** the patient uploads a chest X-ray and
   gets a pneumonia check explained in plain language.

English is the first interface language. Other languages (including French
and Arabic/Darija) come later. One developer builds this, with no deadline:
quality and safety come before speed.

## 4. What exists today, honestly

Verified against the code (detail in the root `README.md`):

| Piece | State today |
|---|---|
| Web interface (Next.js, 3 tabs: Symptoms / MRI / Chat) | Exists, in French |
| 3D body zone picker | Exists, but one generic body built from simple shapes; **no `.glb` files, no male/female/child bodies**; the 3 layers only recolor the same shapes. The selected zone is **not sent** to the prediction API |
| Symptom prediction (FastAPI + ML model) | Endpoint and tests exist, but the wired path is broken: the server layer sends an invalid zone, gets an error, and the UI then shows **random simulated results**. Model was trained on **simulated data**, not real patients |
| Safety questions / red-flag screening | **Does not exist** as a flow. Emergency advice is only text inside the chatbot prompt, using the French number "15 (SAMU)" |
| AI chat | Exists: calls an external LLM API, French canned fallbacks when no key is configured |
| MRI upload tab | Placeholder: returns random classes. Never call it an analysis |
| Chest X-ray pneumonia check | **Does not exist** (Planned) |
| Doctor finder | **Does not exist** (Planned) |
| User accounts, saved history | **Does not exist** (Planned decision — see `02-privacy-legal.md`) |
| Database tables | Schema defined in migrations; **no code reads or writes them** |

Consequences for this specification set: every feature spec (to be written
in `specs/features/`) must state its status from this table, and no medical
output may be presented as real until the "Partial" items above are fixed
and clinically reviewed.

## 5. Scope

### 5.1 In scope (target product)

- Guided symptom orientation: click a body zone → safety questions →
  possible causes (never a diagnosis) → urgency in plain language.
- Free-text symptom description and follow-up chat questions.
- Finding nearby doctors of the suggested specialty.
- Chest X-ray pneumonia check with plain-language explanation (offline
  decision support, clearly labelled as not a diagnosis).
- English-first interface; other languages later.
- Operation for real patients in Morocco, under Moroccan law (see
  `02-privacy-legal.md`).

### 5.2 Non-goals

ElaraMed will **never**:

- make a diagnosis or state that a user "has" a disease;
- recommend a treatment, medicine, or dosage;
- replace a doctor, an emergency service, or a hospital;
- act as an emergency-dispatch service (it can only display numbers and
  advice);
- rank or sell doctors, or take payment for placement (unless a future,
  separately reviewed decision changes this);
- store health data "just in case" without a stated purpose (see
  `02-privacy-legal.md`).

### 5.3 Explicitly out of scope for now

- Kafka or event streaming (considered, rejected for now — see decisions in
  `specs/decisions/`, to be written).
- Native mobile apps (the web app must work well on phones first).
- Direct booking/payment with doctors (finder shows information; booking
  stays with the doctor's own channels) — *to confirm, see Open questions.*

## 6. Principles

1. **Safety before features.** If unsure, the app says so and points to a
   professional or to emergency numbers.
2. **Never invent medical output.** No random or simulated results may ever
   be shown as real (today's fallback behaviour must be removed).
3. **Plain language.** Short sentences, everyday words, numbers explained.
4. **Privacy by minimisation.** Collect only what the journey needs; know
   where every piece of data goes (including the LLM API).
5. **Honest status.** "Planned", "Partial", and "Done" are used precisely
   and checked against the code.
6. **One developer, sustainable pace.** Small, reversible decisions; written
   down in `specs/decisions/`.

## 7. Success measures

No baselines exist yet (no real users, no clinical evaluation). The measures
below define *what will be measured*; targets are set after a first
clinician-reviewed evaluation (see `01-safety.md` §9 and `05-roadmap.md`,
to be written).

| Measure | How it is measured | Target |
|---|---|---|
| Red-flag safety | % of red-flag test cases (in `specs/data/test-cases.json`, to be written) where the app shows the correct urgency and emergency message | 100% before any real-patient release |
| "Never diagnose" compliance | Clinician review of a sample of outputs; automated checks for forbidden phrasing | 0 diagnosis statements in reviewed sample |
| Orientation usefulness | In usability tests: can a participant state the suggested specialty and next step after a session? | Target set after first test round |
| Doctor-finder success | % of test sessions ending with at least one relevant, nearby doctor shown | Target set after data source exists |
| Plain-language comprehension | Usability tests with non-medical participants in Morocco | Target set after first test round |
| Privacy | Data-flow audit: every personal-data field traced to purpose, storage, deletion | 100% traced before release |
| Reliability of fallbacks | Fault-injection tests: model/API/LLM down → emergency numbers + "see a doctor" shown | 100% of injected failures |

Explicitly **not** a success measure: model "accuracy" on simulated data.
No accuracy claim may be published without a measured result on real,
clinician-labelled cases.

## 8. Open questions

1. Should the first real release be English-only, given all current copy is
   French? Who translates and clinically reviews the English medical wording?
2. Are children direct users (with guardian present) or guardian-only users?
   What age limits apply? (Legal input needed — `02-privacy-legal.md`.)
3. Is doctor booking in scope at all, or information-only? What is the
   doctor data source?
4. Which app store / distribution path is intended for patients in Morocco
   (web only, or also wrapped mobile)?
5. What numeric targets should §7 carry, and who sets them — developer,
   clinician reviewer, or both?
6. Does the X-ray pneumonia journey belong in the first release, or after
   the symptom journey is clinically reviewed?
