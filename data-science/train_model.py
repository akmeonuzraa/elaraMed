"""Train/evaluate the specialty classifier on the REAL derived dataset.

T-010 (specs/05-roadmap.md Phase 1, ADR-009). Mirrors ML.ipynb's feature
contract exactly ([TF-IDF 300 x (1,2) grams] + zone one-hot + 4 numerics,
order [num_symptoms, severity, age, pain]) so api/main.py needs no change,
but trains on data/dataset_unifie.csv built by build_dataset.py — never on
the notebook's simulated fallback. Pure stdlib + numpy/sklearn (no pandas).

Honesty constraints (ADR-009):
- Labels are DERIVED by documented keyword rules, not clinician labels.
  Metrics measure rule-consistency on held-out diseases, not clinical
  accuracy. This script prints that warning and writes it into the report.
- age_onset / pain_intensity are constants in the derived dataset.

Outputs:
- the 5 artefacts ML.ipynb used to write, to api/models/ (best model by
  test F1-weighted, same selection rule as before) + a genuine
  xgboost_model.joblib (Phase 0 finding: the old file was a KNN copy);
- data-science/model_card.md with measured results and limitations.
"""

import ast
import csv
import time
from collections import Counter
from pathlib import Path

import joblib
import numpy as np
from scipy.sparse import csr_matrix, hstack
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import LabelEncoder
import xgboost as xgb

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
DATA = ROOT / "data" / "dataset_unifie.csv"
MODELS_OUT = REPO / "api" / "models"
CARD_OUT = ROOT / "model_card.md"

NUM_FEATS = ["num_symptoms_clean", "severity_score", "age_onset", "pain_intensity"]


