// Lecture des Modèles d'IA choisis dans les Réglages (ticket 35), à passer à iaDepuisEnvironnement.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.119.2";
import type { ChoixBrutDesModeles } from "./ia.ts";

/**
 * `userId` : null avec la session de l'utilisateur (la RLS ne renvoie que sa ligne), son identifiant avec le rôle de
 * service (génération planifiée du samedi). Une lecture impossible n'empêche pas l'appel : la liste par défaut répond.
 * Les identifiants sont vérifiés plus loin, contre la liste fermée du noyau.
 */
export async function choixDesModeles(supabase: SupabaseClient, userId: string | null): Promise<ChoixBrutDesModeles> {
  let requete = supabase.from("reglages").select("modele_analyse, modele_redaction");
  if (userId) requete = requete.eq("user_id", userId);
  const { data, error } = await requete.maybeSingle();
  if (error || !data) {
    if (error) console.error("Choix des Modèles d'IA illisible :", error.message);
    return {};
  }
  return { analyse: data.modele_analyse, redaction: data.modele_redaction };
}
