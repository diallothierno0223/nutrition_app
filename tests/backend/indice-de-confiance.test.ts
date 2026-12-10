// Indice de confiance d'un Repas (ticket 36a) : écrit par enregistrer_analyse avec les Constituants, réécrit à chaque
// relance ; absent (null) pour un Repas en attente ou tiré d'un Plat.
// Avec l'IA factice : « moyenne » sans quantité donnée, « haute » quand la description ou la précision en donne.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { creerUtilisateurConnecte, type UtilisateurDeTest } from "./supabase-local.ts";
import { analyser, creerRepas } from "./outils.ts";

const RIZ = {
  nom: "Riz blanc cuit", quantite: 150, unite: "g", equivalent_cuisine: "1 bol",
  calories: 195, proteines: 4, glucides: 42, sucres: 0.1, sucres_libres: 0, lipides: 0.5, ags: 0.1, fibres: 0.6, sel: 0,
};

async function confianceDe(client: SupabaseClient, repasId: string) {
  const { data, error } = await client
    .from("repas")
    .select("confiance, confiance_raison, confiance_a_preciser")
    .eq("id", repasId)
    .single();
  if (error) throw error;
  return data;
}

function enregistrer(client: SupabaseClient, repasId: string, confiance?: unknown) {
  return client.rpc("enregistrer_analyse", {
    p_repas_id: repasId,
    p_constituants: [RIZ],
    p_commentaire: "Commentaire.",
    ...(confiance !== undefined && { p_confiance: confiance }),
  });
}

describe("Indice de confiance", () => {
  let moi: UtilisateurDeTest;

  beforeAll(async () => {
    moi = await creerUtilisateurConnecte();
  });

  afterAll(async () => {
    await moi?.supprimer();
  });

  it("est enregistré avec l'analyse, puis réécrit à chaque relance", async () => {
    const repasId = await creerRepas(moi.client, "Sauce feuilles et riz");
    const basse = { niveau: "basse", raison: "Photo seule.", a_preciser: "La quantité d'huile." };
    expect((await enregistrer(moi.client, repasId, basse)).error).toBeNull();
    expect(await confianceDe(moi.client, repasId)).toEqual({
      confiance: "basse", confiance_raison: "Photo seule.", confiance_a_preciser: "La quantité d'huile.",
    });

    // Sous haute, rien à préciser, même si on en reçoit.
    await enregistrer(moi.client, repasId, { niveau: "haute", raison: "Quantités pesées.", a_preciser: "x" });
    expect(await confianceDe(moi.client, repasId)).toEqual({
      confiance: "haute", confiance_raison: "Quantités pesées.", confiance_a_preciser: null,
    });
  });

  it("reste vide quand l'analyse est enregistrée sans Indice de confiance (ancienne Edge Function)", async () => {
    const repasId = await creerRepas(moi.client, "Fonio");
    expect((await enregistrer(moi.client, repasId)).error).toBeNull();
    expect(await confianceDe(moi.client, repasId)).toEqual({
      confiance: null, confiance_raison: null, confiance_a_preciser: null,
    });
  });

  it("refuse un niveau inconnu", async () => {
    const repasId = await creerRepas(moi.client, "Attiéké");
    const { error } = await enregistrer(moi.client, repasId, { niveau: "certaine", raison: "", a_preciser: "" });
    expect(error).not.toBeNull();
  });

  it("est vide pour un Repas en attente et pour un Repas tiré d'un Plat", async () => {
    const enAttente = await creerRepas(moi.client, "Pas encore analysé");
    expect((await confianceDe(moi.client, enAttente)).confiance).toBeNull();

    const { data: depuisPlat, error } = await moi.client.rpc("enregistrer_repas_depuis_plat", {
      p_id: crypto.randomUUID(),
      p_description: "Mafé du dimanche",
      p_mange_le: "2026-11-26T12:30:00Z",
      p_journee: "2026-11-26",
      p_type_repas: "dejeuner",
      p_constituants: [RIZ],
    });
    expect(error).toBeNull();
    expect((await confianceDe(moi.client, depuisPlat as string)).confiance).toBeNull();
  });

  it("vient de l'analyse par l'IA, et suit la précision à la relance", async () => {
    const repasId = await creerRepas(moi.client, "Mafé au poulet avec du riz");
    expect((await analyser(moi, repasId)).status).toBe(202);
    const estimee = await confianceDe(moi.client, repasId);
    expect(estimee.confiance).toBe("moyenne");
    expect(estimee.confiance_a_preciser).toBeTruthy();

    await moi.client.from("repas").update({ precision: "200 g de riz, 1 c. à soupe d'huile" }).eq("id", repasId);
    expect((await analyser(moi, repasId)).status).toBe(202);
    expect(await confianceDe(moi.client, repasId)).toMatchObject({ confiance: "haute", confiance_a_preciser: null });
  });
});
