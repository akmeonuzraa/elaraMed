# ADR-008: 3D bodies — licensed `.glb` (open-anatomy-3d), procedural fallback

- **Status:** Accepted (Phase 3 prep implemented 2026-12)
- **Context:** The viewer originally built one generic body from Three.js
  primitives; layers only recoloured it. Target: male, female, and child
  bodies as `.glb`, each with general, nervous-system, and muscle views
  (`features/body-3d.md`).
- **Decision:** Use the `open-anatomy-3d` package (v0.1.0 models CC BY 4.0:
  BodyParts3D/DBCLS + HuBMAP organs + MakeHuman CC0 skin; code MIT) via
  `open-anatomy-3d-react` (v0.1.1). Views map to its systems: general =
  skin+skeleton, nervous = nerves+organs, muscle = muscles. Catalog keys
  map to the 16 zones in `frontend/lib/bodyMapping.ts` (verified against
  the installed catalog by `frontend/body-mapping.test.mjs`). The CC BY
  attribution string is displayed in the viewer footer. The procedural
  body remains as fallback (no WebGL / load failure / child).
- **Consequences:** No licensed child `.glb` was found in this pass — the
  child body still uses the procedural fallback with an honest notice;
  sourcing a licensed child model remains open. The male/female `.glb`
  files are self-hosted under `frontend/public/models/` (with the
  upstream `ATTRIBUTION.md`) and loaded via the `url` prop, so the viewer
  has no CDN dependency at runtime.
