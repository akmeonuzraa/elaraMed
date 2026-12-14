# ADR-001: Core stack — Next.js, FastAPI, Supabase

- **Status:** Accepted (already in code)
- **Context:** One developer; needs a web UI, a Python ML service, a
  database, auth-ready backend, and serverless glue functions.
- **Decision:** Next.js 13.5.1/React 18 frontend; FastAPI (Python) for ML;
  Supabase (Postgres + Edge Functions) for data and backend functions.
  Versions pinned in `frontend/package.json` and `api/requirements.txt`.
- **Consequences:** Browser never holds the ML secret (Edge Functions call
  FastAPI with `X-API-Key`). Two runtimes to operate (Node/Deno + Python).
  See `03-architecture.md`.
