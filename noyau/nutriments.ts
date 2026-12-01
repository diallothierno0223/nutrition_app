/**
 * Les 9 nutriments suivis (voir GLOSSARY.md) : les 8 de la V1, plus les sucres libres (ticket 33). « sucres » désigne
 * les Sucres totaux, affichés pour information ; « sucres_libres » (définition OMS : sucre ajouté, miel, sirops, jus
 * de fruits) porte le Plafond. On a toujours sucres_libres ≤ sucres.
 */
export const NUTRIMENTS = [
  "calories",
  "proteines",
  "glucides",
  "sucres",
  "sucres_libres",
  "lipides",
  "ags",
  "fibres",
  "sel",
] as const;

export type Nutriment = (typeof NUTRIMENTS)[number];

/** Les nutriments qui peuvent avoir un Objectif journalier : tous sauf les Sucres totaux (information seulement). */
export type NutrimentAvecObjectif = Exclude<Nutriment, "sucres">;

export function aUnObjectif(nutriment: Nutriment): nutriment is NutrimentAvecObjectif {
  return nutriment !== "sucres";
}

export const NUTRIMENTS_AVEC_OBJECTIF: readonly NutrimentAvecObjectif[] = NUTRIMENTS.filter(aUnObjectif);

/** Plafond : à ne pas dépasser. Cible : à atteindre. Plage : à ±10 %. */
export type Sens = "plafond" | "cible" | "plage";

const SENS: Record<NutrimentAvecObjectif, Sens> = {
  calories: "plage",
  proteines: "cible",
  glucides: "plage",
  sucres_libres: "plafond",
  lipides: "plage",
  ags: "plafond",
  fibres: "cible",
  sel: "plafond",
};

export function sensDuNutriment(nutriment: NutrimentAvecObjectif): Sens {
  return SENS[nutriment];
}

const LIBELLES: Record<Nutriment, string> = {
  calories: "Calories",
  proteines: "Protéines",
  glucides: "Glucides",
  sucres: "Sucres totaux",
  sucres_libres: "Sucres libres",
  lipides: "Lipides",
  ags: "AGS",
  fibres: "Fibres",
  sel: "Sel",
};

/** Calories en kcal, tous les autres nutriments en grammes. */
export function uniteDuNutriment(nutriment: Nutriment): "kcal" | "g" {
  return nutriment === "calories" ? "kcal" : "g";
}

/** Le libellé affiché du nutriment (jauges, notifications). */
export function libelleDuNutriment(nutriment: Nutriment): string {
  return LIBELLES[nutriment];
}

const EXPLICATIONS: Partial<Record<Nutriment, string>> = {
  sucres: "fruits et lait compris, pour information",
  sucres_libres: "sucre ajouté, miel, sirops, jus de fruits",
};

/** Une courte explication sous le libellé, pour les nutriments dont le nom ne suffit pas ; null sinon. */
export function explicationDuNutriment(nutriment: Nutriment): string | null {
  return EXPLICATIONS[nutriment] ?? null;
}

/** OMS 2015 (recommandation forte) : sucres libres à moins de 10 % de l'énergie (docs/sucres.md). */
export const PART_MAX_SUCRES_LIBRES_POURCENT = 10;
const KCAL_PAR_GRAMME_DE_SUCRE = 4;

/** Le plafond de sucres libres par défaut pour un Objectif de calories, en grammes entiers (jamais au-delà des 10 %). */
export function plafondDeSucresLibres(calories: number): number {
  return Math.floor((calories * PART_MAX_SUCRES_LIBRES_POURCENT) / 100 / KCAL_PAR_GRAMME_DE_SUCRE);
}
