# ADR-008: 3D bodies — procedural now, licensed `.glb` planned

- **Status:** Accepted
- **Context:** The current viewer builds one generic body from Three.js
  primitives (`frontend/components/ui/BodyViewer.tsx`); layers only
  recolour it. Target: male, female, and child bodies as `.glb`, each with
  general, nervous-system, and muscle views (`features/body-3d.md`).
- **Decision:** Keep the procedural picker as the working fallback; source
  `.glb` files only with recorded licences; region catalogue
  (`specs/data/body-regions.json`) is the stable contract — mesh names in
  files must match it before a body ships.
- **Consequences:** Body sourcing/licensing is on the roadmap critical
  path (Phase 3); no anatomy claims are made for the procedural body.
