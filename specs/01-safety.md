# 01 — Safety

> ⚠️ **DRAFT — NOT CLINICALLY APPROVED.**
> Every medical rule in this document is a working draft until a qualified
> clinician has reviewed and approved it. Red-flag records carry
> `validated: false` until that review happens (machine-readable versions
> will live in `specs/data/red-flags.json`, with one test case per red flag
> in `specs/data/test-cases.json` — Stage 2 deliverables).
> Each rule cites a source where one is recorded in the project, or is
> marked **source needed**. "Source needed" means: do not implement as
> medical advice; a clinician must supply and approve the source.

## 1. Safety position of the product

ElaraMed gives orientation information only. It does not diagnose, does not
prescribe, and does not replace professional care. When in doubt, the app
must escalate toward human help, not toward more automation.

**Universal failure fallback (applies everywhere in the app):** if any
model, API, or LLM service fails, times out, or returns something the app
cannot validate, the app must stop the automated flow and show:

- **SAMU: 141**
- **Protection civile: 15**
- advice to see a doctor promptly,

in plain language, and must not show partial or guessed medical output.
(This replaces today's behaviour, where failures silently produce random
simulated results — see root `README.md` §6. Removing that behaviour is a
release blocker, §8.)

## 2. Urgency levels

Draft levels used across all specs and data files. IDs are stable and must
match `specs/data/red-flags.json` and `specs/data/test-cases.json`.

| ID | Level | Meaning shown to the user | Required app behaviour |
|---|---|---|---|
| `U-EMERGENCY` | Emergency | "Call for help now" | Stop the normal flow. Show **SAMU 141** and **Protection civile 15** prominently, plus "go to the nearest emergency department". No possible-cause list is required; if shown at all, it must not delay the emergency message |
| `U-URGENT` | Urgent — today | "You should be seen today" | Show "see a doctor today / go to urgent care today", show nearby doctors if available, keep emergency numbers visible |
| `U-SOON` | Soon — book an appointment | "Book a doctor soon" (timeframe per rule, clinician-approved) | Show suggested specialty and doctor finder; advise seeing a doctor if symptoms worsen |
| `U-ROUTINE` | Routine information | General information only | Possible causes may be shown with uncertainty wording; always end with "if it does not improve, see a doctor" |

Rules about which level a condition maps to are clinical decisions:
**source needed** for every mapping until a clinician approves it.

## 3. Red flags (draft list)

A red flag is an answer or symptom that forces at least `U-URGENT`, usually
`U-EMERGENCY`, regardless of what any model predicts. Red-flag screening
happens **before** possible causes are shown, and again if new symptoms are
described later (including in free text and chat).

Today the codebase contains only three emergency examples inside the chat
system prompt — difficulty breathing, chest pain, loss of consciousness —
plus heavy bleeding in a canned fallback answer
(`supabase/functions/elaramed-chat/index.ts`). Those four seeds are listed
below and marked as such; everything else is **source needed**.

### 3.1 General (adults)

| ID | Draft trigger | Draft urgency | Source |
|---|---|---|---|
| `RF-GEN-001` | Difficulty breathing / cannot catch breath | `U-EMERGENCY` | Named in current chat prompt; clinical source needed |
| `RF-GEN-002` | Chest pain or pressure | `U-EMERGENCY` | Named in current chat prompt; clinical source needed |
| `RF-GEN-003` | Loss of consciousness / fainting, or cannot be woken | `U-EMERGENCY` | Named in current chat prompt; clinical source needed |
| `RF-GEN-004` | Heavy bleeding that does not stop | `U-EMERGENCY` | Named in current canned fallback; clinical source needed |
| `RF-GEN-005` | Signs of stroke (face drooping, arm weakness, speech difficulty) | `U-EMERGENCY` | **Source needed** |
| `RF-GEN-006` | Severe allergic reaction (swelling of lips/tongue, widespread rash with breathing difficulty) | `U-EMERGENCY` | **Source needed** |
| `RF-GEN-007` | Poisoning or overdose | `U-EMERGENCY` | **Source needed** |
| `RF-GEN-008` | Severe pain the user rates as worst ever, or rapidly worsening pain | at least `U-URGENT` | **Source needed** |
| `RF-GEN-009` | Fever with confusion, stiff neck, or non-blanching rash | `U-EMERGENCY` | **Source needed** |
| `RF-GEN-010` | Vomiting blood, black stools, or coughing blood | `U-EMERGENCY` | **Source needed** |

### 3.2 Children

