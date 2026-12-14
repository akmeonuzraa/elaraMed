// Les 16 valeurs EXACTES acceptées par l'API (api/models/zone_columns.joblib).
// Toute autre valeur provoque un HTTP 422.
export const BODY_ZONES = [
  "ankle",
  "cervical",
  "head",
  "hip",
  "knee",
  "lower limb",
  "lumbar",
  "pelvis",
  "sacral",
  "shoulder",
  "spine",
  "thoracic",
  "trunk",
  "upper limb",
  "whole body",
  "wrist",
] as const;

export type BodyZone = (typeof BODY_ZONES)[number];

export const ZONE_LABELS_FR: Record<BodyZone, string> = {
  head: "Tête",
  cervical: "Nuque (cervicales)",
  shoulder: "Épaule",
  "upper limb": "Bras / avant-bras",
  wrist: "Poignet / main",
  thoracic: "Haut du dos (thoracique)",
  lumbar: "Bas du dos (lombaires)",
  sacral: "Sacrum",
  pelvis: "Bassin",
  hip: "Hanche",
  knee: "Genou",
  "lower limb": "Cuisse / jambe",
  ankle: "Cheville / pied",
  spine: "Colonne entière",
  trunk: "Tronc",
  "whole body": "Tout le corps",
};

// Zones qui ne correspondent pas à un seul volume 3D : proposées en puces,
// et mises en surbrillance sur plusieurs volumes quand elles sont choisies.
export const MULTI_ZONES: readonly BodyZone[] = ["spine", "trunk", "whole body"];

export const ZONE_COVERAGE: Record<BodyZone, readonly BodyZone[]> = {
  head: ["head"],
  cervical: ["cervical"],
  shoulder: ["shoulder"],
  "upper limb": ["upper limb"],
  wrist: ["wrist"],
  thoracic: ["thoracic"],
  lumbar: ["lumbar"],
  sacral: ["sacral"],
  pelvis: ["pelvis"],
  hip: ["hip"],
  knee: ["knee"],
  "lower limb": ["lower limb"],
  ankle: ["ankle"],
  spine: ["cervical", "thoracic", "lumbar", "sacral"],
  trunk: ["thoracic", "lumbar", "sacral", "pelvis"],
  "whole body": [
    "head", "cervical", "shoulder", "upper limb", "wrist", "thoracic",
    "lumbar", "sacral", "pelvis", "hip", "knee", "lower limb", "ankle",
  ],
};

export function isBodyZone(v: unknown): v is BodyZone {
  return typeof v === "string" && (BODY_ZONES as readonly string[]).includes(v);
}