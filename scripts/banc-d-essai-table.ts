// Banc d'essai du ticket 36b : la table FAO dans la consigne aide-t-elle l'IA à estimer un plat cuisiné ?
// Chaque cas simule un Plat cuisiné (ticket 36c) : les ingrédients crus pesés d'une recette de la table FAO d'Afrique
// de l'Ouest (feuille « 09 Mixed dishes »), le poids de la marmite cuite (ingrédients × facteur de rendement) et une
// part de 300 g. Vraie valeur : le plat de la table (feuille « 03 », pour 100 g) × 3.
//
// Lancé le 7/12/2026 AVANT le branchement de la table dans le code : depuis, la table est toujours ajoutée par
// `_shared/ia.ts` (pas par preparerMessages) ; les variantes ci-dessous restent comparables.
// Variantes de la consigne d'analyse (`prompts/analyse-repas.txt`) :
//   sans-repere   la phrase sur l'huile des sauces ouest-africaines retirée ;
//   repere        la consigne actuelle ;
//   table         la consigne actuelle + la table de référence (ticket 29), sans les plats mesurés ;
//   table-medium  idem, avec un effort de réflexion « medium » au lieu de « low ».
//
//   powershell -ExecutionPolicy Bypass -File .\scripts\avec-cle-openrouter.ps1 banc-d-essai-table.ts [modèle] [--apercu]
//
// Le classeur FAO dézippé est dans `donnees-de-test/fao/x/` (non versionné, voir docs/table-de-reference.md). Les
// réponses brutes vont dans `donnees-de-test/banc-d-essai/`. La clé n'est jamais affichée.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

(globalThis as Record<string, unknown>).Deno = {
  readTextFile: (url: URL) => readFile(fileURLToPath(url), "utf8"),
  env: { get: (nom: string) => process.env[nom] },
};
const { preparerMessages } = await import("../supabase/functions/_shared/consignes.ts");
const { SCHEMA_ANALYSE, lireAnalyseDeLIA, valeursAnalyse } = await import("../supabase/functions/_shared/ia.ts");
const { appelerOpenRouter } = await import("../supabase/functions/_shared/openrouter.ts");
const { totauxDuRepas, alimentsDeReference } = await import("../noyau/index.ts");

const RACINE = new URL("../", import.meta.url);
const CLASSEUR = new URL("donnees-de-test/fao/x/", RACINE);

/** Les plats mesurés : 6 riches en huile, 2 peu gras (pour voir si le repère fait surestimer). */
const PLATS: { code: string; nom: string }[] = [
  { code: "14_025", nom: "sauce de feuilles de manioc au poisson et à l'huile de palme rouge" },
  { code: "14_008", nom: "sauce d'arachide aux légumes et au poisson" },
  { code: "14_019", nom: "sauce gombo frais au poisson et à l'huile de palme" },
  { code: "14_023", nom: "sauce graine (noix de palme) au poisson et aux légumes" },
  { code: "14_005", nom: "sauce à l'huile de palme rouge au poisson et aux légumes" },
  { code: "01_156", nom: "macaroni jollof au mouton" },
  { code: "14_034", nom: "soupe aux choux et légumes" },
  { code: "03_143", nom: "niébé et riz bouillis" },
];
const PART_G = 300;
const REPETITIONS = 2;

const COMPARES = ["calories", "lipides", "ags", "sel", "proteines", "glucides"] as const;
type Compare = (typeof COMPARES)[number];

