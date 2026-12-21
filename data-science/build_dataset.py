"""Build data-science/data/dataset_unifie.csv from the real Orphadata XML.

T-010 (specs/05-roadmap.md Phase 1). Replaces the simulated fallback in
EDA.ipynb / ML.ipynb with a deterministic, real-data derivation.

SOURCE
  data/raw/orphadata_phenotypes.xml  (Orphadata en_product4, CC-BY-4.0 —
  licence recorded in the XML itself; attribute Orphanet when redistributing)

WHAT ORPHADATA CONTAINS (verified 2026)
  Per disorder: OrphaCode, Name, and HPO phenotype associations with a
  frequency band (Obligate 100% / Very frequent 99-80% / Frequent 79-30% /
  Occasional 29-5% / Very rare <4-1% / Excluded 0%).
  It does NOT contain: medical specialty, body zone, age of onset,
  pain intensity, or severity. Those columns below are therefore
  DERIVED with documented rules — they are proxies, not measurements,
  and NOT clinician labels. Any evaluation on this dataset measures
  consistency with these rules, not clinical accuracy (ADR-009).

DERIVATION RULES (deterministic, keyword-based on English HPO terms)
  anatomical_category:
    - count HPO terms matching MUSCULO keywords vs NEURO keywords
    - more musculo hits  -> 'musculaire'
    - more neuro hits    -> 'neurologique'
    - tie / none         -> 'autre' (kept, so the filter is explicit)
  medical_specialty (same category->specialty mapping as the old simulated
  pipeline, kept so the served classes do not change silently):
    musculaire -> Rhumatologie, neurologique -> Neurologie, autre -> Médecine générale
  body_zone: first anatomical term match in ZONE_RULES order, else
    'whole body'. Restricted to the 16 zones the API accepts.
  severity_score: count of severity keywords among the disease's terms,
    capped at 4 (same definition as the simulated generator).
  age_onset / pain_intensity: NO source in Orphadata. Set to documented
    constants (median-holdout neutral values 45 / 5) so the columns exist
    without inventing a per-disease signal; the ML notebook then learns
    nothing from them beyond their (constant) contribution.
  Only disorders with >= 3 listed phenotypes are kept (frequency 'Excluded'
  terms dropped). No random sampling: the whole filtered set is written.

OUTPUT
  data/dataset_unifie.csv with the columns ML.ipynb expects:
  disease_name, orpha_code, num_symptoms_clean, hpo_clean (list literal),
  anatomical_category, body_zone, severity_score, medical_specialty,
  age_onset, pain_intensity, global_prevalence_median (not in XML -> 0).
"""

import ast
import csv
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
XML_PATH = ROOT / "data" / "raw" / "orphadata_phenotypes.xml"
OUT_PATH = ROOT / "data" / "dataset_unifie.csv"

MIN_PHENOTYPES = 3

MUSCULO_KEYWORDS = [
    "bone", "joint", "skeletal", "muscle", "myopath", "arthrit", "osteoporosis",
    "fracture", "cartilage", "ligament", "tendon", "scoliosis", "kyphosis",
    "lordosis", "spine", "vertebr", "hip", "knee", "ankle", "shoulder",
    "elbow", "wrist", "finger", "toe", "foot", "hand", "limb", "short stature",
    "dwarfism", "osteogenesis", "chondrodysplasia", "arachnodactyly",
    "muscular dystrophy", "myopathy", "arthrogryposis", "synovitis",
]

NEURO_KEYWORDS = [
    "neuropath", "nerve", "brain", "cerebr", "encephal", "seizure", "epilep",
    "spasticity", "hyperreflexia", "hypotonia", "hypertonia", "paralysis",
    "paresis", "ataxia", "tremor", "dystonia", "myoclonus", "cognitive",
    "intellectual disability", "developmental delay", "speech", "language",
    "sensory", "paresthesia", "anesthesia", "reflex", "mening", "myelin",
    "leukodystrophy", "neurodegener", "dementia", "psychomotor",
]

