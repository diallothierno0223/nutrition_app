// Erreurs des Edge Functions : leur corps `{ erreur }` est un message destiné à l'utilisateur (Profil incomplet,
// crédit d'IA épuisé…). On le remonte tel quel pour l'afficher dans la bulle d'erreur.

/** Échec d'une Edge Function dont le message s'affiche tel quel. */
export class EchecDeFonction extends Error {
  override name = "EchecDeFonction";
}

/** Le message `{ erreur }` renvoyé par l'Edge Function, ou null (réseau absent, corps illisible). */
export async function messageDeLaFonction(erreur: unknown): Promise<string | null> {
  const contexte = (erreur as { context?: Response } | null)?.context;
  if (typeof contexte?.json !== "function") return null;
  const corps = await contexte.json().catch(() => null);
  return typeof corps?.erreur === "string" ? corps.erreur : null;
}

/** Lève l'erreur d'un appel d'Edge Function : `EchecDeFonction` si elle porte un message, sinon telle quelle. */
export async function leverErreurDeFonction(erreur: unknown): Promise<never> {
  const message = await messageDeLaFonction(erreur);
  throw message ? new EchecDeFonction(message) : erreur;
}
