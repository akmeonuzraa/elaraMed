# ADR-002: Self-hosted Supabase on Oracle Cloud Casablanca (Docker Compose)

- **Status:** Proposed — under consideration, not decided
- **Context:** Data residency in Morocco matters for health data
  (`02-privacy-legal.md` §4). Hosted Supabase region is outside that frame.
- **Proposal:** Run Supabase via Docker Compose on Oracle Cloud
  (Casablanca region — tenancy region to verify), same deployment shape
  for staging/production.
- **Consequences if adopted:** Developer operates upgrades, backups,
  monitoring (`03-architecture.md` §7–8) — real workload for one person.
  Revisit after counsel input and an operations-cost estimate.
