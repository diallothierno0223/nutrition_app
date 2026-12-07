// Table de référence nutritionnelle (ticket 29) : environ 250 aliments courants de la cuisine ouest-africaine, valeurs
// pour 100 g de partie comestible tirées de la table FAO/INFOODS de l'Afrique de l'Ouest (WAFCT 2019). Les données
// sont générées par `scripts/extraire-table-de-reference.ts` ; sources, licence et limites : docs/table-de-reference.md.
import type { Nutriment } from "./nutriments.ts";
import { NUTRIMENTS } from "./nutriments.ts";
import { formaterNombre } from "./affichage.ts";
import { ALIMENTS_DE_REFERENCE } from "./table-de-reference-donnees.ts";

/** Cru : pesé avant cuisson. Cuit : tel que servi. Tel quel : se mange sans cuisson propre (huile, lait, fruit…). */
export type EtatDeLAliment = "cru" | "cuit" | "tel quel";

/** Valeurs d'un aliment ; null quand la table ne les donne pas (les sucres, toujours) : jamais 0 inventé. */
export type ValeursDeReference = Record<Nutriment, number | null>;

export type AlimentDeReference = {
  /** Code de la WAFCT 2019 (ex. « 11_004 »). */
  code: string;
  /** Nom français de la table. */
  nom: string;
  nomAnglais: string;
  /** Groupe d'aliments de la table (ex. « Graisses et huiles »). */
  groupe: string;
  etat: EtatDeLAliment;
  /** Noms courants pour la recherche (ex. « gari », « soumbala », « alloco »). */
  alias: readonly string[];
  /** Pour 100 g de partie comestible : calories en kcal, le reste en grammes (sel = sodium × 2,5). */
  pour100g: ValeursDeReference;
};

export const SOURCE_DE_LA_TABLE =
  "FAO/INFOODS Food Composition Table for Western Africa (2019), FAO 2020, CC BY-NC-SA 3.0 IGO";

const PAR_CODE = new Map(ALIMENTS_DE_REFERENCE.map((a) => [a.code, a]));

/** Tous les aliments de la table de référence. */
export function alimentsDeReference(): readonly AlimentDeReference[] {
  return ALIMENTS_DE_REFERENCE;
}

/** L'aliment de ce code FAO, ou null s'il n'est pas dans la table. */
export function alimentParCode(code: string): AlimentDeReference | null {
  return PAR_CODE.get(code.trim()) ?? null;
}

/** Minuscules, sans accents ni ligatures, apostrophes et ponctuation ramenées à des espaces. */
export function normaliserNom(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const INDEX = ALIMENTS_DE_REFERENCE.map((aliment) => {
  const alias = aliment.alias.map(normaliserNom);
  const nom = normaliserNom(aliment.nom);
  return { aliment, alias, nom, mots: new Set([nom, ...alias].join(" ").split(" ")) };
});

/**
 * Les aliments qui correspondent à la recherche (insensible aux accents et à la casse), du plus pertinent au moins
 * pertinent : alias ou nom identique, puis alias ou nom qui commence par la recherche, puis tous les mots de la
 * recherche présents (début de mot) dans le nom ou les alias. Liste vide si rien ne correspond.
 */
export function chercherAliments(recherche: string): AlimentDeReference[] {
  const r = normaliserNom(recherche);
  if (r === "") return [];
  const motsCherches = r.split(" ");
  const resultats: { aliment: AlimentDeReference; rang: number; ordre: number }[] = [];
  INDEX.forEach(({ aliment, alias, nom, mots }, ordre) => {
    let rang: number | null = null;
    if (alias.includes(r) || nom === r) rang = 0;
    else if (alias.some((a) => a.startsWith(r)) || nom.startsWith(r)) rang = 1;
    else if (motsCherches.every((m) => [...mots].some((mot) => mot.startsWith(m)))) rang = 2;
    if (rang !== null) resultats.push({ aliment, rang, ordre });
  });
  return resultats.sort((a, b) => a.rang - b.rang || a.ordre - b.ordre).map((r) => r.aliment);
}

/**
 * Les nutriments de `grammes` de l'aliment (partie comestible), non arrondis ; null pour un nutriment que la table ne
 * donne pas. Null si le code n'est pas dans la table.
 */
export function valeursPour(code: string, grammes: number): ValeursDeReference | null {
  if (!Number.isFinite(grammes) || grammes < 0) {
    throw new RangeError(`Quantité invalide : ${grammes} g`);
  }
  const aliment = alimentParCode(code);
  if (!aliment) return null;
  const facteur = grammes / 100;
  return Object.fromEntries(
    NUTRIMENTS.map((n) => {
      const v = aliment.pour100g[n];
      return [n, v === null ? null : v * facteur];
    }),
  ) as ValeursDeReference;
}

const LIBELLES_DE_LA_TABLE: [Nutriment, string][] = [
  ["proteines", "protéines"],
  ["glucides", "glucides"],
  ["lipides", "lipides"],
  ["ags", "AGS"],
  ["fibres", "fibres"],
  ["sel", "sel"],
];

/**
 * La table en texte, une ligne par aliment, ajoutée à la consigne d'analyse des Repas (ticket 36b : écart moyen des
 * calories de 13 à 5 % sur des plats cuisinés simulés, docs/banc-d-essai-modeles.md). Sans les sucres, que la table
 * ne donne pas.
 */
export function tableDeReferenceEnTexte(): string {
  const v = (x: number | null) => (x === null ? "?" : formaterNombre(x, 1));
  const lignes = ALIMENTS_DE_REFERENCE.map(
    (a) =>
      `${a.nom} (${a.etat}) : ${formaterNombre(a.pour100g.calories ?? 0, 0)} kcal, ` +
      LIBELLES_DE_LA_TABLE.map(([n, libelle]) => `${libelle} ${v(a.pour100g[n])}`).join(", "),
  );
  return [`Table de référence (table FAO/INFOODS de l'Afrique de l'Ouest 2019), pour 100 g de partie comestible, en grammes sauf les kcal :`, ...lignes].join("\n");
}
