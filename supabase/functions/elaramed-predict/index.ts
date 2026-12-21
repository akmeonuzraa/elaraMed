import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN") || "http://localhost:3000";

const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// URL et clé de l'API Python (elaraMed-api) — définies comme secrets Supabase
const ELARAMED_API_URL = Deno.env.get("ELARAMED_API_URL");
const ELARAMED_API_KEY = Deno.env.get("ELARAMED_API_KEY");

// ------------------------------------------------------------------
// Appel réel au modèle ML (remplace l'ancien predictSpecialty() simulé)
// ------------------------------------------------------------------
const VALID_BODY_ZONES = [
  "ankle", "cervical", "head", "hip", "knee", "lower limb", "lumbar", "pelvis",
  "sacral", "shoulder", "spine", "thoracic", "trunk", "upper limb", "whole body", "wrist",
];

async function callPredictSymptoms(input: {
  symptoms: string[];
  body_zone: string;
  age: number;
  pain: number;
  severity: number;
}) {
  if (!ELARAMED_API_URL || !ELARAMED_API_KEY) {
    throw new Error("Configuration manquante : ELARAMED_API_URL et/ou ELARAMED_API_KEY.");
  }

  const payload = input;

  const response = await fetch(`${ELARAMED_API_URL}/predict-symptoms`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": ELARAMED_API_KEY,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`elaraMed-api a répondu ${response.status}: ${errText}`);
  }

  const data = await response.json();

  // Reformate la réponse FastAPI pour matcher ce que le frontend attend déjà
  return {
    specialty: data.specialty,
    confidence: data.top3?.[0]?.probability ?? 0,
    alternatives: (data.top3 ?? []).slice(1).map((t: any) => ({
      specialty: t.specialty,
      score: t.probability,
    })),
    diseases: [], // TODO : brancher la recherche des maladies Orphanet proches si besoin
    disclaimer: "Ceci est une estimation basee sur les symptomes selectionnes. Consultez un professionnel de sante.",
  };
}

// ------------------------------------------------------------------
// IRM — indisponible tant qu'un vrai modele (revu cliniquement) n'existe pas.
// Aucun resultat aleatoire ne doit etre retourne (SAF-HAZ-002).
// ------------------------------------------------------------------
function analyzeMRI(): { error: string; samu: string; protectionCivile: string } {
  return {
    error: "Analyse d'images indisponible pour le moment.",
    samu: "141",
    protectionCivile: "15",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const contentType = req.headers.get("Content-Type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const image = formData.get("image") as File;

      if (!image) {
        return new Response(
          JSON.stringify({ error: "No image provided" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const result = analyzeMRI();
      return new Response(
        JSON.stringify(result),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    } else {
      const body = await req.json();

      if (body.action === "symptoms") {
        const { symptoms, body_zone, age, pain, severity } = body;
        const valid =
          Array.isArray(symptoms) && symptoms.length >= 1 && symptoms.length <= 30 &&
          symptoms.every((s: unknown) => typeof s === "string" && s.length > 0) &&
          VALID_BODY_ZONES.includes(body_zone) &&
          typeof age === "number" && age >= 0 && age <= 120 &&
          typeof pain === "number" && pain >= 0 && pain <= 10 &&
          typeof severity === "number" && severity >= 0 && severity <= 4;

        if (!valid) {
          return new Response(
            JSON.stringify({ error: "Invalid prediction payload: expected symptoms[1..30], valid body_zone, age 0-120, pain 0-10, severity 0-4" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const result = await callPredictSymptoms({ symptoms, body_zone, age, pain, severity });

        return new Response(
          JSON.stringify(result),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: "Invalid action" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (err) {
    console.error("Error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
