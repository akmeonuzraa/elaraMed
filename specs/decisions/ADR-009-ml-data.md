# ADR-009: ML data — no claims from simulated data

- **Status:** Accepted
- **Context:** `EDA.ipynb`/`ML.ipynb` fall back to a simulated 1,580-row
  dataset because `dataset_unifie.csv` is never produced; the served KNN
  model and its ~1.0 notebook metrics come from that synthetic data.
  `ML.ipynb` also exports to a non-existent `../../backend/models/` path.
- **Decision:** Simulated-data results are engineering artefacts only —
  never quoted as accuracy. Build the real unified dataset (Phase 1),
  retrain, and evaluate on clinician-labelled real cases before any
  performance claim (`SAF-HAZ-004`). Fix the export path; remove the
  duplicate `xgboost_model.joblib` or re-export it correctly.
- **Consequences:** Until then, prediction stays labelled experimental /
  hidden from real patients per `01-safety.md` §8.
