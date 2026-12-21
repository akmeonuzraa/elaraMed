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
async function callPredictSymptoms(symptoms: string[]) {
  if (!ELARAMED_API_URL || !ELARAMED_API_KEY) {
    throw new Error("Configuration manquante : ELARAMED_API_URL et/ou ELARAMED_API_KEY.");
  }

  // TODO (étape B) : remplacer ces valeurs par défaut par de vrais champs
  // collectés dans le formulaire frontend (âge, douleur, zone corporelle).
  const payload = {
    symptoms,
    body_zone: "unknown",
    age: 40,
    pain: 5,
    severity: 1,
  };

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
        const symptoms = body.symptoms || [];

        if (!Array.isArray(symptoms) || symptoms.length === 0) {
          return new Response(
            JSON.stringify({ error: "No symptoms provided" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const result = await callPredictSymptoms(symptoms);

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