| ID | Draft trigger | Draft urgency | Source |
|---|---|---|---|
| `RF-CHILD-001` | Difficult/fast breathing, ribs showing, lips blue | `U-EMERGENCY` | **Source needed** (paediatric) |
| `RF-CHILD-002` | Child unresponsive, floppy, or very hard to wake | `U-EMERGENCY` | **Source needed** |
| `RF-CHILD-003` | Signs of dehydration (no tears, very dry mouth, no urine for many hours) | `U-URGENT` | **Source needed** |
| `RF-CHILD-004` | Fever in a baby under 3 months | `U-URGENT` | **Source needed** (exact age cut-off for clinician) |
| `RF-CHILD-005` | Seizure (convulsion) | `U-EMERGENCY` | **Source needed** |

### 3.3 Pregnancy

| ID | Draft trigger | Draft urgency | Source |
|---|---|---|---|
| `RF-PREG-001` | Vaginal bleeding in pregnancy | `U-EMERGENCY` | **Source needed** (obstetric) |
| `RF-PREG-002` | Severe abdominal pain in pregnancy | `U-EMERGENCY` | **Source needed** |
| `RF-PREG-003` | Reduced or absent baby movements (after the stage where movements are normally felt) | `U-URGENT` | **Source needed** |
| `RF-PREG-004` | Severe headache, vision changes, or upper-abdominal pain in later pregnancy | `U-EMERGENCY` | **Source needed** |
| `RF-PREG-005` | Leaking fluid before term, or regular contractions before term | `U-URGENT` | **Source needed** |

### 3.4 Mental health

| ID | Draft trigger | Draft urgency | Source |
|---|---|---|---|
| `RF-MH-001` | Thoughts of harming oneself, or intent/plan to act | `U-EMERGENCY` | **Source needed** — wording and Morocco-appropriate crisis resources must be clinician-approved; do not invent hotline numbers |
| `RF-MH-002` | User says they cannot keep themselves safe | `U-EMERGENCY` | **Source needed** |
| `RF-MH-003` | Persistent low mood, anxiety, or sleep problems without immediate danger | `U-SOON` | **Source needed**; app must encourage professional support and must not provide therapy |

### 3.5 Screening mechanics (draft rules)

- `SAF-SCREEN-001` — Ask red-flag questions **before** showing possible
  causes. A model prediction never overrides a red flag.
- `SAF-SCREEN-002` — Re-screen when the user adds new symptoms in text or
  chat. Free text is checked for trigger phrases; uncertain matches err
  toward asking a clarifying safety question. (Implementation detail is a
  Stage-3 feature-spec decision; the safety requirement is the behaviour.)
- `SAF-SCREEN-003` — Children: safety questions are phrased for a guardian
  answering about the child. Pregnancy questions are asked sensitively and
  can be skipped, but skipping must be recorded as "unknown", never as
  "no risk".
- `SAF-SCREEN-004` — Every red flag gets at least one test case in
  `specs/data/test-cases.json` (Stage 2), and the release gate in §8
  requires all of them to pass.

## 4. AI output rules

These extend the ten rules already present in today's chat system prompt
(`supabase/functions/elaramed-chat/index.ts`); numbering here is the stable
spec reference.

| ID | Rule |
|---|---|
| `SAF-AI-001` | Never state a diagnosis. Use possibility language: "could be related to…", "one possible cause is…". |
| `SAF-AI-002` | Never recommend a treatment, medicine, or dosage. Redirect treatment questions to a health professional. |
| `SAF-AI-003` | Never claim certainty or a numeric accuracy. If unsure, say so plainly. |
| `SAF-AI-004` | Always include the caveat that this is information only and a professional must confirm. |
| `SAF-AI-005` | On emergency symptoms, advise **SAMU 141** / **Protection civile 15** / nearest emergency department immediately (rule in the current prompt says "15 (SAMU)" — must be corrected to the Moroccan numbers above). |
| `SAF-AI-006` | French-only today; when English ships, the same rules apply in English. No language may weaken them. |
| `SAF-AI-007` | Use the prediction only as discussion context, never as certainty (already in the prompt). |
| `SAF-AI-008` | Explain medical words in plain language; avoid jargon. |
| `SAF-AI-009` | **No fabricated output.** If a model/API/LLM fails or returns nothing valid, show the §1 failure fallback. Random or simulated specialties, confidences, diseases, or image classes must never be displayed (removes current frontend/Edge Function fallback behaviour). |
| `SAF-AI-010` | Confidence numbers, if ever shown, must come from a measured, calibrated source and be explained in plain words. Today's simulated-data percentages must not be shown to users. |
| `SAF-AI-011` | Image features (future X-ray check) must be explained in plain language, must state limits, and must never be the only basis for an urgency decision — red flags in §3 still rule. |
| `SAF-AI-012` | Every AI-generated medical message is logged (where lawful — see `02-privacy-legal.md`) so incidents can be reviewed. |

## 5. Population-specific rules

### 5.1 Children (`RF-CHILD-*`, `SAF-CHILD-*`)

