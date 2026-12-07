// Plat cuisiné dicté (ticket 37) : lire-plat-cuisine lit le texte (IA factice : découpe sur les virgules et « et »),
// le texte est enregistré avec le Plat cuisiné et transmis à l'IA lors de l'analyse d'une part.
// Les tests qui appellent une Edge Function ne passent qu'avec les fonctions servies depuis cette branche.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { creerUtilisateurConnecte, type UtilisateurDeTest } from "./supabase-local.ts";
import { analyser, lirePlatCuisine } from "./outils.ts";

const INGREDIENTS = [{ nom: "Poulet", quantite: "4 cuisses" }];
const TEXTE = "J'ai fait un mafé avec 4 cuisses de poulet, 200 g de pâte d'arachide et 2 louches d'huile. La marmite cuite pèse 2,3 kg";

function cuisiner(client: SupabaseClient, id: string, texteDicte?: string | null) {
  return client.rpc("enregistrer_plat_cuisine", {
    p_id: id,
    p_nom: "Mafé",
    p_cuisine_le: "2026-12-07",
    p_poids_cuit_g: 2300,
    p_ingredients: INGREDIENTS,
    ...(texteDicte !== undefined && { p_texte_dicte: texteDicte }),
  });
}

async function texteDicte(client: SupabaseClient, id: string) {
  const { data, error } = await client.from("plats_cuisines").select("texte_dicte").eq("id", id).single();
  if (error) throw error;
  return data.texte_dicte as string | null;
}

describe("Plat cuisiné dicté", () => {
  let moi: UtilisateurDeTest;

  beforeAll(async () => {
    moi = await creerUtilisateurConnecte();
  });
  afterAll(async () => {
    await moi?.supprimer();
  });

  it("garde le texte dicté avec le Plat cuisiné, sans les espaces autour", async () => {
    const id = crypto.randomUUID();
    expect((await cuisiner(moi.client, id, `  ${TEXTE}  `)).error).toBeNull();
    expect(await texteDicte(moi.client, id)).toBe(TEXTE);
  });

  it("une modification sans texte (app pas encore mise à jour) le garde ; un texte vide l'efface", async () => {
    const id = crypto.randomUUID();
    await cuisiner(moi.client, id, TEXTE);
    expect((await cuisiner(moi.client, id)).error).toBeNull();
    expect(await texteDicte(moi.client, id)).toBe(TEXTE);
    await cuisiner(moi.client, id, "");
    expect(await texteDicte(moi.client, id)).toBeNull();
  });

  it("refuse un texte dicté de plus de 2000 caractères", async () => {
    expect((await cuisiner(moi.client, crypto.randomUUID(), "a".repeat(2001))).error).not.toBeNull();
  });

  it("lire-plat-cuisine rend le nom, les ingrédients avec leur quantité telle que dite et le poids cuit", async () => {
    const reponse = await lirePlatCuisine(moi, { texte: TEXTE });
    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({
      nom: "mafé",
      ingredients: [
        { nom: "poulet", quantite: "4 cuisses" },
        { nom: "pâte d'arachide", quantite: "200 g" },
        { nom: "huile", quantite: "2 louches" },
      ],
      poids_cuit_g: 2300,
    });
  });

  it("lire-plat-cuisine dit clairement qu'aucun ingrédient n'a été reconnu", async () => {
    const reponse = await lirePlatCuisine(moi, { texte: "La marmite pèse 2 kg." });
    expect(reponse.status).toBe(502);
    expect((await reponse.json()).erreur).toMatch(/aucun ingrédient/);
  });

  it("lire-plat-cuisine refuse un texte vide, trop long, ou un appel sans session", async () => {
    expect((await lirePlatCuisine(moi, { texte: "  " })).status).toBe(400);
    expect((await lirePlatCuisine(moi, { texte: "a".repeat(2001) })).status).toBe(400);
    expect((await lirePlatCuisine(moi, {})).status).toBe(400);
    expect((await lirePlatCuisine(null, { texte: TEXTE })).status).toBe(401);
  });

  it("analyser-repas transmet le texte dicté à l'IA avec la marmite", async () => {
    const id = crypto.randomUUID();
    await cuisiner(moi.client, id, "Mafé bien réduit");
    const { data: repas, error } = await moi.client
      .from("repas")
      .insert({ description: "Mafé : 300 g", mange_le: "2026-12-07T12:30:00Z", journee: "2026-12-07", type_repas: "dejeuner", plat_cuisine_id: id })
      .select("id")
      .single();
    if (error) throw error;
    expect((await analyser(moi, repas.id)).status).toBe(200);
    const { data } = await moi.client.from("repas").select("commentaire").eq("id", repas.id).single();
    expect(data?.commentaire).toContain("Plat cuisiné : Mafé (dicté : « Mafé bien réduit »)");
  });
});
