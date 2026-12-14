# 03 — Architecture

> Status labels: **Existing** = in today's code · **Planned** = agreed
> target, not built · **Proposed** = under consideration, not decided.
> Security and safety requirements here bind every component; medical
> behaviour rules live in `01-safety.md`, data rules in
> `02-privacy-legal.md` and `04-data-model.md`.

## 1. Components

| # | Component | Tech (verified in repo) | Status |
|---|---|---|---|
| C1 | Web frontend | Next.js 13.5.1, React 18.2.0, TypeScript 5.2.2, Tailwind 3.3.3 | Existing |
| C2 | 3D body viewer | three 0.160.0, @react-three/fiber 8.15.19, drei 9.99.0; procedural primitives today | Partial — `.glb` bodies Planned |
| C3 | Edge Functions (Supabase, Deno) | `elaramed-predict`, `elaramed-chat` | Existing |
| C4 | ML prediction API | FastAPI ≥0.115, Pydantic ≥2.9.2, uvicorn ≥0.30.6 (Python 3.13-slim image) | Existing |
| C5 | ML artifacts | joblib 1.6.0, scikit-learn 1.8.0, XGBoost 3.4.1 (installed; served model is KNN), NumPy 2.5.5, SciPy 1.18.1 | Existing, but trained on simulated data |
| C6 | Postgres database | Supabase Postgres; schema in migrations | Existing schema, **unused by code** |
| C7 | File storage | none today (images processed in memory, discarded) | Planned |
| C8 | LLM API | Anthropic Claude `claude-sonnet-4-20250514` over HTTPS | Existing; transfer legality To verify (`02-privacy-legal.md` §4) |
| C9 | Doctor directory | — | Planned |
| C10 | X-ray pneumonia model | — | Planned |
| C11 | Kafka / event streaming | — | **Rejected for now** (decision ADR-003) |

## 2. Current architecture (as built)

```mermaid
flowchart LR
    Browser["Browser<br/>Next.js frontend (C1+C2)"]
    subgraph SupabaseHosted["Supabase (hosted today)"]
        EF1["elaramed-predict (C3)"]
        EF2["elaramed-chat (C3)"]
        PG[("Postgres (C6)<br/>schema only, unused")]
    end
    API["FastAPI service (C4+C5)"]
    LLM["Claude API (C8)"]
    Browser -->|"anon key"| EF1
    Browser -->|"anon key"| EF2
    EF1 -->|"X-API-Key, hardcoded zone"| API
    EF2 --> LLM
```

## 3. Target architecture (Planned)

```mermaid
flowchart LR
    Browser["Browser<br/>Next.js PWA-style web app"]
    subgraph Host["Self-hosted Supabase — Oracle Cloud Casablanca (Proposed)"]
        GW["API gateway / reverse proxy"]
        EF["Edge Functions"]
        PG2[("Postgres + RLS")]
        ST[("Object storage<br/>X-ray uploads")]
        API2["FastAPI ML service<br/>(Docker)"]
        GW --> EF
        GW --> API2
        EF --> PG2
        EF --> ST
        API2 --> PG2
    end
    LLM2["LLM provider<br/>(region/terms To verify)"]
    EF --> LLM2
    Browser --> GW
```

Notes:

- The **only** ingress is the gateway; the ML API and database are never
  public. This preserves today's pattern (browser never holds the ML
  secret; only Edge Functions do).
- Self-hosting with Docker Compose is **Proposed** (ADR-002), motivated
  mainly by data residency in Morocco (`02-privacy-legal.md` §4). It is not
  yet decided, and region must be verified, not assumed.
- No Kafka (ADR-003). If a future need appears, re-open with a new ADR.

## 4. Data flows

### 4.1 Symptom consultation (target)

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant EF as Edge Function
    participant API as FastAPI
    participant DB as Postgres
    U->>FE: click body zone, answer safety questions
    FE->>FE: red-flag screen (01-safety §3.5)
    alt red flag triggered
        FE-->>U: U-EMERGENCY/U-URGENT message<br/>SAMU 141 · Protection civile 15
    else no red flag
        FE->>EF: symptoms + zone + age/pain/severity
        EF->>API: validated payload (X-API-Key)
        API-->>EF: specialty ranking
        EF-->>FE: possible causes + urgency (plain language)
        FE-->>U: causes, uncertainty, next step
    end
    FE->>DB: record consultation (only per 02-privacy-legal §7 decision)
