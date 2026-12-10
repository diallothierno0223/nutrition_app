// L'analyse d'un Repas tourne en tâche de fond sur le serveur : l'app ne l'attend que quelques secondes, puis lit
// son état sur le Repas. `analyse_lancee_le` est posé au lancement et effacé à la fin (réussie ou non).

/** Au-delà, une analyse lancée sans résultat est tenue pour interrompue (une Edge Function vit 150 s au plus). */
export const ANALYSE_EN_COURS_MAX_MS = 3 * 60_000;

export type EtatDeLAnalyse = "a_faire" | "en_cours" | "faite" | "echouee";

/** Ce qu'il faut lire d'un Repas pour connaître l'état de son analyse. */
export type SuiviDAnalyse = {
  statut: "en_attente" | "analyse";
  erreur_analyse: string | null;
  analyse_lancee_le: string | null;
};

/**
 * En cours si elle a été lancée il y a moins de 3 minutes (même pour une relance d'un Repas déjà analysé) ; sinon
 * échouée si le serveur a noté une raison ; sinon faite si le Repas est analysé (une relance interrompue le laisse
 * tel quel) ; sinon échouée si elle a été lancée sans résultat ; sinon à faire.
 */
export function etatDeLAnalyse(
  repas: SuiviDAnalyse,
  maintenant: Date,
): { etat: EtatDeLAnalyse; raison: string | null } {
  const lancee = repas.analyse_lancee_le ? Date.parse(repas.analyse_lancee_le) : null;
  if (lancee !== null && maintenant.getTime() - lancee < ANALYSE_EN_COURS_MAX_MS) return { etat: "en_cours", raison: null };
  // Une analyse réussie efface l'erreur (enregistrer_analyse) : une erreur présente vient du dernier essai.
  if (repas.erreur_analyse) return { etat: "echouee", raison: repas.erreur_analyse };
  if (repas.statut === "analyse") return { etat: "faite", raison: null };
  if (lancee !== null) return { etat: "echouee", raison: "l'analyse n'a pas abouti" };
  return { etat: "a_faire", raison: null };
}
