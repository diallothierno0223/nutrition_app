import {
  NUTRIMENTS_AVEC_OBJECTIF,
  aUnObjectif,
  sensDuNutriment,
  type Nutriment,
  type NutrimentAvecObjectif,
  type Sens,
} from "./nutriments.ts";
import type { ValeursNutritionnelles } from "./repas.ts";

/**
 * Les Objectifs journaliers ; null quand l'utilisateur n'en a pas défini pour ce nutriment. Les Sucres totaux n'en
 * ont jamais : ils sont affichés pour information, sans alerte (ticket 33).
 */
export type ObjectifsJournaliers = Record<NutrimentAvecObjectif, number | null>;

export type EtatDeJauge = "normal" | "approche" | "depasse" | "en_dessous" | "sans_objectif";

export type Jauge = { etat: EtatDeJauge; pourcentage: number | null };

export const SEUIL_APPROCHE_PLAFOND = 80;
export const TOLERANCE_PLAGE = 10;

/**
 * Plafond : approche de 80 % à 100 % inclus, dépassement au-delà.
 * Plage : normale entre 90 % et 110 % inclus, dépassement au-dessus, manque en dessous.
 * Cible : jamais d'alerte en journée.
 */
export function etatDeJauge(nutriment: NutrimentAvecObjectif, valeur: number, objectif: number | null): Jauge {
  return etatSelonSens(sensDuNutriment(nutriment), valeur, objectif);
}

/** L'Objectif d'un nutriment quelconque : toujours null pour les Sucres totaux. */
export function objectifDe(objectifs: ObjectifsJournaliers, nutriment: Nutriment): number | null {
  return aUnObjectif(nutriment) ? objectifs[nutriment] : null;
}

/** La jauge d'un nutriment quelconque : les Sucres totaux restent sans Objectif, donc sans alerte. */
export function jaugeDe(nutriment: Nutriment, valeur: number, objectif: number | null): Jauge {
  return aUnObjectif(nutriment) ? etatDeJauge(nutriment, valeur, objectif) : { etat: "sans_objectif", pourcentage: null };
}

/** L'Hydratation (en ml) est une Cible : progression affichée, jamais d'alerte en journée. */
export function jaugeHydratation(totalMl: number, objectifMl: number | null): Jauge {
  return etatSelonSens("cible", totalMl, objectifMl);
}

function etatSelonSens(sens: Sens, valeur: number, objectif: number | null): Jauge {
  if (objectif === null || objectif <= 0) return { etat: "sans_objectif", pourcentage: null };

  const pourcentage = (valeur * 100) / objectif;
  const jauge = (etat: EtatDeJauge): Jauge => ({ etat, pourcentage: Math.round(pourcentage) });

  switch (sens) {
    case "plafond":
      if (pourcentage > 100) return jauge("depasse");
      if (pourcentage >= SEUIL_APPROCHE_PLAFOND) return jauge("approche");
      return jauge("normal");
    case "plage":
      if (pourcentage > 100 + TOLERANCE_PLAGE) return jauge("depasse");
      if (pourcentage < 100 - TOLERANCE_PLAGE) return jauge("en_dessous");
      return jauge("normal");
    case "cible":
      return jauge("normal");
  }
}

/** Ce qui reste dans chaque Objectif du jour ; négatif si l'Objectif est déjà dépassé. */
export function objectifsRestants(
  objectifs: ObjectifsJournaliers,
  consommes: ValeursNutritionnelles,
): ObjectifsJournaliers {
  return Object.fromEntries(
    NUTRIMENTS_AVEC_OBJECTIF.map((n) => {
      const objectif = objectifs[n];
      return [n, objectif === null ? null : Math.round((objectif - consommes[n]) * 100) / 100];
    }),
  ) as ObjectifsJournaliers;
}

/** L'essentiel de la Journée, en tête du Dashboard : calories, ce qui en reste, et les alertes. */
export type ResumeDuJour = {
  calories: number;
  objectifCalories: number | null;
  /** Ce qui reste avant l'Objectif de calories (jamais négatif) ; null sans Objectif. */
  resteCalories: number | null;
  /** L'état de la jauge des calories (couleur du reste). */
  etatCalories: EtatDeJauge;
  /** Nutriments au-delà de leur Objectif (Plafond dépassé, Plage au-dessus de sa tolérance), dans l'ordre habituel. */
  depasses: NutrimentAvecObjectif[];
  /** Plafonds à 80 % ou plus, pas encore dépassés. */
  proches: NutrimentAvecObjectif[];
};

export function resumeDuJour(totaux: ValeursNutritionnelles, objectifs: ObjectifsJournaliers): ResumeDuJour {
  const etats = NUTRIMENTS_AVEC_OBJECTIF.map((n) => [n, etatDeJauge(n, totaux[n], objectifs[n]).etat] as const);
  const objectifCalories = objectifs.calories;
  return {
    calories: totaux.calories,
    objectifCalories,
    resteCalories: objectifCalories === null ? null : Math.max(0, Math.round(objectifCalories - totaux.calories)),
    etatCalories: etatDeJauge("calories", totaux.calories, objectifCalories).etat,
    depasses: etats.filter(([, etat]) => etat === "depasse").map(([n]) => n),
    proches: etats.filter(([, etat]) => etat === "approche").map(([n]) => n),
  };
}
