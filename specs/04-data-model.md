# 04 — Data model

> **Existing** = created by migrations in `supabase/migrations/` as written.
> **Planned** = target schema defined here, not yet migrated.
> Today **no application code reads or writes any of these tables** (audit
> finding); the schema is dormant until the auth/persistence decision
> (`features/auth.md`) is taken.

## 1. Existing tables (migration `20260703120213_001_elaramed_schema.sql`)

| Table | Columns | Notes |
|---|---|---|
| `chat_sessions` | `id` uuid PK default `gen_random_uuid()`, `created_at` timestamptz, `title` text | One conversation |
| `chat_messages` | `id` uuid PK, `session_id` uuid FK → `chat_sessions(id)` ON DELETE CASCADE, `role` text CHECK (`user`/`assistant`), `content` text, `created_at` | Index on `session_id`, `created_at` |
| `symptom_predictions` | `id` uuid PK, `symptoms` jsonb, `predicted_specialty` text, `confidence_score` decimal(5,4), `top_alternatives` jsonb, `related_diseases` jsonb, `created_at` | Index on `created_at` |
| `mri_analyses` | `id` uuid PK, `image_filename` text, `predicted_class` text, `confidence_score` decimal(5,4), `disclaimer` text, `created_at` | Index on `created_at` |

Migration `20261209211500_002_rls_hardening.sql` adds `user_id` uuid
NOT NULL DEFAULT `auth.uid()` FK → `auth.users(id)` to all four tables
(+ index each) and **refuses to run if any table contains rows**.

## 2. Relationships (existing + planned)

```mermaid
erDiagram
    users ||--o{ chat_sessions : owns
    users ||--o{ consultations : owns
    users ||--o{ xray_analyses : owns
    chat_sessions ||--o{ chat_messages : contains
    consultations ||--o{ consultation_messages : contains
    consultations }o--|| specialties : suggests
    doctors }o--o{ specialties : practices
    specialties ||--o{ symptom_predictions : predicted_as
```

## 3. Planned tables (target — not in migrations yet)

| Table | Key columns | Purpose / spec link |
|---|---|---|
| `consultations` | `id`, `user_id` (nullable until auth decision), `body_region_id` (FK to region catalogue, `specs/data/body-regions.json`), `symptoms` jsonb, `age_band`, `pain`, `severity`, `urgency` (`U-*`), `red_flag_ids` text[] (`RF-*`), `suggested_specialty`, `created_at` | One symptom journey (`features/consultation.md`) |
| `consultation_messages` | `id`, `consultation_id` FK cascade, `role`, `content`, `created_at` | Follow-up chat linked to a consultation (extends today's `chat_messages`) |
| `doctors` | `id`, `name`, `specialty`, `city`, `address`, `phone`, `geo_lat/lng`, `source`, `verified_at` | Doctor finder (`features/doctor-finder.md`); source licence Open question |
| `specialties` | `id`/`slug`, `label_en`, `label_fr`, `label_ar` (later) | Single source for specialty names — fixes today's UI/model list mismatch |
| `xray_analyses` | `id`, `user_id`, `object_key`, `model_version`, `result_class`, `confidence`, `plain_language_summary`, `created_at`, `delete_after` | X-ray feature (`features/xray.md`); supersedes `mri_analyses` placeholder |
| `consent_records` | `id`, `user_id` or anonymous subject ref, `consent_type`, `text_version`, `granted_at`, `withdrawn_at` | Consent proof (`02-privacy-legal.md` §6) |
| `audit_log` | `id`, `actor`, `action`, `target_table`, `target_id`, `created_at` | Access trail (`03-architecture.md` `SEC-007`); no message bodies by default |

`mri_analyses` is kept until the X-ray feature replaces it; its random
placeholder data must never be presented as analysis (`SAF-HAZ-002`).

## 4. Roles and row-level security

Roles follow Supabase/Postgres: `anon`, `authenticated`, `service_role`
(server-side only, bypasses RLS — never in the browser).

| Migration | Policy summary | Problem |
|---|---|---|
| 001 (current) | `anon` + `authenticated` may read/write everything (`USING (true)`); `chat_messages` no UPDATE; predictions/MRI no UPDATE/DELETE | Anyone with the public anon key can read all rows — unacceptable for real health data |
| 002 (written, not applied) | `anon` revoked; `authenticated` only, every row scoped `user_id = auth.uid()`; `chat_messages` also requires owning the parent session | App has no sign-in today, so nothing would work after applying it |

**Target rule:** migration-002 style per-user policies everywhere health
data exists; `service_role` only in Edge Functions for cross-user jobs
(doctor directory reads are public-data only and may use a dedicated
public-read policy on `doctors`/`specialties` — non-health reference data).

## 5. File storage

- **Today:** none. Uploaded images are held in memory by the Edge Function
  and discarded; no bucket exists in migrations.
- **Planned (X-ray):** private bucket; uploads via short-lived signed URLs;
  server-side type/size validation (`SEC-009`); lifecycle rule deleting
  objects at `delete_after` (`02-privacy-legal.md` §8); access only through
  RLS-checked paths; no public URLs ever.

## 6. Reference data (not tables today)

| Data | Home today | Target home |
|---|---|---|
| Body regions | `frontend/lib/zones.ts` (16 IDs) duplicated in `zone_columns.joblib` | `specs/data/body-regions.json` as spec source; generated into app + model artefacts |
| Red flags | Chat prompt text only | `specs/data/red-flags.json`, clinician-approved (`validated`) |
| Test cases | `api/tests/test_api.py` (API only) | `specs/data/test-cases.json` incl. every `RF-*` |

## 7. Open questions

1. Auth decision first: does `user_id` become NOT NULL on day one of real
   data, or is there an anonymous-session phase? (`features/auth.md`)
2. Should `consultations` replace `symptom_predictions`, or coexist?
   (Recommendation: replace; predictions become rows of a consultation.)
3. Doctor directory: source, update cadence, and verification process?
4. Audit log: which actions are recorded, and what retention (§8 of 02)?
5. X-ray object storage: same Supabase project (self-hosted per ADR-002)
   or separate bucket host?