```

Failure rule (`01-safety.md` §1): any error/timeout in EF or API → frontend
shows SAMU 141 / Protection civile 15 / "see a doctor" and **no** partial
medical output. This replaces today's random fallbacks (hazard `SAF-HAZ-001`).

### 4.2 Chat

Browser → `elaramed-chat` → LLM API → back. Safety rules `SAF-AI-001…012`
apply to the system prompt and to post-processing. Red-flag phrases in user
text re-trigger screening (`SAF-SCREEN-002`) before the LLM answer is shown.

### 4.3 X-ray (Planned)

Browser → upload to object storage (signed, expiring URL) → X-ray service
(classifier) → plain-language result + limits → record deleted per
`02-privacy-legal.md` §8. Red flags from accompanying symptoms still
override image output (`SAF-AI-011`).

## 5. Security requirements

| ID | Requirement | Status today |
|---|---|---|
| `SEC-001` | Secrets only via environment/secret store; never in repo or browser bundle. ML API key known only to Edge Functions | Done (verified: no hardcoded keys found) |
| `SEC-002` | Network isolation: ML service and DB not directly reachable from the internet; gateway-only ingress | Partial (hosted Supabase pattern) / Planned for self-host |
| `SEC-003` | TLS everywhere; HSTS at gateway | To verify per host |
| `SEC-004` | Per-user authorisation via RLS `user_id = auth.uid()` (migration 002 direction) once accounts exist | Migration written; incompatible with current anon-only app — decide in `features/auth.md` |
| `SEC-005` | Rate limiting + request-size limits on Edge Functions, API, and uploads | Missing |
| `SEC-006` | Input validation at every boundary (API already validates zones/ranges with Pydantic) | Partial (API yes; Edge Function payload today is hardcoded — fix per consultation spec) |
| `SEC-007` | Audit logging of access to health records and of AI outputs (`SAF-AI-012`), within retention limits | Missing |
| `SEC-008` | Key rotation procedure for ML key, LLM key, anon/service keys | Missing |
| `SEC-009` | Uploaded files: type/size checks server-side, malware scanning decision, expiring signed URLs, no public buckets | Missing (Planned feature) |
| `SEC-010` | Dependency updates: pinned versions exist (`package-lock.json`, requirements pins); add scheduled update checks | Partial |

## 6. Deployment

- **Today (config in repo):** frontend → Netlify (`frontend/netlify.toml`);
  API → Docker image `python:3.13-slim` exposing uvicorn :8000
  (`api/Dockerfile`); Supabase hosted project; Edge Functions deployed via
  Supabase CLI (documented in `frontend/README.md`).
- **Planned/Proposed:** Docker Compose stack on Oracle Cloud Casablanca
  (gateway, Supabase services, FastAPI, object storage) — ADR-002. Separate
  staging and production instances with different secrets and data.
- **Environments:** `local` (docker compose on laptop) → `staging`
  (clinician/UAT testing) → `production`. No environment may contain real
  patient data except production, and production only after
  `01-safety.md` §8 gates pass.

## 7. Backups

| Item | Requirement |
|---|---|
| Database | Scheduled encrypted backups; tested restore; retention aligned with `02-privacy-legal.md` §8 (deletion propagates within one rotation cycle) |
| Object storage (future X-ray) | Versioning off by default for health images unless counsel advises; lifecycle deletion rules |
| Config/secrets | In secret store, backed up separately from data; rotation-tested |
| Code/infra | Git + Compose files; infra reproducible from repo alone |

Status today: **Missing** (no backup procedure documented in repo).

## 8. Monitoring and operations

- Health endpoint exists (`GET /health`); required: uptime checks,
  error-rate alerts, LLM/API failure-rate alerts feeding the §1 fallback
  visibility (`01-safety.md`).
- Logs: structured, no health content beyond necessity; log access audited
  (`SEC-007`). Full chat text in logs is a privacy decision
  (`02-privacy-legal.md` §7) — default: do not log message bodies.
- Incident path: `01-safety.md` §7 (kill switches per AI feature,
  server-side, no release needed).
- CI today runs only notebooks; planned: API tests + frontend
  typecheck/lint/build on every change (root `README.md` §6 issue 8).

## 9. Open questions

1. ADR-002: self-hosted Supabase on Oracle Cloud Casablanca — decided or
   still exploring? Who operates patching/upgrades for a one-developer team?
2. LLM provider region/terms vs. self-hosted model (`02-privacy-legal.md` §4)?
3. Gateway choice (e.g., existing Supabase routing vs. added reverse proxy)
   for self-hosting?
4. Malware scanning for uploads: in-house, provider feature, or defer?
5. Monitoring stack and alert channel for one developer (what is sustainable)?
6. Backup frequency/retention values — after counsel input (§8 of 02)?