// --- Lecture du classeur (XML des feuilles, comme scripts/extraire-table-de-reference.ts) ---
async function lireFeuille(numero: number): Promise<Record<string, string>[]> {
  const partages = [...(await readFile(new URL("xl/sharedStrings.xml", CLASSEUR), "utf8")).matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((m) => [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join(""));
  const xml = await readFile(new URL(`xl/worksheets/sheet${numero}.xml`, CLASSEUR), "utf8");
  return [...xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map((ligne) =>
    Object.fromEntries(
      [...ligne[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(([, col, attrs, dedans]) => {
        const v = dedans?.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
        return [col, (/t="s"/.test(attrs) ? partages[Number(v)] : v).replace(/\s+/g, " ").trim()];
      }),
    ),
  );
}

const nombre = (texte: string | undefined) => Number((texte ?? "").replace(/[[\]]/g, ""));

type Cas = { code: string; description: string; reference: Record<Compare, number>; huileCruG: number };

async function preparerCas(): Promise<Cas[]> {
  const [recettes, valeurs] = await Promise.all([lireFeuille(9), lireFeuille(3)]);
  return PLATS.map(({ code, nom }) => {
    // Première observation de la recette : sa ligne de titre, puis ses ingrédients jusqu'à la suivante.
    const debut = recettes.findIndex((l) => /^\d+$/.test(l.A ?? "") && l.B === code);
    if (debut < 0) throw new Error(`Recette ${code} absente de la feuille 09`);
    const rendement = nombre(recettes[debut].F);
    const ingredients: { nom: string; g: number }[] = [];
    for (const l of recettes.slice(debut + 1)) {
      if (/^\d+$/.test(l.A ?? "") || !l.B) break;
      if (l.E) ingredients.push({ nom: (l.D ?? "").replace(/,? ?\(.*?\)/g, ""), g: nombre(l.E) });
    }
    const cru = ingredients.reduce((s, i) => s + i.g, 0);
    const cuit = Math.round(cru * rendement);
    const huileCruG = ingredients.filter((i) => /huile/i.test(i.nom)).reduce((s, i) => s + i.g, 0);
    const description =
      `J'ai cuisiné : ${nom}. Ingrédients crus pesés pour la marmite : ` +
      ingredients.map((i) => `${i.nom.toLowerCase()} ${Math.round(i.g * 10) / 10} g`).join(", ") +
      `. La marmite cuite pèse ${cuit} g. J'en ai mangé ${PART_G} g.`;

    const ligne = valeurs.find((l) => l.A === code);
    if (!ligne) throw new Error(`${code} absent de la feuille 03`);
    const f = PART_G / 100;
    const reference = {
      calories: nombre(ligne.H) * f,
      proteines: nombre(ligne.J) * f,
      lipides: nombre(ligne.K) * f,
      glucides: nombre(ligne.L) * f,
      ags: nombre(ligne.AN) * f,
      sel: (nombre(ligne.T) / 1000) * 2.5 * f,
    };
    return { code, description, reference, huileCruG: huileCruG * (PART_G / cuit) };
  });
}

// --- Variantes de la consigne ---
const PHRASE_HUILE = /^Les sauces ouest-africaines \(sauce feuilles[^\n]*\n/m;

function tableEnTexte(exclus: Set<string>): string {
  const n = (v: number | null) => (v === null ? "?" : String(Math.round(v * 10) / 10));
  const lignes = alimentsDeReference()
    .filter((a) => !exclus.has(a.code))
    .map((a) => {
      const v = a.pour100g;
      return `${a.nom} (${a.etat}) : ${n(v.calories)} kcal, prot ${n(v.proteines)}, gluc ${n(v.glucides)}, lip ${n(v.lipides)}, AGS ${n(v.ags)}, fibres ${n(v.fibres)}, sel ${n(v.sel)}`;
    });
  return (
    "\nTable de référence (FAO/INFOODS Afrique de l'Ouest 2019, pour 100 g de partie comestible, grammes sauf kcal ; " +
    "« ? » : non fourni). Pour chaque aliment qui y figure, pars de ces valeurs ramenées à la quantité ; pour les " +
    "autres, tes connaissances :\n" + lignes.join("\n") + "\n"
  );
}

type Variante = { id: string; consignes: (base: string) => string; effort: "low" | "medium" };
const exclus = new Set(PLATS.map((p) => p.code));
const VARIANTES: Variante[] = [
  { id: "sans-repere", consignes: (b) => b.replace(PHRASE_HUILE, ""), effort: "low" },
  { id: "repere", consignes: (b) => b, effort: "low" },
  { id: "table", consignes: (b) => b + tableEnTexte(exclus), effort: "low" },
  { id: "table-medium", consignes: (b) => b + tableEnTexte(exclus), effort: "medium" },
];

type Resultat = {
  variante: string;
  cas: string;
  repetition: number;
  ok: boolean;
  erreur?: string;
  dureeS: number;
  cout: number | null;
  totaux?: Record<Compare, number>;
  constituants?: string[];
};

async function essayer(cle: string, modele: string, variante: Variante, cas: Cas, repetition: number): Promise<Resultat> {
  const demande = {
    description: cas.description,
    photo: null,
    precision: null,
    constituantsActuels: [],
    typeDeRepas: "dejeuner" as const,
    objectifsRestants: null,
    reglesDuMedecin: [],
    verificationSurLeWeb: false,
    platCuisine: null,
  };
  const base = { variante: variante.id, cas: cas.code, repetition };
  const debut = Date.now();
  try {
    const { consignes, demande: texte } = await preparerMessages("analyse-repas", valeursAnalyse(demande));
    const avant = consignes;
    const modifiees = variante.consignes(consignes);
    if (variante.id === "sans-repere" && modifiees === avant) throw new Error("phrase sur l'huile introuvable");
    const reponse = await appelerOpenRouter({
      cle,
      modeles: [modele],
      consignes: modifiees,
      demande: texte,
      nomDuSchema: "analyse_repas",
      schema: SCHEMA_ANALYSE,
      image: null,
      tokensMax: 8_000,
      effortDeReflexion: variante.effort,
      delaiMs: 180_000,
    });
    const dureeS = (Date.now() - debut) / 1000;
    const analyse = lireAnalyseDeLIA(reponse.json);
    const totaux = totauxDuRepas(analyse.constituants) as unknown as Record<Compare, number>;
    return {
      ...base, ok: true, dureeS, cout: reponse.usage?.cost ?? null, totaux,
      constituants: analyse.constituants.map((c) => `${c.nom} ${c.quantite} ${c.unite} (lip ${c.lipides})`),
    };
  } catch (e) {
    return { ...base, ok: false, erreur: (e as Error).message, dureeS: (Date.now() - debut) / 1000, cout: null };
  }
}

// --- Lecture des résultats ---
function resume(resultats: Resultat[], cas: Cas[]) {
  const lignes: string[] = [];
  for (const v of VARIANTES) {
    const deV = resultats.filter((r) => r.variante === v.id && r.ok);
    const echecs = resultats.filter((r) => r.variante === v.id && !r.ok).length;
    const parNutriment = COMPARES.map((n) => {
      const ecarts = deV.map((r) => {
        const ref = cas.find((c) => c.code === r.cas)!.reference[n];
        return (r.totaux![n] - ref) / ref;
      });
      const moyAbs = ecarts.reduce((s, e) => s + Math.abs(e), 0) / ecarts.length;
      const biais = ecarts.reduce((s, e) => s + e, 0) / ecarts.length;
      const a20 = ecarts.filter((e) => Math.abs(e) <= 0.2).length;
      return `${n} ${Math.round(moyAbs * 100)} % (biais ${biais >= 0 ? "+" : ""}${Math.round(biais * 100)} %, ${a20}/${ecarts.length} à ±20 %)`;
    });
    const cout = deV.reduce((s, r) => s + (r.cout ?? 0), 0) / Math.max(1, deV.length);
    const duree = deV.reduce((s, r) => s + r.dureeS, 0) / Math.max(1, deV.length);
    lignes.push(`${v.id} : ${parNutriment.join(" ; ")} | ${cout.toFixed(4)} $ et ${duree.toFixed(0)} s par analyse | échecs ${echecs}`);
  }
  return lignes;
}

const apercu = process.argv.includes("--apercu");
const modele = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "openai/gpt-6.1-terra";
const cas = await preparerCas();
for (const c of cas) {
  console.log(`${c.code} : ${Math.round(c.reference.calories)} kcal, ${c.reference.lipides.toFixed(1)} g lip, ${c.reference.ags.toFixed(1)} g AGS, ${c.reference.sel.toFixed(2)} g sel, ~${c.huileCruG.toFixed(0)} g d'huile dans la part`);
  if (apercu) console.log(`   ${c.description}`);
}
if (apercu) process.exit(0);
const cle = process.env.OPENROUTER_API_KEY?.trim();
if (!cle) {
  console.error("Variable OPENROUTER_API_KEY absente.");
  process.exit(1);
}
const resultats: Resultat[] = [];
for (const variante of VARIANTES) {
  for (let repetition = 1; repetition <= REPETITIONS; repetition++) {
    const lot = await Promise.all(cas.map((c) => essayer(cle, modele, variante, c, repetition)));
    for (const r of lot) {
      const ref = cas.find((c) => c.code === r.cas)!.reference;
      console.log(
        `${r.variante} #${r.repetition} | ${r.cas} | ${r.dureeS.toFixed(0)} s | ` +
          (r.ok ? `${Math.round(r.totaux!.calories)}/${Math.round(ref.calories)} kcal, lip ${r.totaux!.lipides.toFixed(1)}/${ref.lipides.toFixed(1)}, AGS ${r.totaux!.ags.toFixed(1)}/${ref.ags.toFixed(1)}` : r.erreur),
      );
    }
    resultats.push(...lot);
  }
}
console.log("\n" + resume(resultats, cas).join("\n"));
const dossier = new URL("donnees-de-test/banc-d-essai/", RACINE);
await mkdir(dossier, { recursive: true });
const fichier = new URL(`table-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, dossier);
await writeFile(fichier, JSON.stringify({ date: new Date().toISOString(), modele, cas, resultats }, null, 2));
console.log(`Résultats : ${fileURLToPath(fichier)}`);
