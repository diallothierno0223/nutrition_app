// Plats cuisinés (ticket 36c) : ce qu'on a mis dans la marmite, en grammes pesés surtout, et le poids de la marmite
// cuite quand on a pu la peser. Une part se décrit ensuite depuis le Plat cuisiné : l'IA l'estime d'après la marmite.
import type { IndiceDeConfiance } from "./analyse.ts";
import { estUneJourneeValide } from "./journee.ts";
import type { Constituant } from "./repas.ts";
import { ajouterJours } from "./semaine.ts";

/** Un ingrédient mis dans la marmite, avec sa quantité telle que saisie (« 800 g », « 3 louches »). */
export type IngredientDePlatCuisine = { nom: string; quantite: string };

/**
 * Un Plat cuisiné : nom, date de cuisson, poids de la marmite cuite (null s'il n'a pas été pesé), ingrédients et,
 * s'il a été décrit en une phrase (ticket 37), le texte dicté.
 */
export type PlatCuisine = {
  nom: string;
  cuisine_le: string;
  poids_cuit_g: number | null;
  ingredients: IngredientDePlatCuisine[];
  /** « Décris ta marmite » : la description libre, gardée pour l'analyse d'une part et pour relire ; null sinon. */
  texte_dicte: string | null;
};

/** Longueur maximale du texte dicté (« Décris ta marmite ») : quelques phrases, pas un roman. */
export const TEXTE_DICTE_MAX = 2000;

/** Les plats cuisinés il y a au plus ce nombre de jours sont en tête de la Saisie ; les autres, sous « Plus ancien ». */
export const JOURS_DES_PLATS_CUISINES_RECENTS = 14;

/** Les Plats cuisinés récents (14 jours au plus, ou datés dans le futur) puis les plus anciens, chacun du plus récent au plus ancien. */
export function classerPlatsCuisines<P extends { cuisine_le: string }>(
  plats: readonly P[],
  aujourdhui: string,
): { recents: P[]; plusAnciens: P[] } {
  const limite = ajouterJours(aujourdhui, -JOURS_DES_PLATS_CUISINES_RECENTS);
  const tries = [...plats].sort((a, b) => b.cuisine_le.localeCompare(a.cuisine_le));
  return {
    recents: tries.filter((p) => p.cuisine_le >= limite),
    plusAnciens: tries.filter((p) => p.cuisine_le < limite),
  };
}

/**
 * « Je l'ai cuisinée » : les ingrédients d'une Recette pour toutes ses portions, en texte à corriger (« 30 ml
 * (2 c. à soupe) »), sans séparateur de milliers pour rester facile à corriger.
 */
export function ingredientsDeLaRecette(recette: { ingredients: readonly Constituant[] }): IngredientDePlatCuisine[] {
  return recette.ingredients.map((i) => {
    const equivalent = i.equivalent_cuisine.trim();
    const nombre = String(Math.round(i.quantite * 10) / 10).replace(".", ",");
    return { nom: i.nom, quantite: `${nombre} ${i.unite}${equivalent ? ` (${equivalent})` : ""}` };
  });
}

/** Ce que l'écran « J'ai cuisiné » transmet : les champs tels que tapés. */
export type PlatCuisineSaisi = {
  nom: string;
  cuisineLe: string;
  /** Le poids de la marmite cuite en grammes, ou vide (facultatif). */
  poidsCuit: string;
  ingredients: readonly IngredientDePlatCuisine[];
  /** « Décris ta marmite », ou vide. */
  texteDicte: string;
};

/**
 * Lit la saisie d'un Plat cuisiné : textes nettoyés, lignes d'ingrédient vides ignorées. Lève une erreur au message
 * affichable si quelque chose manque.
 */
export function lirePlatCuisineSaisi(saisie: PlatCuisineSaisi): PlatCuisine {
  const nom = saisie.nom.trim();
  if (!nom) throw new Error("Donne un nom au plat cuisiné.");
  if (!estUneJourneeValide(saisie.cuisineLe)) throw new Error("Choisis la date de cuisson.");

  const ingredients = saisie.ingredients
    .map((i) => ({ nom: i.nom.trim(), quantite: i.quantite.trim() }))
    .filter((i) => i.nom || i.quantite);
  for (const i of ingredients) {
    if (!i.quantite) throw new Error(`Indique la quantité de « ${i.nom} ».`);
    if (!i.nom) throw new Error(`Nomme l'ingrédient de « ${i.quantite} ».`);
  }
  if (ingredients.length === 0) throw new Error("Ajoute au moins un ingrédient.");

  const texte = saisie.poidsCuit.trim().replace(",", ".");
  const poids = texte === "" ? null : Number(texte);
  if (poids !== null && !(Number.isFinite(poids) && poids > 0)) {
    throw new Error("Le poids de la marmite cuite doit être un nombre de grammes positif.");
  }
  const texteDicte = saisie.texteDicte.trim();
  if (texteDicte.length > TEXTE_DICTE_MAX) {
    throw new Error(`Ta description dépasse ${TEXTE_DICTE_MAX} caractères : raccourcis-la.`);
  }
  return { nom, cuisine_le: saisie.cuisineLe, poids_cuit_g: poids, ingredients, texte_dicte: texteDicte || null };
}

// Plat cuisiné dicté (ticket 37) : l'IA lit « J'ai fait un mafé avec 4 cuisses de poulet, 200 g de pâte
// d'arachide… la marmite cuite pèse 2,3 kg » et rend de quoi remplir le formulaire, sans conversion ni nutriments.

