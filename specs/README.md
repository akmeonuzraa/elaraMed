# ElaraMed specifications

This folder is the written specification for ElaraMed. It describes the
product we intend to build and, separately, what exists in code today.
Medical content is **draft until a clinician approves it** (`01-safety.md`).
Legal points are **items to confirm with a professional**
(`02-privacy-legal.md`). Unknowns live under "Open questions" in each file —
they are never guessed.

## Reading order

| # | File | What it answers |
|---|---|---|
| 0 | [`00-vision.md`](00-vision.md) | Why ElaraMed exists, for whom, the journey, scope/non-goals, success measures |
| 1 | [`01-safety.md`](01-safety.md) | Red flags (`RF-*`), urgency levels (`U-*`), AI output rules (`SAF-AI-*`), children/pregnancy/mental-health rules, incidents, release gates |
| 2 | [`02-privacy-legal.md`](02-privacy-legal.md) | Law 09-08, CNDP, Law 84-12/AMMPS, transfers abroad, consent, minors, retention/deletion (all To verify with counsel) |
| 3 | [`03-architecture.md`](03-architecture.md) | Components, current vs. target architecture, data flows, security (`SEC-*`), deployment, backups, monitoring |
| 4 | [`04-data-model.md`](04-data-model.md) | Existing tables, planned tables, relationships, roles, RLS, file storage |
| 5 | [`05-roadmap.md`](05-roadmap.md) | Phases 0–5 in order, each with exit criteria |

## Feature specifications (`features/`)

| File | Feature | Status today |
|---|---|---|
| [`features/body-3d.md`](features/body-3d.md) | 3D body picker, region IDs | Partial |
| [`features/consultation.md`](features/consultation.md) | Symptom consultation + possible causes | Partial (wired path broken) |
| [`features/chat.md`](features/chat.md) | AI follow-up chat | Partial |
| [`features/doctor-finder.md`](features/doctor-finder.md) | Nearby doctors | Planned |
| [`features/xray.md`](features/xray.md) | Chest X-ray pneumonia check | Planned |
| [`features/auth.md`](features/auth.md) | Accounts, consent, sessions | Planned (decision open) |

## Decisions (`decisions/`)

One short record per major choice, in ADR style. Numbering is stable.

| File | Decision | State |
|---|---|---|
| [`decisions/ADR-001-stack.md`](decisions/ADR-001-stack.md) | Next.js + FastAPI + Supabase stack | Accepted (existing) |
| [`decisions/ADR-002-self-hosted-supabase.md`](decisions/ADR-002-self-hosted-supabase.md) | Self-hosted Supabase on Oracle Cloud Casablanca with Docker Compose | Proposed |
| [`decisions/ADR-003-no-kafka.md`](decisions/ADR-003-no-kafka.md) | No Kafka/event streaming for now | Accepted |
| [`decisions/ADR-004-safety-first-scope.md`](decisions/ADR-004-safety-first-scope.md) | Never diagnose; safety gates before real patients | Accepted |
| [`decisions/ADR-005-english-first.md`](decisions/ADR-005-english-first.md) | English-first UI, other languages later | Proposed (target) |
| [`decisions/ADR-006-llm-provider.md`](decisions/ADR-006-llm-provider.md) | External LLM API vs. self-hosted model | Open (legal input needed) |
| [`decisions/ADR-007-accounts-vs-ephemeral.md`](decisions/ADR-007-accounts-vs-ephemeral.md) | User accounts vs. ephemeral/no-storage | Open |
| [`decisions/ADR-008-3d-bodies.md`](decisions/ADR-008-3d-bodies.md) | Procedural body now, licensed `.glb` bodies planned | Accepted |
| [`decisions/ADR-009-ml-data.md`](decisions/ADR-009-ml-data.md) | No accuracy claims from simulated data; retrain on real data | Accepted |

## Data files (`data/`)

Machine-readable companions. Each JSON file has a JSON Schema beside it
(`*.schema.json`); IDs must match across all files.

| File | Contents |
|---|---|
| [`data/body-regions.json`](data/body-regions.json) | Every body region: stable ID, label, body type, view, mesh name |
| [`data/red-flags.json`](data/red-flags.json) | Every red flag (`RF-*`): population, triggers, urgency (`U-*`), draft message, clinical source, `validated` |
| [`data/test-cases.json`](data/test-cases.json) | Test cases (`TC-*`): input, expected urgency/behaviour, related red flag — at least one per red flag |
| [`data/tasks.json`](data/tasks.json) | Implementation tasks (`T-*`): phase, spec reference, dependencies, status |

## API contract

[`api/openapi.yaml`](api/openapi.yaml) — every endpoint marked
`x-status: existing` or `x-status: planned`.

## How to use these specs

1. Start at 00 → 01 → 02 for product, safety, and legal context.
2. Feature work starts from its page in `features/`, which references the
   safety rules, data tables, and endpoints it depends on.
3. When a decision changes, add or amend an ADR in `decisions/` — do not
   silently edit history in other files.
4. When medical content is clinician-approved, flip `validated` in
   `data/red-flags.json` and record the source; never edit test
   expectations to match code without a spec change.
