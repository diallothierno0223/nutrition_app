// Sonde du ticket 30 : la recherche web d'OpenRouter fonctionne-t-elle avec la réponse JSON imposée (json_schema
// strict) et la liste de modèles ? Compare l'outil serveur `openrouter:web_search` (recommandé, bêta) et le plugin
// `web` (déprécié), avec la vraie consigne d'analyse. Lancé à la main :
//   powershell -ExecutionPolicy Bypass -File .\scripts\avec-cle-openrouter.ps1 sonde-recherche-web.ts [modèle]
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

(globalThis as Record<string, unknown>).Deno = {
  readTextFile: (url: URL) => readFile(fileURLToPath(url), "utf8"),
  env: { get: (nom: string) => process.env[nom] },
};
const { preparerMessages } = await import("../supabase/functions/_shared/consignes.ts");
const { SCHEMA_ANALYSE, valeursAnalyse } = await import("../supabase/functions/_shared/ia.ts");
const { URL_OPENROUTER, schemaStrict } = await import("../supabase/functions/_shared/openrouter.ts");

const cle = process.env.OPENROUTER_API_KEY?.trim();
if (!cle) {
  console.error("Variable OPENROUTER_API_KEY absente.");
  process.exit(1);
}
const modele = process.argv[2] ?? "openai/gpt-6.1-terra";

const { consignes, demande } = await preparerMessages("analyse-repas", valeursAnalyse({
  description: "Un pot de yaourt Danette chocolat (125 g)",
  photo: null,
  precision: "Vérifie la composition exacte sur le web.",
  constituantsActuels: [],
  typeDeRepas: "collation",
  objectifsRestants: null,
  reglesDuMedecin: [],
  verificationSurLeWeb: true,
  platCuisine: null,
}));

const base = {
  models: [modele],
  messages: [
    { role: "system", content: consignes },
    { role: "user", content: [{ type: "text", text: demande }] },
  ],
  response_format: { type: "json_schema", json_schema: { name: "analyse_repas", strict: true, schema: schemaStrict(SCHEMA_ANALYSE) } },
  provider: { require_parameters: true, data_collection: "deny" },
  max_tokens: 4000,
  reasoning: { effort: "low" },
};

const variantes: Record<string, unknown> = {
  "outil serveur": { ...base, tools: [{ type: "openrouter:web_search", parameters: { engine: "exa", max_results: 3, max_uses: 1 } }] },
  "plugin web": { ...base, plugins: [{ id: "web", engine: "exa", max_results: 3 }] },
};

for (const [nom, corps] of Object.entries(variantes)) {
  const debut = Date.now();
  const reponse = await fetch(URL_OPENROUTER, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle}` },
    body: JSON.stringify(corps),
  });
  const duree = ((Date.now() - debut) / 1000).toFixed(1);
  const texte = await reponse.text();
  console.log(`\n=== ${nom} (${modele}) : HTTP ${reponse.status}, ${duree} s`);
  if (!reponse.ok) {
    console.log(texte.slice(0, 800));
    continue;
  }
  const json = JSON.parse(texte);
  const message = json.choices?.[0]?.message ?? {};
  let analyse: unknown = null;
  try {
    analyse = JSON.parse(typeof message.content === "string" ? message.content : "");
  } catch { /* contenu non JSON */ }
  console.log("modèle :", json.model, "| fin :", json.choices?.[0]?.finish_reason);
  console.log("JSON valide :", analyse !== null, "| constituants :", (analyse as { constituants?: unknown[] } | null)?.constituants?.length);
  console.log("annotations :", JSON.stringify(message.annotations ?? null).slice(0, 1200));
  console.log("tool_calls :", JSON.stringify(message.tool_calls ?? null).slice(0, 300));
  console.log("usage :", JSON.stringify(json.usage ?? null));
  if (analyse) console.log("commentaire :", (analyse as { commentaire?: string }).commentaire?.slice(0, 400));
}
