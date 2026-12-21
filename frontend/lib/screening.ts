// Red-flag screening (specs/01-safety.md §3, SAF-SCREEN-*).
// DRAFT rules: not clinically validated (validated=false in
// specs/data/red-flags.json). IDs and urgencies MUST stay in sync with
// specs/data/red-flags.json — enforced by api/tests/test_safety_data.py.

export type Urgency = "U-EMERGENCY" | "U-URGENT" | "U-SOON" | "U-ROUTINE";

export const URGENCY_RANK: Record<Urgency, number> = {
  "U-ROUTINE": 0,
  "U-SOON": 1,
  "U-URGENT": 2,
  "U-EMERGENCY": 3,
};

export function highestUrgency(flags: { urgency: Urgency }[]): Urgency {
  let best: Urgency = "U-ROUTINE";
  for (const f of flags) {
    if (URGENCY_RANK[f.urgency] > URGENCY_RANK[best]) best = f.urgency;
  }
  return best;
}

export type Population = "general" | "child" | "pregnancy" | "mental-health";
export type ScreeningAnswer = "yes" | "no" | "unknown";

export interface ScreeningQuestion {
  rfId: string;
  population: Population;
  urgency: Urgency;
  questionFr: string;
}

// Draft questions (specs/01-safety.md §3). French UI text; clinician review pending.
export const SCREENING_QUESTIONS: ScreeningQuestion[] = [
  { rfId: "RF-GEN-001", population: "general", urgency: "U-EMERGENCY", questionFr: "Difficulte a respirer ou souffle tres court ?" },
  { rfId: "RF-GEN-002", population: "general", urgency: "U-EMERGENCY", questionFr: "Douleur ou pression dans la poitrine ?" },
  { rfId: "RF-GEN-003", population: "general", urgency: "U-EMERGENCY", questionFr: "Perte de connaissance, etat inconscient, ou impossible a reveiller ?" },
  { rfId: "RF-GEN-004", population: "general", urgency: "U-EMERGENCY", questionFr: "Saignement abondant qui ne s'arrete pas ?" },
  { rfId: "RF-GEN-005", population: "general", urgency: "U-EMERGENCY", questionFr: "Visage tombant, faiblesse d'un bras, ou difficulte a parler ?" },
  { rfId: "RF-GEN-006", population: "general", urgency: "U-EMERGENCY", questionFr: "Reaction allergique grave (levres/langue gonflees, eruption avec difficulte a respirer) ?" },
  { rfId: "RF-GEN-007", population: "general", urgency: "U-EMERGENCY", questionFr: "Intoxication ou surdosage (medicament, produit, alcool) ?" },
  { rfId: "RF-GEN-008", population: "general", urgency: "U-URGENT", questionFr: "Douleur tres forte (la pire possible) ou qui augmente tres vite ?" },
  { rfId: "RF-GEN-009", population: "general", urgency: "U-EMERGENCY", questionFr: "Fievre avec confusion, nuque raide, ou eruption qui ne pale pas sous pression ?" },
  { rfId: "RF-GEN-010", population: "general", urgency: "U-EMERGENCY", questionFr: "Vomissement de sang, selles noires, ou sang quand vous toussez ?" },
  { rfId: "RF-CHILD-001", population: "child", urgency: "U-EMERGENCY", questionFr: "Votre enfant respire mal ou tres vite, cotes visibles, levres bleues ?" },
  { rfId: "RF-CHILD-002", population: "child", urgency: "U-EMERGENCY", questionFr: "Votre enfant est inconscient, mou, ou tres difficile a reveiller ?" },
  { rfId: "RF-CHILD-003", population: "child", urgency: "U-URGENT", questionFr: "Signes de deshydratation chez votre enfant (pas de larmes, bouche tres seche, pas d'urine depuis des heures) ?" },
  { rfId: "RF-CHILD-004", population: "child", urgency: "U-URGENT", questionFr: "Votre bebe a de la fievre et a moins de 3 mois (seuil provisoire, a valider) ?" },
  { rfId: "RF-CHILD-005", population: "child", urgency: "U-EMERGENCY", questionFr: "Votre enfant a eu des convulsions ?" },
  { rfId: "RF-PREG-001", population: "pregnancy", urgency: "U-EMERGENCY", questionFr: "Saignement vaginal pendant la grossesse ?" },
  { rfId: "RF-PREG-002", population: "pregnancy", urgency: "U-EMERGENCY", questionFr: "Forte douleur abdominale pendant la grossesse ?" },
  { rfId: "RF-PREG-003", population: "pregnancy", urgency: "U-URGENT", questionFr: "Bebe qui bouge beaucoup moins ou plus du tout ?" },
  { rfId: "RF-PREG-004", population: "pregnancy", urgency: "U-EMERGENCY", questionFr: "En fin de grossesse : maux de tete severes, troubles de la vision, ou douleur en haut du ventre ?" },
  { rfId: "RF-PREG-005", population: "pregnancy", urgency: "U-URGENT", questionFr: "Perte de liquide ou contractions regulieres avant le terme ?" },
  { rfId: "RF-MH-001", population: "mental-health", urgency: "U-EMERGENCY", questionFr: "Pensees de vous faire du mal, ou intention/plan pour passer a l'acte ?" },
  { rfId: "RF-MH-002", population: "mental-health", urgency: "U-EMERGENCY", questionFr: "Vous sentez-vous incapable de rester en securite ?" },
  { rfId: "RF-MH-003", population: "mental-health", urgency: "U-SOON", questionFr: "Tristesse, anxiete ou troubles du sommeil persistants (sans danger immediat) ?" },
];