# Ordered: first match wins. Only the 16 API-valid zones.
ZONE_RULES = [
    ("head", ["head", "skull", "cranium", "macrocephaly", "microcephaly", "face", "facial", "eye", "ear", "nose"]),
    ("cervical", ["cervical", "neck"]),
    ("shoulder", ["shoulder"]),
    ("upper limb", ["upper limb", "arm", "elbow", "forearm", "humerus"]),
    ("wrist", ["wrist", "hand", "finger", "thumb"]),
    ("thoracic", ["thoracic", "rib", "chest", "sternum"]),
    ("lumbar", ["lumbar"]),
    ("sacral", ["sacral", "sacrum"]),
    ("pelvis", ["pelvis", "pelvic"]),
    ("hip", ["hip"]),
    ("knee", ["knee"]),
    ("lower limb", ["lower limb", "leg", "thigh", "calf", "femur", "tibia", "fibula"]),
    ("ankle", ["ankle", "foot", "feet", "toe"]),
    ("spine", ["spine", "spinal", "vertebr", "scoliosis", "kyphosis", "lordosis"]),
]

SEVERITY_KEYWORDS = ["pain", "weakness", "paralysis", "disability", "deformity", "atrophy", "severe"]
CATEGORY_TO_SPECIALTY = {
    "musculaire": "Rhumatologie",
    "neurologique": "Neurologie",
    "autre": "Médecine générale",
}


def count_hits(terms_lower, keywords):
    joined = " | ".join(terms_lower)
    return sum(1 for kw in keywords if kw in joined)


def derive_zone(terms_lower):
    joined = " | ".join(terms_lower)
    for zone, keywords in ZONE_RULES:
        if any(kw in joined for kw in keywords):
            return zone
    return "whole body"


def main():
    tree = ET.parse(XML_PATH)
    rows = []
    for disorder in tree.getroot().findall(".//Disorder"):
        code = disorder.findtext("OrphaCode")
        name_el = disorder.find("Name")
        name = name_el.text if name_el is not None else ""
        terms = []
        for assoc in disorder.findall(".//HPODisorderAssociation"):
            freq_el = assoc.find("./HPOFrequency/Name")
            freq = freq_el.text if freq_el is not None else ""
            if freq.startswith("Excluded"):
                continue
            term_el = assoc.find("./HPO/HPOTerm")
            if term_el is not None and term_el.text:
                terms.append(term_el.text.strip())
        if not code or len(terms) < MIN_PHENOTYPES:
            continue

        terms_lower = [t.lower() for t in terms]
        musculo = count_hits(terms_lower, MUSCULO_KEYWORDS)
        neuro = count_hits(terms_lower, NEURO_KEYWORDS)
        if musculo > neuro:
            category = "musculaire"
        elif neuro > musculo:
            category = "neurologique"
        else:
            category = "autre"

        severity = sum(1 for t in terms_lower if any(k in t for k in SEVERITY_KEYWORDS))
        rows.append({
            "disease_name": name,
            "orpha_code": code,
            "num_symptoms_clean": len(terms),
            "hpo_clean": repr(terms),
            "anatomical_category": category,
            "body_zone": derive_zone(terms_lower),
            "severity_score": min(severity, 4),
            "medical_specialty": CATEGORY_TO_SPECIALTY[category],
            "age_onset": 45,          # derived constant — no source in Orphadata
            "pain_intensity": 5,      # derived constant — no source in Orphadata
            "global_prevalence_median": 0,  # not present in this Orphadata file
        })

    fieldnames = list(rows[0].keys())
    with open(OUT_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Wrote {len(rows)} diseases -> {OUT_PATH}")
    print("category:", dict(Counter(r["anatomical_category"] for r in rows)))
    print("specialty:", dict(Counter(r["medical_specialty"] for r in rows)))
    print("top zones:", Counter(r["body_zone"] for r in rows).most_common(8))
    # sanity: hpo_clean round-trips
    check = next(csv.DictReader(open(OUT_PATH, encoding="utf-8")))
    assert isinstance(ast.literal_eval(check["hpo_clean"]), list)


if __name__ == "__main__":
    main()
