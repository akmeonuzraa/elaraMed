// Mapping between ElaraMed's 16 API zones (lib/zones.ts) and the
// open-anatomy-3d catalog keys (CC BY 4.0 models, MIT code).
// Verify with: node frontend/body-mapping.test.mjs

import type { BodyZone } from "./zones";

export type BodySex = "male" | "female";
export type BodyView = "general" | "nervous" | "muscle";

// open-anatomy-3d systems shown per ElaraMed view.
export const VIEW_SYSTEMS: Record<BodyView, string[]> = {
  general: ["skin", "skeleton"],
  nervous: ["nerves", "organs"],
  muscle: ["muscles"],
};

// Catalog keys (both sides) whose click maps to each zone.
// 'spine'/'trunk'/'whole body' are multi-zones handled in zones.ts coverage,
// but direct structures exist for spine parts.
export const ZONE_STRUCTURES: Record<BodyZone, string[]> = {
  head: ["skull", "brain", "brainstem", "cerebellum", "eye_l", "eye_r", "mandible", "teeth", "tongue"],
  cervical: ["spine_cervical", "neck_muscles_l", "neck_muscles_r"],
  shoulder: ["shoulder_l", "shoulder_r", "deltoid_l", "deltoid_r", "rotator_cuff_l", "rotator_cuff_r", "clavicle_l", "clavicle_r", "scapula_l", "scapula_r"],
  "upper limb": ["humerus_l", "humerus_r", "forearm_l", "forearm_r", "upper_arm_muscles_l", "upper_arm_muscles_r", "forearm_muscles_l", "forearm_muscles_r", "elbow_l", "elbow_r"],
  wrist: ["wrist_l", "wrist_r", "hand_l", "hand_r", "hand_muscles_l", "hand_muscles_r"],
  thoracic: ["spine_thoracic", "ribs_l", "ribs_r", "sternum", "chest_muscles_l", "chest_muscles_r", "intercostals_l", "intercostals_r"],
  lumbar: ["spine_lumbar"],
  // No 'sacrum' structure exists in the open-anatomy-3d catalog; the
  // lumbar spine/pelvis are the nearest clickable structures. The zone
  // remains selectable via chip/dropdown (zones.ts).
  sacral: ["spine_lumbar", "pelvis"],
  pelvis: ["pelvis", "pelvic_floor"],
  hip: ["hip_l", "hip_r", "femur_l", "femur_r", "gluteal_l", "gluteal_r", "iliopsoas_l", "iliopsoas_r"],
  knee: ["knee_l", "knee_r", "patella_l", "patella_r", "quadriceps_l", "quadriceps_r"],
  "lower limb": ["lower_leg_l", "lower_leg_r", "adductors_l", "adductors_r", "hamstrings_l", "hamstrings_r", "calf_l", "calf_r", "shin_muscles_l", "shin_muscles_r"],
  ankle: ["ankle_l", "ankle_r", "foot_l", "foot_r", "foot_muscles_l", "foot_muscles_r"],
  spine: ["spine_cervical", "spine_thoracic", "spine_lumbar", "spinal_cord"],
  trunk: ["ribs_l", "ribs_r", "spine_thoracic", "spine_lumbar", "pelvis", "abdominal_muscles"],
  "whole body": ["skin"],
};

const STRUCTURE_TO_ZONE = new Map<string, BodyZone>();
for (const [zone, keys] of Object.entries(ZONE_STRUCTURES) as [BodyZone, string[]][]) {
  for (const key of keys) {
    // First (most specific) zone wins; multi-zones are UI-level coverage.
    if (!STRUCTURE_TO_ZONE.has(key)) STRUCTURE_TO_ZONE.set(key, zone);
  }
}

export function zoneForStructure(key: string | null | undefined): BodyZone | null {
  if (!key) return null;
  return STRUCTURE_TO_ZONE.get(key) ?? null;
}

export function structuresForZone(zone: BodyZone): string[] {
  return ZONE_STRUCTURES[zone] ?? [];
}

// CC BY 4.0 credit (open-anatomy-3d ATTRIBUTION), shown in the viewer footer.
export const ANATOMY_ATTRIBUTION =
  "Anatomie : BodyParts3D — The Database Center for Life Science (CC BY 4.0) ; organes féminins : Human Reference Atlas 3D / HuBMAP (CC BY 4.0) ; corps féminin : MakeHuman (CC0). Modèles modifiés par open-anatomy-3d (github.com/MervinR07/open-anatomy-3d), CC BY 4.0.";
