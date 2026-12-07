// Chargement des consignes de l'IA depuis `prompts/` (racine du dépôt) : un fichier texte par action, seule source du
// texte envoyé au modèle. Les fichiers sont embarqués au déploiement (`static_files` dans `supabase/config.jsonc`).
import { lireFichierDeConsignes, remplirDemande, type FichierDeConsignes } from "../../../noyau/index.ts";

export const NOMS_DE_CONSIGNES = [
  "analyse-repas",
  "estimation-objectifs",
  "rendez-vous-du-samedi",
  "lecture-plat-cuisine",
] as const;
export type NomDeConsignes = (typeof NOMS_DE_CONSIGNES)[number];

const enCache = new Map<NomDeConsignes, Promise<FichierDeConsignes>>();

export function chargerConsignes(nom: NomDeConsignes): Promise<FichierDeConsignes> {
  let charge = enCache.get(nom);
  if (!charge) {
    charge = Deno.readTextFile(new URL(`../../../prompts/${nom}.txt`, import.meta.url)).then(lireFichierDeConsignes);
    charge.catch(() => enCache.delete(nom));
    enCache.set(nom, charge);
  }
  return charge;
}

/** Le message système et le message de l'utilisateur, prêts à envoyer au modèle. */
export async function preparerMessages(
  nom: NomDeConsignes,
  valeurs: Record<string, string>,
): Promise<{ consignes: string; demande: string }> {
  const fichier = await chargerConsignes(nom);
  return { consignes: fichier.consignes, demande: remplirDemande(fichier.demande, valeurs) };
}