def main():
    with open(DATA, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    texts = [" ".join(ast.literal_eval(r["hpo_clean"])) for r in rows]
    # All 16 API zones are kept even if derivation never emits one (e.g.
    # 'trunk' has no HPO keyword source): the API/UI contract is 16 zones;
    # an all-zero column is harmless and keeps VALID_BODY_ZONES stable.
    ALL_ZONES = ["ankle", "cervical", "head", "hip", "knee", "lower limb",
                 "lumbar", "pelvis", "sacral", "shoulder", "spine", "thoracic",
                 "trunk", "upper limb", "whole body", "wrist"]
    zones_sorted = sorted(set(ALL_ZONES) | {r["body_zone"] for r in rows})
    zone_cols = [f"zone_{z}" for z in zones_sorted]
    zone_idx = {z: i for i, z in enumerate(zones_sorted)}
    X_zone = np.zeros((len(rows), len(zones_sorted)))
    for i, r in enumerate(rows):
        X_zone[i, zone_idx[r["body_zone"]]] = 1.0

    df_num = np.array([[float(r[c]) for c in NUM_FEATS] for r in rows])
    mins, maxs = df_num.min(axis=0), df_num.max(axis=0)
    X_num = (df_num - mins) / (maxs - mins + 1e-9)

    le = LabelEncoder()
    y = le.fit_transform([r["medical_specialty"] for r in rows])

    tfidf = TfidfVectorizer(max_features=300, ngram_range=(1, 2), min_df=2)
    X = hstack([tfidf.fit_transform(texts), csr_matrix(X_zone), csr_matrix(X_num)])
    print(f"X={X.shape} classes={list(le.classes_)} zones={zones_sorted}")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )
    models = {
        "Random Forest": RandomForestClassifier(
            n_estimators=200, min_samples_leaf=2, n_jobs=-1,
            random_state=42, class_weight="balanced"),
        "Naive Bayes (Complement)": ComplementNB(alpha=0.5),
        "KNN": KNeighborsClassifier(
            n_neighbors=7, weights="distance", metric="cosine", n_jobs=-1),
        "XGBoost": xgb.XGBClassifier(
            n_estimators=300, max_depth=6, learning_rate=0.1,
            subsample=0.8, colsample_bytree=0.8,
            eval_metric="mlogloss", random_state=42, n_jobs=-1),
    }

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    results, trained = {}, {}
    for name, model in models.items():
        t0 = time.time()
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        cv = cross_val_score(model, X_train, y_train, cv=skf, scoring="accuracy", n_jobs=-1)
        results[name] = {
            "accuracy": accuracy_score(y_test, y_pred),
            "f1_macro": f1_score(y_test, y_pred, average="macro"),
            "f1_weighted": f1_score(y_test, y_pred, average="weighted"),
            "cv_mean": float(cv.mean()), "cv_std": float(cv.std()),
            "train_time_s": round(time.time() - t0, 2),
            "report": classification_report(y_test, y_pred, target_names=le.classes_, digits=3),
        }
        trained[name] = model
        r = results[name]
        print(f"{name}: acc={r['accuracy']:.4f} f1w={r['f1_weighted']:.4f} "
              f"f1m={r['f1_macro']:.4f} cv={r['cv_mean']:.4f}±{r['cv_std']:.4f}")

    best_name = max(results, key=lambda k: results[k]["f1_weighted"])
    print(f"Best by F1-weighted: {best_name}")

    MODELS_OUT.mkdir(parents=True, exist_ok=True)
    joblib.dump(trained[best_name], MODELS_OUT / "best_model.joblib")
    joblib.dump(tfidf, MODELS_OUT / "tfidf_vectorizer.joblib")
    joblib.dump(le, MODELS_OUT / "label_encoder.joblib")
    joblib.dump(zone_cols, MODELS_OUT / "zone_columns.joblib")
    joblib.dump({"mins": mins, "maxs": maxs, "columns": NUM_FEATS},
                MODELS_OUT / "numeric_ranges.joblib")
    joblib.dump(trained["XGBoost"], MODELS_OUT / "xgboost_model.joblib")

    lines = [
        "# ElaraMed model card (T-010)",
        "",
        "Generated by `data-science/train_model.py` from `data/dataset_unifie.csv`",
        "(built by `data-science/build_dataset.py` from Orphadata `en_product4.xml`, CC-BY-4.0).",
        "",
        "## ⚠️ What these numbers are — and are not",
        "",
        "- Labels (`medical_specialty`) are **derived by documented keyword rules**",
        "  over HPO terms (see `build_dataset.py`), NOT clinician labels.",
        "  age_onset/pain_intensity are constants in this dataset (no source in Orphadata).",
        "- Metrics below therefore measure **consistency with the derivation rules**",
        "  on held-out diseases. They are NOT clinical accuracy and must never be",
        "  presented as such (ADR-009, specs/01-safety.md).",
        "- The served artefact is the best model by test F1-weighted (same rule as ML.ipynb).",
        "",
        f"- Diseases: {len(rows)} · Train/test: {len(y_train)}/{len(y_test)} (80/20 stratified)",
        f"- Classes: {', '.join(le.classes_)}",
        f"- Categories: {dict(Counter(r['anatomical_category'] for r in rows))}",
        f"- Features: TF-IDF (300, 1-2 grams) + zone one-hot {zones_sorted} + 4 numerics {NUM_FEATS}",
        f"- Best model exported to `api/models/best_model.joblib`: **{best_name}**",
        "",
        "| Model | Accuracy | F1 macro | F1 weighted | CV acc (5-fold) |",
        "|---|---|---|---|---|",
    ]
    for name, r in results.items():
        lines.append(
            f"| {name} | {r['accuracy']:.4f} | {r['f1_macro']:.4f} | {r['f1_weighted']:.4f} | {r['cv_mean']:.4f} ± {r['cv_std']:.4f} |"
        )
    lines += ["", "## Per-class report (best model, test split)", "", "```text"]
    lines += results[best_name]["report"].rstrip().splitlines()
    lines += ["```", "", "## Known limitations", ""]
    lines += [
        "- Derived labels only; no clinician validation (T-011 pending).",
        "- `autre -> Médecine générale` is a catch-all bucket, not a real class signal.",
        "- Zone derivation is first-keyword-match; `head` dominates because many HPO terms mention head/face/eye.",
        "- Feature contract unchanged: api/main.py needs no modification.",
    ]
    CARD_OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote artefacts to {MODELS_OUT} and {CARD_OUT}")


if __name__ == "__main__":
    main()
