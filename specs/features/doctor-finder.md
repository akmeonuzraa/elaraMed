# Feature: Doctor finder

**Status: Planned** (no code, table, or data source exists) · Spec refs: `04-data-model.md` §3, `00-vision.md` §5
**Depends on:** consultation (suggested specialty), auth/consent for location (ADR-007)

## Goal

After orientation, show nearby doctors of the suggested specialty in
Morocco, so the patient can act on the advice without a second search.

## User stories

- As a patient, after a consultation I see doctors of the suggested
  specialty near me, with phone/address.
- As a patient without location permission, I can type my city instead.
- As a parent, I find a pediatric specialist for my child.

## Flow

1. Consultation suggests a specialty (or user picks one manually).
2. App asks for rough location: device location **with consent**, or city
   typed by the user. Refusal never blocks the rest of the app.
3. Search directory by specialty + distance/city; show list with name,
   specialty, address, phone, distance where known.
4. Each result links out to the doctor's own contact/channel; ElaraMed
   takes no booking position (see `00-vision.md` §5.3 — confirm).

## Inputs and outputs

- **Inputs:** specialty slug, location (coordinates or city), radius,
  language of labels.
- **Outputs:** ranked doctor list (`id`, name, specialty, address, phone,
  distance_km?, source, verified_at). Empty result → plain message +
  specialty advice + emergency numbers stay visible.

## API and data used

- Planned: `GET /doctors?specialty=&lat=&lng=&radius_km=` (Edge Function or
  API route — see `specs/api/openapi.yaml`), directory table `doctors`
  (`04-data-model.md` §3).
- Reference data: `specialties` table (single source of names).

## Error and safety cases

- No doctors found → say so honestly; suggest broadening radius/city;
  never invent doctors, ratings, or availability.
- Stale directory data → show `verified_at`; report-a-listing path.
- Location denied/unavailable → city input; no error wall.
- `U-EMERGENCY` consultations: finder must not delay the emergency
  message — emergency numbers render first (`01-safety.md` §2).
- Location data: precise coordinates are personal data — minimise
  precision stored/sent, retain per `02-privacy-legal.md` §8, consent first.

## Acceptance criteria

- [ ] Licensed/permissioned doctor data source recorded with update process.
- [ ] Search returns only verified doctors of the requested specialty,
      ordered by distance when location given.
- [ ] Works with city-only input and with location refused.
- [ ] No fabricated results; empty states tested.
- [ ] Specialty names match the single `specialties` source (no drift from
      model classes — root `README.md` §6 issue 7).

## Open items

- Directory source, licence, and verification workflow (blocks build).
- Booking: out of scope unless a reviewed decision changes it.
- Display of languages spoken by doctors: only if the source provides it.
