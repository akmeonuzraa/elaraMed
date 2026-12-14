# elaraMed API

API FastAPI qui sert les modèles `.joblib` entraînés dans `data-science/notebooks/ML.ipynb`.
La prédiction reprend la fonction `predict_specialty()` du notebook.

## Installation et lancement

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:ELARAMED_API_KEY = "une-cle-generee-et-stockee-hors-du-depot"
uvicorn main:app --reload
```

Le fichier `.env.example` indique les noms des variables attendues. Ne jamais commiter
de fichier `.env` ni exposer `ELARAMED_API_KEY`.

## Routes

| Route | Méthode | Authentification | Description |
|---|---|---|---|
| `/health` | GET | Aucune | État du service et type du modèle chargé |
| `/predict-symptoms` | POST | `X-API-Key` | Prédiction de spécialité |
| `/predict-mri` | POST | `X-API-Key` | Répond HTTP 501, module en développement |

### `POST /predict-symptoms`

En-tête requis : `X-API-Key: <ELARAMED_API_KEY>`.

Schéma de requête JSON (tous les champs sont requis) :

```json
{
  "symptoms": ["joint pain", "stiffness"],
  "body_zone": "knee",
  "age": 45,
  "pain": 7,
  "severity": 2
}
```

| Champ | Type | Contraintes |
|---|---|---|
| `symptoms` | tableau de chaînes | 1 à 30 éléments |
| `body_zone` | chaîne | Valeur exacte parmi les zones listées ci-dessous |
| `age` | nombre | 0 à 120 inclus |
| `pain` | nombre | 0 à 10 inclus |
| `severity` | nombre | 0 à 4 inclus, plage de l'entraînement |

Zones valides (`zone_columns.joblib`, préfixe `zone_` retiré) :

```text
ankle, cervical, head, hip, knee, lower limb, lumbar, pelvis,
sacral, shoulder, spine, thoracic, trunk, upper limb, whole body, wrist
```

Schéma de réponse :

```json
{
  "specialty": "<spécialité prédite>",
  "top3": [
    { "specialty": "<spécialité>", "probability": 0.0 }
  ]
}
```

`specialty` est la classe décodée par `label_encoder.joblib`. `top3` contient les
trois classes aux probabilités les plus élevées lorsque le modèle expose
`predict_proba`; sinon, il contient la classe prédite avec une probabilité de 1.
Les probabilités sont des nombres entre 0 et 1.

### Plages d'entraînement et entrées hors plage

`numeric_ranges.joblib` contient les minimums et maximums d'entraînement :

| Feature | Minimum | Maximum | Comportement API |
|---|---:|---:|---|
| `num_symptoms_clean` | 1 | 9 | L'API accepte 1 à 30 symptômes; au-delà de 9, la normalisation extrapole au-delà de la plage d'entraînement |
| `severity_score` | 0 | 4 | Valeur hors plage rejetée avec HTTP 422 |
| `age_onset` | 5 | 85 | L'API accepte 0 à 120; hors de 5–85 la normalisation extrapole au-delà de la plage d'entraînement |
| `pain_intensity` | 1 | 10 | L'API accepte 0 à 10; une valeur 0 est hors plage d'entraînement et la normalisation extrapole |

L'API ne tronque pas ces valeurs. Les violations des contraintes API sont rejetées
avec HTTP 422.

### Symptômes et zones inconnus

- Une liste vide ou de plus de 30 symptômes est rejetée avec HTTP 422.
- Les termes absents du vocabulaire TF-IDF ne produisent pas de feature textuelle;
  ils ne provoquent pas d'erreur. Le nombre d'éléments de la liste reste utilisé
  comme feature numérique.
- Une zone corporelle qui n'est pas dans la liste valide est rejetée avec HTTP 422.

## Artefacts

Les cinq fichiers chargés au démarrage sont `best_model.joblib`,
`tfidf_vectorizer.joblib`, `label_encoder.joblib`, `zone_columns.joblib` et
`numeric_ranges.joblib`. `xgboost_model.joblib` est également conservé, mais
`best_model.joblib` est un `KNeighborsClassifier`; le modèle actif n'est pas XGBoost.

La concaténation des features reste `[TF-IDF, one-hot zone, numériques]`. L'ordre
numérique est `[len(symptoms), severity, age, pain]`, correspondant à
`[num_symptoms_clean, severity_score, age_onset, pain_intensity]` du notebook.
