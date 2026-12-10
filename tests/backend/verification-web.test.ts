// « Vérifier sur le web » (ticket 30), avec l'IA factice : une vérification ajoute une source fictive à la fin du
// Commentaire ; une analyse ordinaire n'en a jamais. Au plus 10 vérifications par utilisateur sur 24 heures.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creerUtilisateurConnecte, type UtilisateurDeTest } from "./supabase-local.ts";
import { analyser, creerRepas, verifierSurLeWeb } from "./outils.ts";

async function commentaireDe(utilisateur: UtilisateurDeTest, repasId: string) {
  const { data, error } = await utilisateur.client.from("repas").select("commentaire").eq("id", repasId).single();
  if (error) throw error;
  return data.commentaire as string;
}

describe("vérifier sur le web", () => {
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

  it("ajoute les sources consultées à la fin du Commentaire ; une analyse ordinaire n'en a pas", async () => {
    const repasId = await creerRepas(moi.client, "Mafé au poulet");

    expect((await analyser(moi, repasId)).status).toBe(202);
    expect(await commentaireDe(moi, repasId)).not.toContain("Sources :");

    expect((await verifierSurLeWeb(moi, repasId)).status).toBe(202);
    expect(await commentaireDe(moi, repasId)).toMatch(/\n\nSources :\n- Source factice : https:\/\/exemple\.org\/mafe$/);
  });

  it("refuse la 11e vérification en 24 heures, avec un message clair, sans toucher au Repas", async () => {
    const repasId = await creerRepas(autre.client, "Sauce graine");
    for (let i = 0; i < 10; i++) expect((await verifierSurLeWeb(autre, repasId)).status).toBe(202);
    await analyser(autre, repasId);
    const avant = await commentaireDe(autre, repasId);

    const refus = await verifierSurLeWeb(autre, repasId);
    expect(refus.status).toBe(429);
    expect((await refus.json()).erreur).toMatch(/10 vérifications sur le web/);
    expect(await commentaireDe(autre, repasId)).toBe(avant);

    // Le plafond est propre à chaque utilisateur, et une analyse ordinaire reste possible.
    expect((await analyser(autre, repasId)).status).toBe(202);
    expect((await verifierSurLeWeb(moi, await creerRepas(moi.client, "Attiéké"))).status).toBe(202);
  });

  it("n'ouvre pas le compteur sans compte", async () => {
    const { clientAnonyme } = await import("./supabase-local.ts");
    const { error } = await clientAnonyme().rpc("reserver_verification_web");
    expect(error).not.toBeNull();
  });
});