- `SAF-CHILD-001` — A child user is always treated as accompanied by a
  parent/guardian; copy addresses the adult ("your child…").
- `SAF-CHILD-002` — Age in months is asked for under-2s where a rule needs
  it (`RF-CHILD-004`); exact thresholds are **source needed**.
- `SAF-CHILD-003` — No adult medication names or dosages are ever suggested
  for children (strengthens `SAF-AI-002`).
- Legal handling of minors' data: see `02-privacy-legal.md` §6 — items to
  confirm with a professional.

### 5.2 Pregnancy (`RF-PREG-*`, `SAF-PREG-*`)

- `SAF-PREG-001` — Pregnancy questions are optional to answer but, if
  skipped, downstream urgency may not be lowered because of the skip.
- `SAF-PREG-002` — Any `RF-PREG-*` trigger overrides the general-adult
  urgency for the same symptom.
- `SAF-PREG-003` — No medication recommendations at all in pregnancy
  (strengthens `SAF-AI-002`); **source needed** for any substance-specific
  warnings the clinician may add later.

### 5.3 Mental health (`RF-MH-*`, `SAF-MH-*`)

- `SAF-MH-001` — Expressions of self-harm intent stop the normal flow and
  show the emergency message (§2, `U-EMERGENCY`) with clinician-approved,
  Morocco-appropriate wording and resources. **Source needed** — no numbers
  are invented in this spec.
- `SAF-MH-002` — The app provides supportive listening only; it does not
  provide psychotherapy, diagnoses mental-health conditions, or assess risk
  beyond the §3.4 triggers.
- `SAF-MH-003` — Never repeat or argue with distressing content; keep tone
  calm, short, and human.

## 6. Known current hazards to eliminate (from code audit)

| ID | Hazard in today's code | Required end state |
|---|---|---|
| `SAF-HAZ-001` | Symptom prediction failure → UI shows random specialty/confidence/diseases | Error state + §1 fallback; no fabricated output (`SAF-AI-009`) |
| `SAF-HAZ-002` | MRI tab returns random classes presented as analysis | Tab removed or clearly disabled until a real, reviewed model exists |
| `SAF-HAZ-003` | Chat prompt/canned messages cite French "15 (SAMU)" | Moroccan numbers: SAMU 141, Protection civile 15 (§1) |
| `SAF-HAZ-004` | Model trained on simulated data; near-1.0 metrics could be misread as clinical accuracy | No accuracy claims; re-train/evaluate on real, clinician-labelled data before any such claim (roadmap, Stage 3+) |
| `SAF-HAZ-005` | No red-flag screening flow exists | Implement §3.5 screening before possible causes are shown |

## 7. Incidents

- **Definition:** any event where a user may have received wrong, unsafe, or
  misleading medical content; any missed red flag discovered later; any
  privacy incident affecting health data (also `02-privacy-legal.md` §9).
- **Response (draft):** 1) stop or patch the affected output path;
  2) preserve logs needed for review (within retention limits);
  3) clinician reviews the content and decides corrections;
  4) record the incident, cause, and fix in a written incident log.
- **Kill switches:** each AI-dependent feature (prediction, chat, future
  X-ray) must have a server-side switch that replaces it with the §1
  fallback message without a new app release.
- **User reporting:** an in-app "Report a problem with this answer" path —
  **Planned**; channels and response times are Open questions.

## 8. Release safety gates (all must pass before real patients)

1. A named clinician has reviewed and approved every rule in §3–§5; the
   corresponding `validated` flags are set only by that review.
2. Every red flag has ≥ 1 passing test case (`specs/data/test-cases.json`).
3. `SAF-HAZ-001`…`SAF-HAZ-005` are closed in code and re-audited.
4. Failure-injection tests show the §1 fallback (SAMU 141, Protection
   civile 15, see a doctor) for model, API, and LLM outages.
5. No simulated/random medical output reachable in any UI path.
6. Child, pregnancy, and mental-health rules reviewed (§5) with the
   population sources recorded.

## 9. Open questions

1. Who is the reviewing clinician (name/role), and what approval process
   flips `validated` to true?
2. Which clinical sources should back each `RF-*` rule (guideline names,
   Moroccan protocols if any)? All are currently "source needed".
3. Exact paediatric age thresholds (e.g., `RF-CHILD-004`) and pregnancy
   week thresholds (`RF-PREG-003`/`005`)?
4. Morocco-appropriate mental-health crisis resources and wording for
   `RF-MH-001`/`002` — which services, which numbers (verified, not assumed)?
5. Should free-text red-flag detection be keyword-based, model-based, or
   both — and who clinically approves the phrase lists?
6. Incident log location and retention — must satisfy `02-privacy-legal.md`
   retention/deletion rules; who owns incident review for a one-developer
   project?
7. Is a "Report a problem" feature in the first release, and what response
   commitment can honestly be made?