/** Au-delà, les ingrédients lus sont ignorés : une marmite n'en a pas tant, et le formulaire resterait lisible. */
export const INGREDIENTS_LUS_MAX = 30;

/** Longueur maximale d'un nom ou d'une quantité lus par l'IA. */
const LONGUEUR_LUE_MAX = 120;

/** Ce que l'IA a lu dans le texte dicté : nom (vide s'il n'est pas dit), ingrédients, poids cuit (null s'il n'est pas dit). */
export type PlatCuisineLu = {
  nom: string;
  ingredients: IngredientDePlatCuisine[];
  poids_cuit_g: number | null;
};

class LectureInvalide extends Error {
  constructor(detail: string) {
    super(`Lecture de l'IA invalide : ${detail}`);
    this.name = "LectureInvalide";
  }
}

/** Un texte ramené à une ligne : espaces et retours à la ligne réduits à un espace, coupé à 120 caractères. */
function surUneLigne(v: unknown, champ: string): string {
  if (typeof v !== "string") throw new LectureInvalide(`« ${champ} » doit être un texte`);
  return v.replace(/\s+/g, " ").trim().slice(0, LONGUEUR_LUE_MAX).trim();
}

/**
 * Lecture défensive de la réponse de l'IA : noms et quantités ramenés à une ligne, ingrédients sans nom ignorés (une
 * quantité non dite reste vide, le formulaire la demandera), 30 ingrédients au plus, poids cuit arrondi au gramme
 * (0 : non dit). Une liste vide est rendue telle quelle : à l'appelant de dire qu'aucun ingrédient n'a été reconnu.
 */
export function lirePlatCuisineDicte(brut: unknown): PlatCuisineLu {
  if (typeof brut !== "object" || brut === null || Array.isArray(brut)) throw new LectureInvalide("objet attendu");
  const reponse = brut as Record<string, unknown>;
  if (!Array.isArray(reponse.ingredients)) throw new LectureInvalide("« ingredients » doit être une liste");
  const ingredients = reponse.ingredients
    .map((i) => {
      if (typeof i !== "object" || i === null) throw new LectureInvalide("un ingrédient doit être un objet");
      const ingredient = i as Record<string, unknown>;
      return { nom: surUneLigne(ingredient.nom, "nom"), quantite: surUneLigne(ingredient.quantite, "quantite") };
    })
    .filter((i) => i.nom)
    .slice(0, INGREDIENTS_LUS_MAX);
  // null : déjà lu (la fonction rend null pour « non dit », et l'app relit sa réponse).
  const poids = reponse.poids_cuit_g === null ? 0 : reponse.poids_cuit_g;
  if (typeof poids !== "number" || !Number.isFinite(poids) || poids < 0) {
    throw new LectureInvalide("« poids_cuit_g » doit être un nombre de grammes positif ou nul");
  }
  const arrondi = Math.round(poids);
  return { nom: surUneLigne(reponse.nom, "nom"), ingredients, poids_cuit_g: arrondi > 0 ? arrondi : null };
}

/** Les champs du formulaire « J'ai cuisiné » que la lecture de l'IA peut remplacer. */
export type FormulaireDePlatCuisine = {
  nom: string;
  poidsCuit: string;
  ingredients: readonly IngredientDePlatCuisine[];
};

/** Un nom, un poids ou une ligne d'ingrédient déjà saisis : les remplacer demande une confirmation. */
export function formulaireDejaRempli(formulaire: FormulaireDePlatCuisine): boolean {
  return (
    formulaire.nom.trim() !== "" ||
    formulaire.poidsCuit.trim() !== "" ||
    formulaire.ingredients.some((i) => i.nom.trim() !== "" || i.quantite.trim() !== "")
  );
}

/**
 * Le formulaire rempli par la lecture de l'IA : les ingrédients sont remplacés ; le nom et le poids cuit aussi, sauf
 * quand le texte ne les dit pas (on garde alors ceux déjà saisis, par exemple le nom d'une Recette).
 */
export function remplirAvecLaLecture(
  formulaire: FormulaireDePlatCuisine,
  lu: PlatCuisineLu,
): { nom: string; poidsCuit: string; ingredients: IngredientDePlatCuisine[] } {
  return {
    nom: lu.nom || formulaire.nom,
    poidsCuit: lu.poids_cuit_g === null ? formulaire.poidsCuit : String(lu.poids_cuit_g).replace(".", ","),
    ingredients: lu.ingredients.map((i) => ({ ...i })),
  };
}

/** La description du Repas d'une part : « Mafé : 300 g de sauce. En plus : 150 g de riz cuit à part ». */
export function descriptionDeLaPart(nomDuPlat: string, part: string, enPlus: string): string {
  const base = `${nomDuPlat.trim()} : ${part.trim()}`;
  return enPlus.trim() ? `${base}. En plus : ${enPlus.trim()}` : base;
}

/**
 * Sans le poids de la marmite cuite, l'IA estime l'évaporation : la confiance d'une part de Plat cuisiné ne dépasse
 * pas moyenne, quoi qu'en dise le modèle. Hors Plat cuisiné, ou avec le poids cuit, l'Indice reste celui de l'IA.
 */
export function plafonnerLaConfiance(
  confiance: IndiceDeConfiance,
  platCuisine: Pick<PlatCuisine, "poids_cuit_g"> | null,
): IndiceDeConfiance {
  if (!platCuisine || platCuisine.poids_cuit_g !== null || confiance.niveau !== "haute") return confiance;
  return {
    niveau: "moyenne",
    raison: "Poids de la marmite cuite inconnu : évaporation estimée.",
    a_preciser: "Le poids de la marmite cuite.",
  };
}