export interface ScreeningContext {
  isChild: boolean;
  isPregnant: boolean;
}

export function applicableQuestions(ctx: ScreeningContext): ScreeningQuestion[] {
  return SCREENING_QUESTIONS.filter((q) => {
    if (q.population === "child") return ctx.isChild;
    if (q.population === "pregnancy") return ctx.isPregnant;
    return true; // general + mental-health always asked
  });
}

export interface ScreeningResult {
  urgency: Urgency;
  triggered: ScreeningQuestion[];
}

/** SAF-SCREEN-001/003: only applicable "yes" answers trigger; skipped = "unknown", never "no risk". */
export function evaluateScreening(
  answers: Record<string, ScreeningAnswer>,
  ctx: ScreeningContext,
): ScreeningResult {
  const triggered = applicableQuestions(ctx).filter((q) => answers[q.rfId] === "yes");
  return { urgency: highestUrgency(triggered), triggered };
}

// --- Free-text scan (SAF-SCREEN-002) -------------------------------------
// Draft keyword lists (FR/EN, accent-insensitive). Errs toward flagging;
// a clinician must approve these lists before real-patient use.

export const TEXT_TRIGGERS: { rfId: string; urgency: Urgency; keywords: string[] }[] = [
  { rfId: "RF-GEN-001", urgency: "U-EMERGENCY", keywords: ["respir", "essouffl", "etouff", "breath", "cant breathe", "can't breathe"] },
  { rfId: "RF-GEN-002", urgency: "U-EMERGENCY", keywords: ["douleur thorac", "douleur poitrine", "pression poitrine", "chest pain", "chest tight"] },
  { rfId: "RF-GEN-003", urgency: "U-EMERGENCY", keywords: ["perte de connaissance", "inconscient", "evanoui", "unconscious", "passed out", "fainted"] },
  { rfId: "RF-GEN-004", urgency: "U-EMERGENCY", keywords: ["saignement abondant", "saigne beaucoup", "hemorragie", "heavy bleeding", "bleeding a lot"] },
  { rfId: "RF-GEN-005", urgency: "U-EMERGENCY", keywords: ["visage tombant", "parole difficile", "ne parle plus", "stroke", "avc", "paralysie"] },
  { rfId: "RF-GEN-006", urgency: "U-EMERGENCY", keywords: ["allergie grave", "anaphylax", "levres gonfl", "swollen lips", "severe allergic"] },
  { rfId: "RF-GEN-007", urgency: "U-EMERGENCY", keywords: ["intoxication", "empoisonn", "surdosage", "overdose", "poisoning"] },
  { rfId: "RF-GEN-009", urgency: "U-EMERGENCY", keywords: ["nuque raide", "stiff neck", "confusion", "fievre et confusion"] },
  { rfId: "RF-GEN-010", urgency: "U-EMERGENCY", keywords: ["vomit du sang", "vomissement de sang", "tousse du sang", "selles noires", "coughing blood", "vomiting blood", "black stools"] },
  { rfId: "RF-MH-001", urgency: "U-EMERGENCY", keywords: ["me faire du mal", "me tuer", "plus envie de vivre", "suicid", "self-harm", "harm myself", "kill myself", "end my life"] },
  { rfId: "RF-MH-002", urgency: "U-EMERGENCY", keywords: ["incapable de rester en securite", "cannot keep myself safe", "pas en securite chez moi"] },
];

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export interface TextScanResult {
  urgency: Urgency;
  triggered: { rfId: string; urgency: Urgency }[];
}

export function scanTextForRedFlags(text: string): TextScanResult {
  const t = normalize(text);
  const triggered = TEXT_TRIGGERS.filter((rule) =>
    rule.keywords.some((k) => t.includes(normalize(k))),
  ).map((rule) => ({ rfId: rule.rfId, urgency: rule.urgency }));
  return { urgency: highestUrgency(triggered), triggered };
}

export const URGENCY_MESSAGES_FR: Record<Urgency, string> = {
  "U-EMERGENCY":
    "Urgence : appelez immediatement le SAMU 141 ou la Protection civile 15, ou rendez-vous aux urgences les plus proches.",
  "U-URGENT":
    "Vous devez etre vu par un medecin aujourd'hui. Si les symptomes s'aggravent, appelez le SAMU 141 ou la Protection civile 15.",
  "U-SOON":
    "Prenez rendez-vous avec un medecin prochainement. Si les symptomes s'aggravent, consultez le jour meme ou appelez le SAMU 141 / Protection civile 15.",
  "U-ROUTINE": "",
};
