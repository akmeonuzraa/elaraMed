# ElaraMed

ElaraMed is a web application that helps a person who feels unwell understand
which medical specialty may be relevant to their symptoms. It is a
**demonstration / academic project**. It does not diagnose. It must not be
used for real medical decisions in its current state.

> **Status in one sentence:** the user interface, the 3D body picker, the
> chatbot, and a machine-learning API exist, but the symptom prediction path
> is currently broken end-to-end, the image analysis returns random results,
> and the shipped model was trained on simulated data. Details and evidence
> are in sections 4 and 6.

## Table of contents

1. [Overview and stack](#1-overview-and-stack)
2. [Architecture and structure](#2-architecture-and-structure)
3. [Database and authentication](#3-database-and-authentication)
4. [Feature deep-dives](#4-feature-deep-dives)
5. [Reference](#5-reference)
6. [Inconsistencies worth fixing](#6-inconsistencies-worth-fixing)
7. [Deployment readiness for real patients](#7-deployment-readiness-for-real-patients)
8. [Open questions](#8-open-questions)

---

## 1. Overview and stack

### 1.1 The problem

A person who feels unwell often does not know:

- what could be causing the symptom,
- whether it is urgent,
- which doctor (which specialty) to see first.

### 1.2 The intended solution (target product)

The intended user journey, **planned** — not all of it exists yet:

1. The patient opens the app and clicks the painful area on a 3D body.
2. The assistant suggests possible causes in plain language — never a
   diagnosis — and says how urgent it might be.
3. The patient picks a suggestion, or describes their own symptoms, and can
   ask follow-up questions in a chat.
4. After the conversation, the app shows nearby doctors of the suggested
   specialty.

Planned additions: male, female, and child 3D bodies as `.glb` files, each
with general, nervous-system, and muscle views; a pneumonia check on chest
X-rays explained in plain language; English user interface first, other
languages later; real patients of all ages in Morocco; built by one
developer with no deadline.

### 1.3 How the current app differs from the target

- The current interface is in **French**, not English.
- The 3D body is one generic body made of simple shapes (spheres, capsules,
  cylinders, boxes). There are no `.glb` files, no male/female/child bodies.
  The three "layers" (bone, muscle, nerve) only change the colour of the
  same shapes.
- There is no pneumonia/X-ray feature. There is an MRI upload tab that
  returns **random** results (placeholder).
- There is no doctor finder and no near-by search.
- Emergency handling exists only as text inside the chatbot (prompt rules +
  a keyword fallback). The number shown is "15 (SAMU)" — see sections 4.3
  and 6.
- The symptom prediction cannot succeed as wired today (section 6, issue 1–3).
  When the real call fails, the interface silently shows a random simulated
  result.

### 1.4 What works today

Verified from the code (and, where noted, by running checks):

- The single-page interface renders with three tabs: Symptoms, MRI, Chat
  (`frontend/app/page.tsx`).
- The 3D zone picker works in code: click a body part, use the chips, or use
  the dropdown (which is also the fallback when WebGL is unavailable).
  `npm run typecheck` passes; `npm run lint` passes with one warning
  (`@next/next/no-img-element` at `frontend/app/page.tsx:618`).
- The chatbot Edge Function calls the Claude API when an API key is
  configured, and falls back to canned French responses otherwise.
- The FastAPI service loads its model files at startup, validates input,
  requires an internal API key for prediction, and has unit tests
  (`api/tests/test_api.py`). The tests could not be executed in the auditing
  environment because `pytest` was not installed there; they were read, not run.
- The data-science notebooks scrape/clean real Orphanet and WHO data, but
  the EDA and ML notebooks fall back to a **simulated** dataset because the
  unified real dataset file they look for is never produced by any notebook
  (section 6, issue 5). The model currently in `api/models/` comes from that
  simulated data.

### 1.5 Stack

Versions are taken from `frontend/package.json`, `api/requirements.txt`,
`api/Dockerfile`, and `.github/workflows/blank.yml` as they exist today.

| Layer | Technology | Version in repo |
|---|---|---|
| Web framework | Next.js (App Router) | 13.5.1 |
| UI library | React / React DOM | 18.2.0 |
| Language | TypeScript | 5.2.2 |
| Styling | Tailwind CSS (shadcn-ui components on Radix) | 3.3.3 |
| 3D | three, @react-three/fiber, @react-three/drei | 0.160.0 / 8.15.19 / 9.99.0 |
| Backend-as-a-service | Supabase (Postgres, Edge Functions, JS client) | supabase-js ^2.58.0 |
| LLM | Anthropic Claude API (`claude-sonnet-4-20250514`) | called over HTTPS, no SDK |
| API service | FastAPI + Uvicorn | >=0.115.0 / >=0.30.6 |
| Validation | Pydantic | >=2.9.2 |
| ML runtime | scikit-learn, XGBoost, joblib, NumPy, SciPy | 1.8.0 / 3.4.1 / 1.6.0 / 2.5.5 / 1.18.1 |
| API container | Python slim image | 3.13-slim (Dockerfile); CI uses Python 3.11 |
| Frontend hosting config | Netlify (`frontend/netlify.toml`) | `@netlify/plugin-nextjs` ^5.15.1 |
| CI | GitHub Actions | notebook execution only (section 6, issue 8) |

---

## 2. Architecture and structure

### 2.1 Architecture diagram

```mermaid
flowchart LR
    subgraph Client["Browser (Next.js frontend)"]
        UI["frontend/app/page.tsx<br/>Symptoms / MRI / Chat tabs"]
        Body["BodyViewer<br/>procedural Three.js body"]
        UI --> Body
    end

    subgraph Supabase["Supabase"]
        PF["Edge Function<br/>elaramed-predict"]
        CF["Edge Function<br/>elaramed-chat"]
        DB[("Postgres<br/>4 tables — defined,<br/>not used by app code")]
    end

    subgraph API["FastAPI service (api/)"]
        PRED["POST /predict-symptoms"]
        MRI501["POST /predict-mri<br/>returns 501"]
        MODEL["joblib models<br/>KNN + TF-IDF"]
        PRED --> MODEL
    end

    Claude["Anthropic Claude API"]

    UI -->|"POST + anon key"| PF
    UI -->|"POST + anon key"| CF
    PF -->|"POST + X-API-Key<br/>(hardcoded body_zone today)"| PRED
    CF --> Claude
    UI -.->|"multipart image<br/>(random result)"| PF
```

Solid lines are implemented calls. The database box is dashed in effect: the
schema exists in migrations, but no application code reads or writes it
today (section 3).

### 2.2 Request flow (symptom prediction, as coded)

1. User selects up to 15 hardcoded symptoms (French labels) and, optionally,
   a body zone in the 3D viewer.
2. The frontend POSTs `{ action: "symptoms", symptoms: ["<French labels>"] }`
   to the `elaramed-predict` Edge Function. **The selected body zone is not
   sent.**
3. The Edge Function calls the FastAPI service with a hardcoded payload:
   `body_zone: "unknown"`, `age: 40`, `pain: 5`, `severity: 1`.
4. The FastAPI service rejects `"unknown"` (422), because only the 16 zones
   in `api/models/zone_columns.joblib` are valid.
5. The frontend catches the failure and displays a **random simulated**
   specialty, confidence, alternatives, and diseases.

So today the user always sees simulated output on this tab. The FastAPI
endpoint itself works when called directly with a valid payload (see
`api/README.md` and `api/tests/test_api.py`).

### 2.3 Annotated folder tree

```text
.
├── frontend/                  Next.js app (the only user interface)
│   ├── app/
│   │   ├── page.tsx           Entire UI: symptoms tab, MRI tab, chat tab (885 lines)
│   │   ├── layout.tsx         Root layout, French metadata, html lang="fr"
│   │   └── globals.css
│   ├── components/ui/         shadcn-ui components (~48 files, most unused)
│   │   └── BodyViewer.tsx     Procedural 3D body + zone picker (no .glb files)
│   ├── lib/
│   │   ├── zones.ts           The 16 body-zone IDs + French labels (matches API)
│   │   ├── supabase.ts        Typed Supabase client + table types (unused by UI)
│   │   └── utils.ts
│   ├── hooks/use-toast.ts
│   ├── package.json           Scripts: dev, build, start, lint, typecheck
│   ├── next.config.js         ESLint ignored during builds
│   ├── netlify.toml           Netlify build config
│   └── .env.example           NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
├── api/                       FastAPI prediction service
│   ├── main.py                /health, /predict-symptoms, /predict-mri (501)
│   ├── models/                5 joblib artifacts loaded at startup (+1 unused duplicate)
│   ├── tests/test_api.py      pytest suite for the API
│   ├── Dockerfile             python:3.13-slim, uvicorn on port 8000
│   └── requirements*.txt
├── supabase/
│   ├── functions/
│   │   ├── elaramed-predict/  Symptoms → FastAPI; MRI multipart → random result
│   │   └── elaramed-chat/     Chat → Claude API, French canned fallbacks
│   ├── migrations/            001 schema + open anon RLS; 002 per-user RLS hardening
│   └── .env.example           ELARAMED_API_URL/KEY, ANTHROPIC_API_KEY, ALLOWED_ORIGIN
├── data-science/
│   ├── notebooks/             scraping → cleaning → EDA → ML (.ipynb)
│   ├── data/                  Orphanet/WHO CSVs; raw/ Orphadata XML (~46 MB)
│   ├── figures/               Exported PNG charts (18 files)
│   └── README.md              Pipeline description (partly stale, see section 6)
├── docs/architecture/         Draw.io diagram of the data-science pipeline only
└── .github/workflows/blank.yml  GitHub Actions: executes the 4 notebooks on main
```

There is **no** Node/Prisma backend and no second backend server in this
repository. Backends are: Supabase (Edge Functions + Postgres) and the
FastAPI service. (Checked explicitly; see section 6.)

### 2.4 Local setup

You need three running pieces and the environment variables in section 5.2.
No `.env` values are reproduced in this README.

**Frontend**

```bash
cd frontend
npm install
# create frontend/.env.local from frontend/.env.example (names only there)
npm run dev        # http://localhost:3000
```

**API**

```powershell
cd api
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
# set ELARAMED_API_KEY in the environment (the app refuses to start without it)
uvicorn main:app --reload   # http://localhost:8000, GET /health to check
```

Or with Docker: `docker build -t elaramed-api api/` then run it passing
`ELARAMED_API_KEY` (and optionally `ALLOWED_ORIGINS`).

**Supabase**

1. Create/select a Supabase project.
2. Apply `supabase/migrations/*.sql` in order (see section 3 for the warning
   about migration 002).
3. Deploy the functions: `supabase functions deploy elaramed-chat` and
   `supabase functions deploy elaramed-predict`.
4. Set the secrets listed in `supabase/.env.example` (names only).

**Data science notebooks**

Run in order from `data-science/notebooks/`: `scraping.ipynb`,
`cleaning.ipynb`, `EDA.ipynb`, `ML.ipynb`. Known breakages before you start:
`ML.ipynb` writes models to `../../backend/models/` (that folder does not
exist; the real one is `api/models/`), and `EDA.ipynb`/`ML.ipynb` silently
generate simulated data when `../data/dataset_unifie.csv` is missing — which
is always, because no notebook creates that file (section 6, issues 4–5).

---

## 3. Database and authentication

Everything in this section describes the SQL migrations and the code as
written. Where the code and the migrations disagree, both are stated.

### 3.1 Tables (migration `20260703120213_001_elaramed_schema.sql`)

| Table | Columns | Purpose (as commented in SQL) |
|---|---|---|
| `chat_sessions` | `id` uuid PK, `created_at`, `title` | One chat conversation |
| `chat_messages` | `id` uuid PK, `session_id` FK → `chat_sessions` (ON DELETE CASCADE), `role` (`user`/`assistant`, checked), `content`, `created_at` | Messages of a session |
| `symptom_predictions` | `id` uuid PK, `symptoms` jsonb, `predicted_specialty`, `confidence_score` decimal(5,4), `top_alternatives` jsonb, `related_diseases` jsonb, `created_at` | Stored prediction results |
| `mri_analyses` | `id` uuid PK, `image_filename`, `predicted_class`, `confidence_score` decimal(5,4), `disclaimer`, `created_at` | Stored MRI results |

Indexes exist on `chat_messages.session_id`, and on `created_at` of
`chat_messages`, `symptom_predictions`, and `mri_analyses`.

### 3.2 Relationships

- `chat_messages.session_id` → `chat_sessions.id`, cascade delete.
- Migration `20261209211500_002_rls_hardening.sql` adds `user_id` (uuid,
  `DEFAULT auth.uid()`, FK → `auth.users`) to all four tables, with an index
  on each `user_id`. It refuses to run if any of the four tables already
  contains rows.

### 3.3 Roles and row-level security (RLS)

Migration 001 (permissive):

- RLS enabled on all tables.
- Policies grant `anon` and `authenticated` full read/write (`USING (true)`)
  on all tables, except `chat_messages` has no UPDATE policy and
  `symptom_predictions`/`mri_analyses` have no UPDATE/DELETE policies.
- The SQL comment says this is deliberate: "single-tenant app, no sign-in
  required".

Migration 002 (hardening):

- Revokes all privileges from `anon`; grants all four operations to
  `authenticated` only.
- Every policy restricts rows to `user_id = auth.uid()`; `chat_messages`
  policies additionally require that the parent session belongs to the user.
- **Consequence:** the current frontend authenticates as `anon` only, so
  after migration 002 the app could not read or write any of these tables.
  No sign-in UI exists to become `authenticated`.

### 3.4 Authentication flow

- **Implemented:** the browser calls Edge Functions with the public anon key
  (`NEXT_PUBLIC_SUPABASE_ANON_KEY`). The FastAPI service is protected by a
  shared secret header (`X-API-Key` = `ELARAMED_API_KEY`), compared with
  `secrets.compare_digest`. Only the Edge Function knows this key.
- **Not implemented:** user accounts, sign-in/sign-up UI, session handling.
  `frontend/lib/supabase.ts` defines a typed client and table interfaces,
  but nothing in the UI imports it. A `sessionId` state variable exists in
  `page.tsx` and is never used.
- **Not implemented:** any code (frontend or Edge Functions) inserting into
  the four tables. The schema is currently dead weight.

### 3.5 File storage

None. No storage bucket is defined in the migrations, and uploaded MRI
images are read in memory by the Edge Function and discarded. The frontend
keeps only a local preview (`FileReader` data URL).

---

## 4. Feature deep-dives

Status legend: **Done** = implemented in code as described ·
**Partial** = implemented with material gaps · **Planned** = product target,
not in the code (checked: no matching code, routes, tables, or assets).

### 4.1 3D body and region IDs — Partial

- **Files:** `frontend/components/ui/BodyViewer.tsx`,
  `frontend/lib/zones.ts`, `frontend/app/page.tsx` (state only).
- **What exists today:** one generic body built from primitive Three.js
  shapes (no `.glb` files anywhere in the repo). Each mesh is named with a
  body-zone ID and is clickable (drag-vs-click is distinguished by pointer
  distance). A layer switch (`Os` / `Muscles` / `Nerfs` — bone / muscle /
  nerve) recolours the same geometry; it does not swap anatomy. Chips exist
  for the three multi-zone values, plus a dropdown with all 16 zones
  (fallback when WebGL is unavailable). Hover shows the French label.
- **Inputs:** pointer clicks / chip / dropdown selection.
  **Outputs:** a `BodyZone | null` state in `page.tsx`.
- **Region IDs** (exact API values, `frontend/lib/zones.ts` ==
  `api/models/zone_columns.joblib` with the `zone_` prefix removed):

  | ID | French label in UI | ID | French label in UI |
  |---|---|---|---|
  | `head` | Tête | `pelvis` | Bassin |
  | `cervical` | Nuque (cervicales) | `hip` | Hanche |
  | `shoulder` | Épaule | `knee` | Genou |
  | `upper limb` | Bras / avant-bras | `lower limb` | Cuisse / jambe |
  | `wrist` | Poignet / main | `ankle` | Cheville / pied |
  | `thoracic` | Haut du dos (thoracique) | `spine` | Colonne entière* |
  | `lumbar` | Bas du dos (lombaires) | `trunk` | Tronc* |
  | `sacral` | Sacrum | `whole body` | Tout le corps* |

  \* Multi-zone chips; they highlight several meshes at once
  (`ZONE_COVERAGE` in `zones.ts`).
- **Limitations:** the selected zone is never sent to the prediction API
  (section 2.2). No male/female/child bodies, no `.glb` assets, no separate
  general/nervous/muscle anatomy — all **Planned**.
- **3D model licensing:** not applicable today (procedural primitives written
  in code). For planned `.glb` files, licences must be recorded before use
  (section 5.4).

### 4.2 Symptom consultation — Partial (real path broken)

- **Files:** `frontend/app/page.tsx` (symptoms tab),
  `supabase/functions/elaramed-predict/index.ts`,
  `api/main.py`, `api/tests/test_api.py`.
- **Inputs (UI):** multi-select from 15 hardcoded symptoms (French labels,
  e.g. "Douleur articulaire"), free-text search filter over that list, and
  the unused body-zone picker. There are no fields for age, pain intensity,
  severity, duration, or free-text symptom description.
- **Intended flow:** UI → `elaramed-predict` → `POST /predict-symptoms`
  with `{ symptoms, body_zone, age, pain, severity }` → `{ specialty, top3 }`.
- **Actual flow:** fails at step 3 of section 2.2 (`body_zone: "unknown"`),
  then the UI substitutes a random specialty, random confidence, random
  alternatives, and three hardcoded "rare diseases" (Duchenne muscular
  dystrophy, congenital arthrogryposis, osteogenesis imperfecta).
- **Secondary mismatch:** the UI sends French symptom labels; the API and
  its TF-IDF expect English HPO-style terms (the API test uses
  `"joint pain"`, `"stiffness"`). Unknown terms produce no text features
  (only the symptom count is used numerically), per `api/README.md`.
- **Limitations:** no possible-causes list from a medical knowledge base
  (the Edge Function returns `diseases: []` with a TODO); no urgency
  assessment; the displayed confidence in fallback mode is random.
  Free-text symptom entry, picking a suggested cause, and possible-cause
  explanations are **Planned**.

### 4.3 Emergency red flags — Partial (chat text only)

- **Files:** `supabase/functions/elaramed-chat/index.ts` (system prompt rule
  5 and keyword fallback), `frontend/app/page.tsx` (chat disclaimer alert).
- **What exists:** the chatbot prompt instructs the model to advise calling
  emergency services for severe symptoms (breathing difficulty, chest pain,
  loss of consciousness). A keyword fallback triggers on "urgence", "grave",
  or "15". The UI shows a disclaimer mentioning calling 15 (SAMU).
- **Limitations:** there is no structured red-flag screening (no symptom
  checklist, no escalation logic outside the chat), and "15 (SAMU)" is the
  French number/framing. The correct emergency number and wording for
  Morocco must be confirmed before any real use (sections 7 and 8). A real
  red-flag flow is **Planned**.

### 4.4 AI chat assistant — Done (as a chat; scope is narrow)

- **Files:** `frontend/app/page.tsx` (chat tab),
  `supabase/functions/elaramed-chat/index.ts`.
- **Inputs:** the conversation history; optionally the current prediction
  object, injected as context only when there are ≤ 2 messages (the code
  reads `prediction.symptoms`, which the prediction response never
  contains, so it falls back to "non specifies").
- **Outputs:** `{ response: string }`. When `ANTHROPIC_API_KEY` is set, the
  Edge Function calls `claude-sonnet-4-20250514` with a French system prompt
  that forbids definitive diagnosis, dosages, and 100%-certainty claims,
  and requires recommending a health professional. Without a key (or on API
  error) it returns canned keyword-based French answers.
- **Limitations:** French only; answers are not grounded in the Orphanet
  dataset (no retrieval); the request includes the header
  `anthropic-dangerous-direct-browser-access: 'true'` although the call is
  server-side — unnecessary and worth removing (section 6).
- Quick-action buttons in the UI only prefill the input box.

### 4.5 X-ray / image analysis — Planned (pneumonia); MRI placeholder exists

- **Files:** `frontend/app/page.tsx` (MRI tab),
  `supabase/functions/elaramed-predict/index.ts` (`analyzeMRI`),
  `api/main.py` (`POST /predict-mri` → HTTP 501).
- **What exists:** drag-and-drop or click upload of an image (client checks
  `image/*`), local preview, multipart POST to `elaramed-predict`. The Edge
  Function ignores the image content and returns a random class
  ("Pas de tumeur detectée" / "Tumeur possible" / "Anomalie suspecte") with
  random confidence. On any failure the frontend shows its own random
  result. The FastAPI endpoint is never called and returns 501 by design.
- **Plain-language explanation of findings (pneumonia target):** not
  implemented.
- **Pneumonia check on chest X-rays:** **Planned** — no code, dataset, model,
  or route for X-rays exists. Do not present the MRI placeholder as a working
  analysis.

### 4.6 Doctor finder — Planned

No code, table, route, geolocation, or directory data exists. The header
badges and copy mention orientation toward a specialty only. Finding nearby
doctors is **Planned**.

### 4.7 Data-science pipeline — Partial

- **Files:** `data-science/notebooks/{scraping,cleaning,EDA,ML}.ipynb`,
  `data-science/data/`, `data-science/figures/`, `data-science/README.md`.
- **Scraping (real data):** parses the local Orphadata XML
  (`data/raw/orphadata_phenotypes.xml`, from `en_product4.xml`) with
  `ElementTree`, filters disorders by musculoskeletal/neurological keywords,
  and queries the WHO Global Health Observatory API. Recorded notebook
  output: 4,357 disorders found, 1,677 kept; 48 WHO indicators; 120 WHO
  statistics rows. On disk today: `data_orphanet.csv` (1,606 rows + header),
  `data_who_indicateurs.csv` (48), `data_who_stats.csv` (240). The
  `*-v2.csv` files are alternate extracts, unused by notebooks
  (`data-science/data/README.md`).
- **Cleaning:** reads `data_orphanet.csv` (1,677 × 6 recorded output),
  checks columns/missing values. It does **not** write the
  `dataset_unifie.csv` that the next notebooks expect.
- **EDA and ML:** look for `../data/dataset_unifie.csv`; since it does not
  exist and is never created, both notebooks generate a **simulated**
  1,580-row dataset (recorded in their outputs: "⚠️ dataset_unifie.csv absent
  — génération simulation..."). Figures in `figures/` come largely from this
  simulated data (one heatmap is explicitly random Dirichlet data).
- **CI (`blank.yml`)** executes all four notebooks on pushes to `main` —
  which means CI exercises the simulated path, and `ML.ipynb`'s export step
  targets a non-existent `backend/models/` folder (section 6).

### 4.8 ML models — Partial

- **Files:** `data-science/notebooks/ML.ipynb`, `api/models/*.joblib`,
  `api/main.py`.
- **Features (320):** TF-IDF over HPO symptom terms (300 features,
  n-grams 1–2) + one-hot body zone (16) + 4 normalised numerics
  (`num_symptoms_clean`, `severity_score`, `age_onset`, `pain_intensity`),
  in that order — mirrored exactly in `api/main.py`.
- **Models compared in the notebook:** Random Forest, Complement Naive
  Bayes, KNN (cosine), XGBoost. Recorded test metrics (on the simulated
  split, 1,264 train / 316 test): KNN F1-weighted 1.0000, Random Forest
  0.9968, Naive Bayes 0.9968, XGBoost 0.9904. **These numbers describe a
  synthetic, by-construction separable dataset. They are not evidence of
  performance on real patients and must not be quoted as diagnostic
  accuracy.**
- **Served model:** `best_model.joblib` is a `KNeighborsClassifier` over 5
  classes (Médecine générale, Neurochirurgie, Neurologie, Orthopédie,
  Rhumatologie). `xgboost_model.joblib` has the identical size and type and
  is not loaded by the API — likely a mislabelled copy (section 6).
- **Training ranges** (`numeric_ranges.joblib`): symptoms 1–9, severity
  0–4, age 5–85, pain 1–10. The API accepts wider ranges for age (0–120),
  pain (0–10), and symptom count (1–30); values outside the training range
  are extrapolated, not rejected (except severity, which is bounded by the
  training range and returns 422 outside it). See `api/README.md`.
- **Limitations:** trained on simulated data; English-only TF-IDF vocabulary
  while the UI sends French; KNN probabilities on synthetic data are not
  calibrated clinical confidences.

---

## 5. Reference

### 5.1 API endpoints

**Supabase Edge Functions** (called by the browser with the anon key):

| Endpoint | Method | Input | Output today |
|---|---|---|---|
| `/functions/v1/elaramed-predict` | POST JSON `{action:"symptoms", symptoms:[...]}` | symptom labels | Reformatted prediction `{specialty, confidence, alternatives, diseases: [], disclaimer}` — or an error, which the UI replaces with random data |
| `/functions/v1/elaramed-predict` | POST multipart (`image`) | an image file | Random MRI class + confidence + disclaimer (placeholder) |
| `/functions/v1/elaramed-chat` | POST `{messages:[{role,content}], prediction?}` | chat history | `{response}` from Claude or French canned fallback |

**FastAPI service** (`api/main.py`; prediction routes require header
`X-API-Key`):

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/health` | GET | none | `{"status":"ok","model_type":...}` |
| `/predict-symptoms` | POST | `X-API-Key` | Body: `symptoms` (1–30 strings), `body_zone` (one of the 16 IDs), `age` 0–120, `pain` 0–10, `severity` 0–4. Returns `{specialty, top3:[{specialty, probability}]}` |
| `/predict-mri` | POST | `X-API-Key` | Always HTTP 501 "Module en développement." |

Errors: 401 invalid/missing key; 422 validation (empty/>30 symptoms, invalid
zone, out-of-range numbers); 500 generic `{"detail":"Internal server error"}`
(no traceback leaked).

### 5.2 Environment variables (names only — never commit values)

| Variable | Used by | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | frontend | Supabase project URL (public) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | frontend | Supabase anon key (public by design) |
| `ELARAMED_API_KEY` | api, supabase secrets | Shared secret between Edge Function and FastAPI; API refuses to start without it |
| `ELARAMED_API_URL` | supabase secrets | Base URL of the FastAPI service |
| `ALLOWED_ORIGINS` | api | Comma-separated browser origins allowed by CORS |
| `ANTHROPIC_API_KEY` | supabase secrets | Claude API key for the chat function |
| `ALLOWED_ORIGIN` | supabase secrets | Single origin allowed by Edge Function CORS (default `http://localhost:3000`) |

No hardcoded real keys were found in the repository during this audit (only
a placeholder example string in `api/README.md`). All secrets are read from
the environment / Supabase secrets.

### 5.3 Scripts

| Where | Command | What it does |
|---|---|---|
| `frontend/` | `npm run dev` | Next.js dev server |
| `frontend/` | `npm run build` / `npm run start` | Production build / serve |
| `frontend/` | `npm run lint` | `next lint` (builds ignore ESLint — `next.config.js`) |
| `frontend/` | `npm run typecheck` | `tsc --noEmit` |
| `api/` | `uvicorn main:app --reload` | Run the API (after setting `ELARAMED_API_KEY`) |
| `api/` | `python -m pytest tests/test_api.py` | API test suite (needs `requirements-dev.txt`: pytest, httpx) |
| `data-science/notebooks/` | run in order | scraping → cleaning → EDA → ML (see section 4.7 warnings) |
| CI | GitHub Actions on `main` | Executes the 4 notebooks, uploads `figures/fig_*.png` |

### 5.4 Data sources, datasets, and licences

| Source | Used for | Licence status in repo |
|---|---|---|
| Orphadata `en_product4.xml` (Orphanet) | Rare-disease phenotypes → `data_orphanet.csv` | **To verify** — no licence file or terms note in the repo |
| WHO Global Health Observatory API | Indicator list + statistics CSVs | **To verify** — same |
| Simulated dataset generated inside EDA/ML notebooks | Current model training + figures | Generated by the project code; not real patient data |
| 3D bodies | Today: procedural primitives in code (no licence needed). Planned `.glb` files: male/female/child × general/nervous/muscle views | **Planned** — licence of each future model file must be recorded before use |

There is **no `LICENSE` file** for the project code itself at the time of
writing. Project licence: open question (section 8).

### 5.5 Glossary

| Term | Meaning here |
|---|---|
| HPO | Human Phenotype Ontology — standard symptom terms (English) used by the model |
| Orphacode / ORPHA | Orphanet identifier for a rare disease |
| Orphadata | Orphanet's downloadable datasets (XML/CSV) |
| TF-IDF | Text vectorisation turning symptom words into model features |
| Specialty | The medical specialty the model ranks first (among its 5 classes) |
| Red flag | A symptom/sign combination that should trigger urgent care advice |
| Edge Function | Supabase-hosted serverless function (Deno) |
| RLS | Postgres row-level security policies |
| KNN | k-nearest neighbours classifier — the currently served model |

---

## 6. Inconsistencies worth fixing

Severity: **High** = feature cannot work or user sees false information ·
**Medium** = broken workflow or misleading claim · **Low** = hygiene.

| # | Issue | Location | Severity | Suggested fix |
|---|---|---|---|---|
| 1 | Real prediction never succeeds: Edge Function sends `body_zone: "unknown"`, `age: 40`, `pain: 5`, `severity: 1` hardcoded; the API rejects `"unknown"` with 422 | `supabase/functions/elaramed-predict/index.ts:25-31` | High | Send the zone selected in the UI; add age/pain/severity fields; validate against the 16 zone IDs |
| 2 | On any prediction failure the UI silently shows random specialty/confidence/diseases, indistinguishable from a real result | `frontend/app/page.tsx` (`handleSymptomPrediction` catch block, simulated fallback) | High | Show an error state; never fabricate medical output. Remove the random fallback |
| 3 | Language mismatch: UI sends French symptom labels; TF-IDF vocabulary and API examples are English HPO terms | `frontend/app/page.tsx` (`HPO_SYMPTOMS`) vs `api/main.py`, `api/tests/test_api.py` | High | Store one canonical (English HPO) term per symptom and send that; localise display labels separately |
| 4 | `ML.ipynb` exports models to `../../backend/models/` — folder does not exist (real path: `api/models/`) | `data-science/notebooks/ML.ipynb` (dump cells) | Medium | Fix paths to `../../api/models/`; fail loudly if the folder is missing |
| 5 | No notebook creates `dataset_unifie.csv`; EDA/ML therefore train and evaluate on simulated data, and figures/metrics based on it can be mistaken for real-data results | `data-science/notebooks/{cleaning,EDA,ML}.ipynb` | High | Build the unified real dataset in cleaning (or rename/split notebooks); make simulated fallback explicit or remove it; re-train before any claim |
| 6 | MRI tab returns random classes end-to-end; FastAPI `/predict-mri` is a 501 that is never called; copy in the UI implies a CNN analysis | `elaramed-predict/index.ts` (`analyzeMRI`), `frontend/app/page.tsx` (MRI tab), `api/main.py` | High | Label the tab clearly as a non-functional placeholder, or remove it until a real model exists. Never display random medical classes |
| 7 | Specialty lists disagree: model has 5 classes (incl. Neurochirurgie, Médecine générale); UI fallback list has 6 different ones (incl. Pédiatrie, Génétique) that the model can never output; badges claim "6 spécialités" | `api/models/label_encoder.joblib` vs `frontend/app/page.tsx` (`SPECIALTIES`, hero badges) | Medium | Derive UI lists from the model's classes; fix the badges |
| 8 | CI runs only the notebooks (on `main`); no `pytest`, lint, typecheck, or build; workflow file still contains the commented GitHub template; repo branch is `master` with no commits yet, so the workflow would not trigger | `.github/workflows/blank.yml` | Medium | Add jobs: API tests, frontend typecheck/lint/build; remove template comments; align default branch name |
| 9 | Migration 002 revokes `anon` and requires authenticated users, but the app has no sign-in and uses only the anon key; also no code reads/writes the tables at all | `supabase/migrations/20261209211500_002_rls_hardening.sql`, `frontend/lib/supabase.ts` (unused) | Medium | Decide: implement auth + persistence, or keep migration 001 policies and drop 002. Remove or use `lib/supabase.ts` |
| 10 | `xgboost_model.joblib` is byte-size- and type-identical to `best_model.joblib` (both KNN) and is loaded by nothing | `api/models/` | Low | Re-export the real XGBoost model or delete the duplicate; document which model is served (`api/README.md` already notes the active model is KNN) |
| 11 | Chat calls Claude with `anthropic-dangerous-direct-browser-access: 'true'` from the server — unnecessary flag widening key exposure assumptions | `supabase/functions/elaramed-chat/index.ts` | Low | Remove the header; keep the key server-side only |
| 12 | Predict Edge Function contains ~170 lines of commented-out old implementation | `supabase/functions/elaramed-predict/index.ts` (from line 140) | Low | Delete dead code (version control is the archive) |
| 13 | Lint is ignored during production builds (`ignoreDuringBuilds: true`); current lint state is clean except one `<img>` warning, so builds hide future regressions | `frontend/next.config.js`, `frontend/app/page.tsx:618` | Low | Remove the ignore flag; replace `<img>` with `next/image` or justify |
| 14 | Docs disagree with code: `frontend/README.md` links to two external repos that no longer match this monorepo; `data-science/README.md` says "6 spécialités" then lists 5, and describes simulated EDA data as if real; `docs/architecture/` diagram shows only the data-science pipeline, not the app | `frontend/README.md`, `data-science/README.md`, `docs/architecture/` | Medium | Update or replace the sub-READMEs; redraw the architecture diagram to include frontend/API/Supabase |
| 15 | Emergency number/framing is French ("15 (SAMU)") while the target users are patients in Morocco; no Morocco-specific emergency guidance exists | `elaramed-chat/index.ts`, `frontend/app/page.tsx` | High (for real use) | Confirm the correct Moroccan emergency numbers and wording with a local professional before any real deployment |
| 16 | No hardcoded secrets found (positive check); however `.env.example` files contain encoding-corrupted French comments (mojibake) in `frontend/` and `supabase/` examples | `frontend/.env.example`, `supabase/.env.example` | Low | Re-save as UTF-8; keep the real keys only in secret stores |
| 17 | No Node/Prisma duplicate backend exists (positive check): the only backends are Supabase Edge Functions and FastAPI. The risk is the reverse — logic is split across browser, Edge Functions, and FastAPI with no shared contract types | whole repo | — | Add a shared request/response contract (types or schema) used by UI, Edge Functions, and API tests |
| 18 | The 46 MB raw Orphadata XML in `data/raw/` is not gitignored (`data-science/.gitignore` is empty), so the first commit will be very large | `data-science/.gitignore`, `data-science/data/raw/` | Low | Gitignore the raw XML (re-downloadable) or use Git LFS |

---

## 7. Deployment readiness for real patients

This is a checklist, not legal advice. Items marked **To verify** must be
confirmed with qualified Moroccan legal and clinical professionals before
offering the service to real patients. Nothing legal below is a settled
conclusion.

### 7.1 Legal and regulatory

| Item | Status |
|---|---|
| Personal-data protection compliance under Morocco Law 09-08 (data protection) | **Missing** — analysis required |
| CNDP authorisation/declaration for processing health data | **To verify** with counsel |
| Rules for transferring health data abroad (e.g., to Claude/Anthropic or non-Morocco hosting) | **To verify** — the chat currently sends user text to a foreign API; hosting regions of Supabase/Netlify projects also matter |
| Medical-device status under Law 84-12 (AMMPS) — whether symptom/orientation software counts as a medical device and what registration it would need | **To verify** with counsel / regulator |
| Informed consent flow for processing health data | **Missing** |
| Terms of use and privacy policy (public pages) | **Missing** |
| Rules for minors (age limits, parental consent) | **Missing** — target users include all ages; child use needs explicit rules |
| Clarity that the tool does not diagnose (disclaimers exist in UI/chat, but legal wording needs review) | **To verify** |

### 7.2 Clinical safety

| Item | Status |
|---|---|
| Disclaimers shown ("pedagogical tool, not a diagnosis") | **Done** (in UI and chat prompt) — wording to be legally reviewed |
| Red-flag escalation to emergency care | **Partial** — chat prompt text + keyword fallback only; French number (15/SAMU), needs Morocco confirmation and structured screening |
| Child and pregnancy specific rules | **Missing** |
| Review of outputs/prompts by a qualified clinician | **Missing** |
| Evaluation on real test cases with measured results | **Missing** — current metrics are on simulated data (section 4.8) |
| Known-failure documentation (e.g., out-of-vocabulary symptoms, out-of-range ages) | **Partial** — described in `api/README.md`; not shown to users |
| Removal of random/fake medical outputs (prediction fallback, MRI placeholder) | **Missing** — current High-severity blockers (section 6, issues 2 and 6) |

### 7.3 Security

| Item | Status |
|---|---|
| Secrets via environment / Supabase secrets; no hardcoded keys found | **Done** |
| Key rotation procedure for `ELARAMED_API_KEY`, `ANTHROPIC_API_KEY`, anon key | **Missing** |
| Encryption in transit (HTTPS) | **To verify** per deployed host |
| Access control (RLS per user) | **Partial** — migration 002 written but incompatible with the current anon-only app (section 3.3) |
| Rate limiting / abuse protection on Edge Functions and API | **Missing** |
| Audit logs of predictions and chat usage | **Missing** (tables exist, unused) |
| Data-deletion mechanism for users | **Missing** |
| Remove unnecessary `anthropic-dangerous-direct-browser-access` header | **Missing** (section 6, issue 11) |

### 7.4 Operations

| Item | Status |
|---|---|
| Hosting decisions and data location (frontend, API, Supabase, Claude) | **To verify** — config exists (Netlify, Dockerfile) but no production deployment is documented in-repo |
| Separate staging and production environments | **Missing** |
| CI/CD beyond notebook execution | **Missing** (section 6, issue 8) |
| Automated tests in CI (API pytest; frontend typecheck/lint/build) | **Missing** (tests exist locally for the API) |
| Monitoring / alerting (uptime, error rates) | **Missing** |
| Backups and restore procedure for the database | **Missing** |
| Incident response plan (including wrong medical output) | **Missing** |
| Version control hygiene (first commit; branch alignment with CI) | **Missing** — repo currently has no commits |

---

## 8. Open questions

These could not be determined from the repository. They are listed instead
of guessed.

1. What is the correct emergency number and exact wording for Morocco, to
   replace "15 (SAMU)"? Who validates the red-flag list clinically?
2. Is there a licence intended for the codebase itself (no `LICENSE` file
   exists today)?
3. What are the licence/terms for reusing Orphadata and WHO GHO data in a
   public product?
4. For the planned `.glb` bodies (male/female/child × general/nervous/
   muscle): where will the files come from, and what is each file's licence?
5. Which real dataset should replace the simulated one — should
   `cleaning.ipynb` produce `dataset_unifie.csv` from the Orphanet extract,
   and how will specialty/zone/age/pain/severity labels be derived for real
   rows?
6. Is `xgboost_model.joblib` a mislabelled copy of the KNN model, and which
   model should actually be served?
7. Should user accounts and persistence be built (making migration 002 and
   `frontend/lib/supabase.ts` meaningful), or is the app intentionally
   stateless/anonymous? If accounts: what is the sign-in method?
8. Where is the FastAPI service hosted in production, and in which region?
   Same question for the Supabase and Netlify projects (data-location duties,
   section 7.1).
9. Does the pneumonia X-ray feature have a chosen dataset (with licence),
   model, and evaluation plan? Nothing exists in the repo today.
10. For the doctor finder (planned): what is the data source for doctors in
    Morocco, and how will location permission and accuracy be handled?
11. The target UI language is English-first, but all current UI text, chat
    prompts, and medical copy are French. Is French being kept for a first
    release, or is translation planned before any real users?
12. `frontend/README.md` links to two separate GitHub repositories
    (`elaraMed`, `elaraMed-api`). Are those archived, and is this repository
    now the single source of truth?
13. What measured accuracy, if any, exists on real (non-simulated) cases?
    None was found during this audit.

---

*Last audit basis: full repository read (frontend, API, Supabase functions
and migrations, notebooks, CI workflow, configs, env examples) plus running
`npm run typecheck` and `npm run lint` in `frontend/`. No code was changed
for this document except this README.*
