# Feature: 3D body picker

**Status: Partial** · Spec refs: `01-safety.md` §3.5/§5, `03-architecture.md` C2, `04-data-model.md` §6
**Data:** `specs/data/body-regions.json` · **Decision:** ADR-008

## Goal

Let the patient show *where* it hurts by clicking a 3D body, instead of
having to name a medical zone. Works for male, female, and child bodies,
each with general, nervous-system, and muscle views.

## User stories

- As a patient, I click the painful area so I don't need medical vocabulary.
- As a parent, I pick the area on the child body to describe my child's pain.
- As a user on a phone without WebGL, I use a plain list and still complete
  the journey.
- As a user with low vision, I can use the dropdown list with large labels.

## Flow

1. Choose body: Male / Female / Child (Planned; today one generic body).
2. Choose view: General / Nervous / Muscle (today: bone/muscle/nerve colours
   of the same shapes).
3. Click a region, a multi-zone chip (`spine`, `trunk`, `whole body`), or
   the dropdown. Clicking the active region again clears it.
4. Region ID(s) pass to the consultation (`features/consultation.md`).
5. If WebGL is unavailable, the dropdown remains (today's behaviour, kept).

## Inputs and outputs

- **Inputs:** pointer/touch clicks, chips, dropdown; body-type and view
  selectors (Planned).
- **Outputs:** one `BodyZone` ID from `frontend/lib/zones.ts` (16 values)
  today; in target, one region entry ID from `specs/data/body-regions.json`
  (body × view × zone).

## API and data used

- None directly (pure frontend today). Region catalogue is reference data;
  the consultation API receives the zone ID, validated against the 16 API
  zones (target: against `body-regions.json` `zone_id` mapping).

## Error and safety cases

- No WebGL → dropdown fallback with a plain message (exists today).
- `.glb` load failure (Planned) → dropdown fallback + report; never block
  the journey.
- Child body selected → consultation applies `RF-CHILD-*` screening
  (`01-safety.md` §5.1).
- Region unmapped to a valid API zone → treat as "no zone selected" and say
  so; never invent a zone (today's hardcoded `"unknown"` must go,
  `SAF-HAZ-001`).

## Acceptance criteria

- [ ] All 16 zone IDs selectable by click, chip (multi-zones), and dropdown.
- [ ] Selected zone is transmitted to the consultation API (verified by
      end-to-end test — fails today).
- [ ] Male/female/child `.glb` bodies with general/nervous/muscle views
      loaded from licensed files; every mesh name in `body-regions.json`
      exists in the files (Planned).
- [ ] Keyboard/screen-reader path to the same selection.
- [ ] Works on a mid-range Android phone; fallback message on no-WebGL.

## Limitations / open items

- Procedural body today is schematic (spheres/capsules), labelled by zone
  names only — acceptable for the picker, not anatomy education.
- `.glb` source and licences: Open question (ADR-008).
