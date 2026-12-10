// Gestes communs aux tests backend : créer un Repas, l'analyser (IA factice), lire ses Constituants.
// Avec l'IA factice, chaque analyse donne un riz blanc (195 kcal, AGS 0,1 g) et une sauce arachide (320 kcal, AGS 6,5 g),
// soit 515 kcal, 6,6 g d'AGS, 4,1 g de sucres totaux (0,1 + 4) et 1 g de sucres libres (0 + 1) par Repas.
import type { SupabaseClient } from "@supabase/supabase-js";
import { statutLocal, type UtilisateurDeTest } from "./supabase-local.ts";

export async function creerRepas(client: SupabaseClient, description: string, journee = "2026-11-26") {
  const { data, error } = await client
    .from("repas")
    .insert({ description, mange_le: `${journee}T12:30:00Z`, journee, type_repas: "dejeuner" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

/**
 * Demande l'analyse : la fonction répond 202 tout de suite et analyse en tâche de fond. On attend ensuite la fin
 * (analyse_lancee_le effacé), comme l'app, pour que le test lise le résultat.
 */
export async function analyser(utilisateur: UtilisateurDeTest, repasId: string, options: { verifierSurLeWeb?: boolean } = {}) {
  const { data } = await utilisateur.client.auth.getSession();
  const reponse = await fetch(`${statutLocal().API_URL}/functions/v1/analyser-repas`, {
    method: "POST",
    headers: { Authorization: `Bearer ${data.session?.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ repas_id: repasId, ...(options.verifierSurLeWeb && { verifier_sur_le_web: true }) }),
  });
  if (reponse.status === 202) await attendreLaFinDeLAnalyse(utilisateur.client, repasId);
  return reponse;
}

async function attendreLaFinDeLAnalyse(client: SupabaseClient, repasId: string) {
  for (let essai = 0; essai < 100; essai++) {
    const { data } = await client.from("repas").select("analyse_lancee_le").eq("id", repasId).single();
    if (!data?.analyse_lancee_le) return;
    await new Promise((fin) => setTimeout(fin, 100));
  }
  throw new Error("l'analyse en tâche de fond ne s'est pas terminée en 10 s");
}

/** « Remplir avec l'IA » (ticket 37) : la lecture d'un Plat cuisiné dicté. Sans utilisateur, l'appel part sans session. */
export async function lirePlatCuisine(utilisateur: UtilisateurDeTest | null, corps: unknown) {
  const jeton = utilisateur ? (await utilisateur.client.auth.getSession()).data.session?.access_token : null;
  return fetch(`${statutLocal().API_URL}/functions/v1/lire-plat-cuisine`, {
    method: "POST",
    headers: { ...(jeton && { Authorization: `Bearer ${jeton}` }), "Content-Type": "application/json" },
    body: JSON.stringify(corps),
  });
}

/** « Vérifier sur le web » (ticket 30) : la même analyse, avec une recherche web. */
export function verifierSurLeWeb(utilisateur: UtilisateurDeTest, repasId: string) {
  return analyser(utilisateur, repasId, { verifierSurLeWeb: true });
}

export async function creerRepasAnalyse(utilisateur: UtilisateurDeTest, description: string, journee?: string) {
  const repasId = await creerRepas(utilisateur.client, description, journee);
  const reponse = await analyser(utilisateur, repasId);
  if (reponse.status !== 202) throw new Error(`analyse impossible : ${reponse.status}`);
  return repasId;
}
