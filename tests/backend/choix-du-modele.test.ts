// Choix du Modèle d'IA (ticket 35) : deux colonnes des Réglages, lues par les Edge Functions. L'IA factice des tests
// ne dépend pas du modèle : on vérifie le stockage, la RLS, et qu'un choix (même hors de la liste) n'empêche rien.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MODELE_PAR_DEFAUT, lireChoixDesModeles } from "../../noyau/index.ts";
import { creerUtilisateurConnecte, statutLocal, type UtilisateurDeTest } from "./supabase-local.ts";
import { creerRepasAnalyse } from "./outils.ts";

describe("Choix du Modèle d'IA", () => {
  let moi: UtilisateurDeTest;
  let autre: UtilisateurDeTest;

  beforeAll(async () => {
    moi = await creerUtilisateurConnecte();
    autre = await creerUtilisateurConnecte();
  });
  afterAll(async () => {
    await moi?.supprimer();
    await autre?.supprimer();
  });

  const lire = async (u: UtilisateurDeTest) => {
    const { data, error } = await u.client.from("reglages").select("modele_analyse, modele_redaction").single();
    if (error) throw error;
    return data;
  };

  it("n'a rien de choisi au départ : le modèle par défaut s'affiche", async () => {
    const ligne = await lire(moi);
    expect(ligne).toEqual({ modele_analyse: null, modele_redaction: null });
    expect(lireChoixDesModeles(ligne)).toEqual({ analyse: MODELE_PAR_DEFAUT, redaction: MODELE_PAR_DEFAUT });
  });

  it("s'enregistre pour chaque tâche, sans toucher aux Réglages des autres", async () => {
    const { error } = await moi.client
      .from("reglages")
      .update({ modele_analyse: "anthropic/claude-haiku-5.5", modele_redaction: "google/gemini-4-hydrogen" })
      .eq("user_id", moi.id);
    expect(error).toBeNull();
    expect(await lire(moi)).toEqual({ modele_analyse: "anthropic/claude-haiku-5.5", modele_redaction: "google/gemini-4-hydrogen" });

    await autre.client.from("reglages").update({ modele_analyse: "openai/gpt-6-luna" }).eq("user_id", moi.id);
    expect((await lire(moi)).modele_analyse).toBe("anthropic/claude-haiku-5.5");
    expect((await lire(autre)).modele_analyse).toBeNull();
  });

  it("refuse en base un identifiant mal formé", async () => {
    for (const valeur of ["pas un modèle", "openai/gpt'; drop", `a/${"x".repeat(120)}`]) {
      const { error } = await moi.client.from("reglages").update({ modele_analyse: valeur }).eq("user_id", moi.id);
      expect(error, valeur).not.toBeNull();
    }
  });

  it("n'empêche pas l'analyse ni la génération, même avec un identifiant hors de la liste", async () => {
    await moi.client
      .from("reglages")
      .update({ modele_analyse: "openai/gpt-6.2-astra", modele_redaction: "openai/gpt-6.1-terra" })
      .eq("user_id", moi.id);
    await creerRepasAnalyse(moi, "thiéboudienne");

    const { data } = await moi.client.auth.getSession();
    const reponse = await fetch(`${statutLocal().API_URL}/functions/v1/generer-rendez-vous`, {
      method: "POST",
      headers: { Authorization: `Bearer ${data.session?.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ force: true }),
    });
    expect(reponse.status).toBe(200);
  });
});
