// Modèles d'IA (ticket 35) : la liste fermée des modèles que l'utilisateur peut choisir dans les Réglages, une pour
// l'analyse des Repas et une pour la rédaction (Objectifs, Rendez-vous du samedi). Partagée par l'app (affichage) et
// les Edge Functions (seul un identifiant de cette liste est accepté). La mettre à jour demande une build et un
// déploiement des fonctions ; les prix sont figés à leur date de relevé, jamais relus depuis OpenRouter.
import { formaterNombre } from "./affichage.ts";

export type ModeleDIA = {
  /** Identifiant OpenRouter. */
  id: string;
  nom: string;
  /** Prix indicatif, en dollars par million de tokens ; null s'il n'a pas été relevé. */
  prix: { entree: number; sortie: number } | null;
  /** Coût réel moyen d'une analyse de Repas au banc d'essai (docs/banc-d-essai-modeles.md), en dollars. */
  coutParAnalyse: number | null;
  /** Le modèle accepte une photo de l'assiette. */
  photos: boolean;
  remarque: string | null;
};

/**
 * Prix déduits des coûts rapportés par OpenRouter au banc d'essai du 30 novembre 2026 (tokens d'entrée et de sortie
 * de chaque analyse). Gardés en date ISO : l'affichage la met en forme.
 */
export const DATE_DES_PRIX = "2026-11-30";

/**
 * Du moins cher au plus cher, au coût réel d'une analyse (Sol, non mesuré, à sa place supposée). Écartés :
 * deepseek-v4.1-flash (inutilisable au banc d'essai), les Astra (trop chers).
 */
export const MODELES_D_IA: readonly ModeleDIA[] = [
  {
    id: "openai/gpt-6-luna",
    nom: "GPT-6 Luna",
    prix: { entree: 0.1, sortie: 0.5 },
    coutParAnalyse: 0.0007,
    photos: true,
    remarque: "Le moins cher et le plus rapide, mais moins fiable sur photo (un plat mal reconnu au banc d'essai).",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    nom: "Claude Haiku 5.5",
    prix: { entree: 0.1, sortie: 0.5 },
    coutParAnalyse: 0.0012,
    photos: true,
    remarque: "Bon second : rapide, mais surestime les photos (+25 à +31 % de calories).",
  },
  {
    id: "openai/gpt-6.1-terra",
    nom: "GPT-6.1 Terra",
    prix: { entree: 1, sortie: 5 },
    coutParAnalyse: 0.0055,
    photos: true,
    remarque: "Recommandé : le plus juste au banc d'essai (environ 0,82 $ pour 150 analyses par mois), le plus lent.",
  },
  {
    id: "openai/gpt-6.2-sol",
    nom: "GPT-6.2 Sol",
    prix: null,
    coutParAnalyse: null,
    photos: true,
    remarque: "Pas encore mesuré au banc d'essai : prix et justesse à confirmer.",
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    nom: "Claude Sonnet 5.5",
    prix: { entree: 2, sortie: 10 },
    coutParAnalyse: 0.0135,
    photos: true,
    remarque: "Pas plus juste que Terra pour l'analyse, 2,5 fois plus cher.",
  },
  {
    id: "google/gemini-4-hydrogen",
    nom: "Gemini 4 Hydrogen",
    prix: { entree: 1.5, sortie: 7.5 },
    coutParAnalyse: 0.0176,
    photos: true,
    remarque: "Presque aussi juste que Terra, 3 fois plus cher (sa réflexion consomme beaucoup).",
  },
];

/** Le modèle affiché tant que l'utilisateur n'a rien choisi (le premier de la liste par défaut des deux tâches). */
export const MODELE_PAR_DEFAUT = "openai/gpt-6.1-terra";

export const TACHES_D_IA = ["analyse", "redaction"] as const;
export type TacheDIA = (typeof TACHES_D_IA)[number];

/** Le modèle choisi pour chaque tâche. */
export type ChoixDesModeles = Record<TacheDIA, string>;

export function estUnModeleDIA(id: unknown): id is string {
  return typeof id === "string" && MODELES_D_IA.some((m) => m.id === id);
}

/** « 1 $ / 5 $ par million de tokens · environ 0,0055 $ par analyse » */
export function libelleDuPrix(modele: ModeleDIA): string {
  if (!modele.prix) return "Prix non relevé";
  const prix = `${formaterNombre(modele.prix.entree, 2)} $ / ${formaterNombre(modele.prix.sortie, 2)} $ par million de tokens`;
  return modele.coutParAnalyse === null ? prix : `${prix} · environ ${formaterNombre(modele.coutParAnalyse, 4)} $ par analyse`;
}

/** Les colonnes `modele_analyse` et `modele_redaction` des Réglages ; absente ou hors de la liste → le défaut. */
export function lireChoixDesModeles(brut: unknown): ChoixDesModeles {
  const source = typeof brut === "object" && brut !== null ? (brut as Record<string, unknown>) : {};
  const lire = (valeur: unknown) => (estUnModeleDIA(valeur) ? valeur : MODELE_PAR_DEFAUT);
  return { analyse: lire(source.modele_analyse), redaction: lire(source.modele_redaction) };
}

/**
 * La liste envoyée à OpenRouter : le modèle choisi d'abord (seulement s'il est dans la liste fermée), puis la liste
 * par défaut de la tâche en secours, sans doublon.
 */
export function modelesAEssayer(choisi: string | null | undefined, parDefaut: readonly string[]): string[] {
  return [...new Set([...(estUnModeleDIA(choisi) ? [choisi] : []), ...parDefaut])];
}
