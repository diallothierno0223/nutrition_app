// Banc d'essai des modèles d'analyse (ticket 28) : chaque modèle candidat reçoit les mêmes Repas, avec la même
// consigne que l'app (`prompts/analyse-repas.txt`), et on compare ses totaux aux vraies valeurs. Hors de l'app,
// lancé à la main ; la clé OpenRouter est lue dans la variable d'environnement OPENROUTER_API_KEY, jamais affichée.
//
//   powershell -ExecutionPolicy Bypass -File .\scripts\avec-cle-openrouter.ps1 banc-d-essai.ts [modèle…]
//
// Les photos et les tables de référence sont dans `donnees-de-test/` (non versionné, voir le ticket 28). Les réponses
// brutes sont enregistrées dans `donnees-de-test/banc-d-essai/`.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Les modules partagés des Edge Functions lisent `prompts/` et l'environnement par l'API Deno.
(globalThis as Record<string, unknown>).Deno = {
  readTextFile: (url: URL) => readFile(fileURLToPath(url), "utf8"),
  env: { get: (nom: string) => process.env[nom] },
};
const { preparerMessages } = await import("../supabase/functions/_shared/consignes.ts");
const { SCHEMA_ANALYSE, lireAnalyseDeLIA, valeursAnalyse } = await import("../supabase/functions/_shared/ia.ts");
const { appelerOpenRouter } = await import("../supabase/functions/_shared/openrouter.ts");
const { totauxDuRepas } = await import("../noyau/index.ts");

const RACINE = new URL("../", import.meta.url);
const DONNEES = new URL("donnees-de-test/", RACINE);

/** Les valeurs comparées : celles que donnent les jeux de référence (pas de sucres dans les deux). */
const COMPARES = ["calories", "proteines", "glucides", "lipides", "ags", "fibres", "sel"] as const;
type Compare = (typeof COMPARES)[number];
type Reference = Partial<Record<Compare, number>>;

type Cas = { id: string; titre: string; description: string; photo?: string; reference: Reference };

/** Valeurs FAO pour 100 g × poids de la portion ; sel = sodium × 2,5. */
function portionFAO(grammes: number, pour100g: Record<Exclude<Compare, "sel">, number> & { sodiumMg: number }): Reference {
  const f = grammes / 100;
  const { sodiumMg, ...valeurs } = pour100g;
  return {
    ...Object.fromEntries(Object.entries(valeurs).map(([n, v]) => [n, Math.round(v * f * 10) / 10])),
    sel: Math.round((sodiumMg / 1000) * 2.5 * f * 10) / 10,
  };
}

const CAS: Cas[] = [
  {
    id: "photo-riz-poulet",
    titre: "Photo : riz frit, poulet, mil, épinards (334 g, Nutrition5k dish_1561492204)",
    description: "",
    photo: "nutrition5k/photos/dish_1561492204.png",
    reference: { calories: 488, lipides: 15.7, glucides: 49.1, proteines: 37.2 },
  },
  {
    id: "photo-poisson-aubergine",
    titre: "Photo : poisson, aubergine, pommes de terre, blé, salade (425 g, Nutrition5k dish_1566417516)",
    description: "",
    photo: "nutrition5k/photos/dish_1566417516.png",
    reference: { calories: 385, lipides: 36.5, glucides: 23.5, proteines: 33.7 },
  },
  {
    id: "texte-riz-poisson",
    titre: "Texte : riz au poisson et légumes, Moui naagdme (350 g, FAO 01_158)",
    description:
      "Une assiette de 350 g de riz au poisson et légumes (moui naagdme, Burkina Faso) : riz blanc, maquereau, " +
      "aubergine, chou, oignon, concentré de tomate, huile végétale, soumbala, bouillon-cube, piment, sel, poivre.",
    reference: portionFAO(350, { calories: 157, proteines: 3.9, lipides: 5.6, glucides: 22.0, fibres: 1.4, ags: 0.92, sodiumMg: 220 }),
  },
  {
    id: "texte-sauce-manioc",
    titre: "Texte : sauce de feuilles de manioc, poisson, huile de palme rouge (250 g, FAO 14_025)",
    description:
      "Une assiette de 250 g de sauce de feuilles de manioc au poisson et à l'huile de palme rouge (banakou vand " +
      "zéédo, Burkina Faso) : feuilles de manioc, huile de palme rouge, maquereau, oignon, ail, piment, " +
      "bouillon-cube, sel.",
    reference: portionFAO(250, { calories: 264, proteines: 6.4, lipides: 23.7, glucides: 4.6, fibres: 3.5, ags: 11.4, sodiumMg: 432 }),
  },
];

