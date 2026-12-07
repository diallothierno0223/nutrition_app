// Lecture défensive de la réponse de l'IA : rien n'entre dans le Journal des repas sans passer par ici.
import { NUTRIMENTS } from "./nutriments.ts";
import type { Constituant } from "./repas.ts";

export const LIGNES_MAX_DU_COMMENTAIRE = 10;

export const NIVEAUX_DE_CONFIANCE = ["haute", "moyenne", "basse"] as const;
export type NiveauDeConfiance = (typeof NIVEAUX_DE_CONFIANCE)[number];

/**
 * L'Indice de confiance d'une analyse (ticket 36a) : à quel point se fier à ses chiffres, pourquoi, et ce qu'il faut
 * préciser pour l'améliorer (null quand la confiance est haute).
 */
export type IndiceDeConfiance = {
  niveau: NiveauDeConfiance;
  raison: string;
  a_preciser: string | null;
};

/** Ce que l'IA renvoie pour un Repas : ses Constituants, le Commentaire du repas et l'Indice de confiance. */
export type AnalyseRepas = {
  constituants: Constituant[];
  commentaire: string;
  confiance: IndiceDeConfiance;
};

/** « Confiance basse » : le niveau tel qu'affiché dans la fiche du Repas. */
export function libelleDeConfiance(niveau: NiveauDeConfiance): string {
  return `Confiance ${niveau}`;
}

/**
 * Ce que la carte d'un Repas affiche de son Indice de confiance : rien quand il est haut (ou absent : Repas en
 * attente, ou tiré d'un Plat), un petit libellé sinon.
 */
export function indiceSurLaCarte(niveau: NiveauDeConfiance | null | undefined): string | null {
  return niveau && niveau !== "haute" ? libelleDeConfiance(niveau) : null;
}

class AnalyseInvalide extends Error {
  constructor(detail: string) {
    super(`Analyse de l'IA invalide : ${detail}`);
    this.name = "AnalyseInvalide";
  }
}

function estObjet(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function texte(objet: Record<string, unknown>, champ: string): string {
  const v = objet[champ];
  if (typeof v !== "string") throw new AnalyseInvalide(`« ${champ} » doit être un texte`);
  return v;
}

function nombrePositif(objet: Record<string, unknown>, champ: string): number {
  const v = objet[champ];
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
    throw new AnalyseInvalide(`« ${champ} » doit être un nombre positif ou nul`);
  }
  return v;
}

/** Lit un Constituant (ou un ingrédient de Recette) renvoyé par l'IA ; lève une erreur s'il est inutilisable. */
export function lireConstituant(brut: unknown): Constituant {
  if (!estObjet(brut)) throw new AnalyseInvalide("un Constituant doit être un objet");
  const unite = texte(brut, "unite");
  if (unite !== "g" && unite !== "ml") throw new AnalyseInvalide("« unite » doit valoir g ou ml");

  const constituant = {
    nom: texte(brut, "nom"),
    quantite: nombrePositif(brut, "quantite"),
    unite,
    equivalent_cuisine: texte(brut, "equivalent_cuisine"),
  } as Constituant;
  for (const n of NUTRIMENTS) constituant[n] = nombrePositif(brut, n);
  // Un sucre libre est aussi un sucre : au-delà des sucres totaux (arrondi, confusion de l'IA), la part libre est
  // ramenée aux sucres totaux plutôt que de refuser toute l'analyse (comme le Commentaire ramené à 10 lignes).
  constituant.sucres_libres = Math.min(constituant.sucres_libres, constituant.sucres);
  return constituant;
}

/** Une phrase : la première ligne, sans blancs autour. */
function premiereLigne(v: string): string {
  return v.trim().split("\n")[0]?.trim() ?? "";
}

/**
 * Lit l'Indice de confiance. Un niveau inconnu refuse l'analyse, comme une unité inconnue : le schéma imposé au
 * modèle le rend presque impossible, et un repli silencieux sur « basse » masquerait une réponse mal formée. Les
 * textes, eux, sont ramenés à une ligne (comme le Commentaire ramené à 10 lignes) ; rien à préciser sous haute.
 */
function lireConfiance(brut: unknown): IndiceDeConfiance {
  if (!estObjet(brut)) throw new AnalyseInvalide("« confiance » doit être un objet");
  const niveau = brut.niveau;
  if (!NIVEAUX_DE_CONFIANCE.includes(niveau as NiveauDeConfiance)) {
    throw new AnalyseInvalide("« niveau » de confiance doit valoir haute, moyenne ou basse");
  }
  const aPreciser = brut.a_preciser === null || brut.a_preciser === undefined ? "" : premiereLigne(texte(brut, "a_preciser"));
  return {
    niveau: niveau as NiveauDeConfiance,
    raison: premiereLigne(texte(brut, "raison")),
    a_preciser: niveau === "haute" || aPreciser === "" ? null : aPreciser,
  };
}

/** Valide la réponse brute de l'IA et la ramène à une AnalyseRepas ; lève une erreur si elle est inutilisable. */
export function lireAnalyseRepas(brut: unknown): AnalyseRepas {
  if (!estObjet(brut)) throw new AnalyseInvalide("la réponse doit être un objet");
  const constituants = brut.constituants;
  if (!Array.isArray(constituants) || constituants.length === 0) {
    throw new AnalyseInvalide("il faut au moins un Constituant");
  }
  const commentaire = texte(brut, "commentaire")
    .trim()
    .split("\n")
    .slice(0, LIGNES_MAX_DU_COMMENTAIRE)
    .join("\n");

  return { constituants: constituants.map(lireConstituant), commentaire, confiance: lireConfiance(brut.confiance) };
}