const MODELES = [
  "openai/gpt-6.1-terra",
  "google/gemini-4-hydrogen",
  "anthropic/claude-haiku-5.5",
  "deepseek/deepseek-v4.1-flash",
  "openai/gpt-6-luna",
  "anthropic/claude-sonnet-5.5",
];

type Resultat = {
  modele: string;
  cas: string;
  ok: boolean;
  erreur?: string;
  dureeS: number;
  cout: number | null;
  tokens: { entree?: number; sortie?: number };
  totaux?: Record<string, number>;
  constituants?: string[];
};

async function essayer(cle: string, modele: string, cas: Cas): Promise<Resultat> {
  const photo = cas.photo
    ? { typeMime: "image/png", octets: new Uint8Array(await readFile(new URL(cas.photo, DONNEES))) }
    : null;
  const demande = {
    description: cas.description,
    photo,
    precision: null,
    constituantsActuels: [],
    typeDeRepas: "dejeuner" as const,
    objectifsRestants: null,
    reglesDuMedecin: [],
    verificationSurLeWeb: false,
    platCuisine: null,
  };
  const debut = Date.now();
  const base = { modele, cas: cas.id };
  try {
    const messages = await preparerMessages("analyse-repas", valeursAnalyse(demande));
    const reponse = await appelerOpenRouter({
      cle,
      modeles: [modele],
      ...messages,
      nomDuSchema: "analyse_repas",
      schema: SCHEMA_ANALYSE,
      image: photo,
      // Comme l'app (LIMITES.analyse), avec un délai plus large : on mesure la durée au lieu de couper.
      tokensMax: 4_000,
      effortDeReflexion: "low",
      delaiMs: 120_000,
    });
    const dureeS = (Date.now() - debut) / 1000;
    const usage = { cout: reponse.usage?.cost ?? null, tokens: { entree: reponse.usage?.prompt_tokens, sortie: reponse.usage?.completion_tokens } };
    try {
      const analyse = lireAnalyseDeLIA(reponse.json);
      return {
        ...base, ok: true, dureeS, ...usage,
        totaux: totauxDuRepas(analyse.constituants) as unknown as Record<string, number>,
        constituants: analyse.constituants.map((c) => `${c.nom} ${c.quantite} ${c.unite}`),
      };
    } catch (e) {
      return { ...base, ok: false, erreur: `réponse refusée par le noyau : ${(e as Error).message}`, dureeS, ...usage };
    }
  } catch (e) {
    return { ...base, ok: false, erreur: (e as Error).message, dureeS: (Date.now() - debut) / 1000, cout: null, tokens: {} };
  }
}

const cle = process.env.OPENROUTER_API_KEY?.trim();
if (!cle) {
  console.error("Variable OPENROUTER_API_KEY absente.");
  process.exit(1);
}
const modeles = process.argv.length > 2 ? process.argv.slice(2) : MODELES;
// Les modèles l'un après l'autre, les cas d'un modèle en parallèle.
const resultats: Resultat[] = [];
for (const modele of modeles) {
  const deCeModele = await Promise.all(CAS.map((cas) => essayer(cle, modele, cas)));
  for (const r of deCeModele) {
    const ecart = r.totaux ? `${Math.round(r.totaux.calories)} kcal (réf. ${CAS.find((c) => c.id === r.cas)!.reference.calories})` : r.erreur;
    console.log(`${modele} | ${r.cas} | ${r.dureeS.toFixed(1)} s | ${r.cout ?? "?"} $ | ${ecart}`);
  }
  resultats.push(...deCeModele);
}

const dossier = new URL("banc-d-essai/", DONNEES);
await mkdir(dossier, { recursive: true });
const fichier = new URL(`resultats-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, dossier);
await writeFile(fichier, JSON.stringify({ date: new Date().toISOString(), cas: CAS, resultats }, null, 2));
console.log(`Résultats : ${fileURLToPath(fichier)}`);
