// Plats cuisinés (ticket 36c) : la marmite (ingrédients, poids cuit facultatif), la part qui en est tirée, et le Plat
// « … : ma part » créé à la première analyse réussie, qui transmet son Indice de confiance aux Repas qui le réutilisent.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { creerUtilisateurConnecte, type UtilisateurDeTest } from "./supabase-local.ts";
import { analyser } from "./outils.ts";

const RIZ = {
  nom: "Riz blanc cuit", quantite: 150, unite: "g", equivalent_cuisine: "1 bol",
  calories: 195, proteines: 4, glucides: 42, sucres: 0.1, sucres_libres: 0, lipides: 0.5, ags: 0.1, fibres: 0.6, sel: 0,
};
const SAUCE = { ...RIZ, nom: "Sauce arachide", quantite: 300, calories: 480, lipides: 39, ags: 9.8 };
const INGREDIENTS = [
  { nom: "Huile d'arachide", quantite: "3 louches" },
  { nom: "Poulet", quantite: "800 g" },
];

async function cuisiner(
  client: SupabaseClient,
  { id = crypto.randomUUID() as string, nom = "Mafé", cuisineLe = "2026-12-07", poids = 2400 as number | null, ingredients = INGREDIENTS } = {},
) {
  return client.rpc("enregistrer_plat_cuisine", {
    p_id: id,
    p_nom: nom,
    p_cuisine_le: cuisineLe,
    p_poids_cuit_g: poids,
    p_ingredients: ingredients,
  });
}

async function platCuisine(client: SupabaseClient, options: Parameters<typeof cuisiner>[1] = {}) {
  const { data, error } = await cuisiner(client, options);
  if (error) throw error;
  return data as string;
}

async function part(client: SupabaseClient, platCuisineId: string, description = "Mafé : 300 g de sauce") {
  const { data, error } = await client
    .from("repas")
    .insert({ description, mange_le: "2026-12-07T12:30:00Z", journee: "2026-12-07", type_repas: "dejeuner", plat_cuisine_id: platCuisineId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

function enregistrer(client: SupabaseClient, repasId: string, constituants = [SAUCE, RIZ], niveau = "haute") {
  return client.rpc("enregistrer_analyse", {
    p_repas_id: repasId,
    p_constituants: constituants,
    p_commentaire: "Commentaire.",
    p_confiance: { niveau, raison: "Marmite et part pesées.", a_preciser: "" },
  });
}

async function platsDe(client: SupabaseClient, platCuisineId: string) {
  const { data, error } = await client
    .from("plats")
    .select("id, nom, confiance, confiance_raison, repas_origine_id, constituants_de_plat (nom, calories)")
    .eq("plat_cuisine_id", platCuisineId)
    .order("position", { referencedTable: "constituants_de_plat" });
  if (error) throw error;
  return data;
}

describe("Plats cuisinés", () => {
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

  it("enregistre la marmite et ses ingrédients dans l'ordre ; le poids cuit est facultatif", async () => {
    const id = await platCuisine(moi.client, { poids: null });
    const { data } = await moi.client
      .from("plats_cuisines")
      .select("nom, cuisine_le, poids_cuit_g, ingredients_de_plat_cuisine (nom, quantite)")
      .eq("id", id)
      .order("position", { referencedTable: "ingredients_de_plat_cuisine" })
      .single();
    expect(data).toEqual({
      nom: "Mafé",
      cuisine_le: "2026-12-07",
      poids_cuit_g: null,
      ingredients_de_plat_cuisine: INGREDIENTS,
    });
  });

  it("se modifie en le réenregistrant : les ingrédients sont remplacés, sans doublon", async () => {
    const id = await platCuisine(moi.client, { poids: null });
    await platCuisine(moi.client, { id, nom: "Mafé de poulet", poids: 2350, ingredients: [{ nom: "Huile d'arachide", quantite: "2 louches" }] });
    const { data } = await moi.client
      .from("plats_cuisines")
      .select("nom, poids_cuit_g, ingredients_de_plat_cuisine (quantite)")
      .eq("id", id)
      .single();
    expect(data).toEqual({ nom: "Mafé de poulet", poids_cuit_g: 2350, ingredients_de_plat_cuisine: [{ quantite: "2 louches" }] });
  });

  it("refuse une marmite sans ingrédient, ou un poids cuit nul", async () => {
    expect((await cuisiner(moi.client, { ingredients: [] })).error).not.toBeNull();
    expect((await cuisiner(moi.client, { poids: 0 })).error).not.toBeNull();
  });

  it("reste privé : un autre compte ne le voit pas et ne peut pas le remplacer", async () => {
    const id = await platCuisine(moi.client);
    const { data } = await autre.client.from("plats_cuisines").select("id").eq("id", id);
    expect(data).toEqual([]);
    const { data: ingredients } = await autre.client.from("ingredients_de_plat_cuisine").select("id").eq("plat_cuisine_id", id);
    expect(ingredients).toEqual([]);
    expect((await cuisiner(autre.client, { id, nom: "Volé" })).error).not.toBeNull();
  });

  it("la première part analysée devient un Plat « Mafé du 7/12 : ma part », avec son Indice de confiance", async () => {
    const id = await platCuisine(moi.client);
    const repasId = await part(moi.client, id);
    expect((await enregistrer(moi.client, repasId)).error).toBeNull();

    expect(await platsDe(moi.client, id)).toEqual([
      expect.objectContaining({
        nom: "Mafé du 7/12 : ma part",
        confiance: "haute",
        confiance_raison: "Marmite et part pesées.",
        repas_origine_id: repasId,
        constituants_de_plat: [{ nom: "Sauce arachide", calories: 480 }, { nom: "Riz blanc cuit", calories: 195 }],
      }),
    ]);
  });

  it("une seule fois par Plat cuisiné ; la relance de la première part met le Plat à jour", async () => {
    const id = await platCuisine(moi.client);
    const premiere = await part(moi.client, id);
    await enregistrer(moi.client, premiere);
    const seconde = await part(moi.client, id, "Mafé : 250 g");
    expect((await enregistrer(moi.client, seconde, [RIZ])).error).toBeNull();
    expect(await platsDe(moi.client, id)).toHaveLength(1);

    // Relance de la première part (précision) : le Plat suit.
    await enregistrer(moi.client, premiere, [SAUCE], "moyenne");
    const [plat] = await platsDe(moi.client, id);
    expect(plat).toMatchObject({ confiance: "moyenne", constituants_de_plat: [{ nom: "Sauce arachide", calories: 480 }] });
  });

  it("un Plat supprimé n'est pas recréé par une relance", async () => {
    const id = await platCuisine(moi.client);
    const repasId = await part(moi.client, id);
    await enregistrer(moi.client, repasId);
    const [plat] = await platsDe(moi.client, id);
    await moi.client.from("plats").delete().eq("id", plat!.id);
    await enregistrer(moi.client, repasId);
    expect(await platsDe(moi.client, id)).toEqual([]);
  });

  it("un Repas ordinaire ne crée aucun Plat", async () => {
    const { data: repas } = await moi.client
      .from("repas")
      .insert({ description: "Riz", mange_le: "2026-12-07T12:30:00Z", journee: "2026-12-07", type_repas: "dejeuner" })
      .select("id")
      .single();
    const avant = await moi.client.from("plats").select("id", { count: "exact", head: true });
    await enregistrer(moi.client, repas!.id);
    const apres = await moi.client.from("plats").select("id", { count: "exact", head: true });
    expect(apres.count).toBe(avant.count);
  });

  it("un Repas tiré du Plat reçoit son Indice de confiance", async () => {
    const { data: repasId, error } = await moi.client.rpc("enregistrer_repas_depuis_plat", {
      p_id: crypto.randomUUID(),
      p_description: "Mafé du 7/12 : ma part (×0,5)",
      p_mange_le: "2026-12-08T12:30:00Z",
      p_journee: "2026-12-08",
      p_type_repas: "dejeuner",
      p_constituants: [SAUCE],
      p_confiance: { niveau: "haute", raison: "Marmite et part pesées." },
    });
    expect(error).toBeNull();
    const { data } = await moi.client
      .from("repas")
      .select("confiance, confiance_raison, confiance_a_preciser")
      .eq("id", repasId as string)
      .single();
    expect(data).toEqual({ confiance: "haute", confiance_raison: "Marmite et part pesées.", confiance_a_preciser: null });
  });

  it("supprimer le Plat cuisiné garde ses parts et son Plat (des copies)", async () => {
    const id = await platCuisine(moi.client);
    const repasId = await part(moi.client, id);
    await enregistrer(moi.client, repasId);
    expect((await moi.client.from("plats_cuisines").delete().eq("id", id)).error).toBeNull();

    const { data: repas } = await moi.client.from("repas").select("plat_cuisine_id").eq("id", repasId).single();
    expect(repas).toEqual({ plat_cuisine_id: null });
    const { data: plats } = await moi.client.from("plats").select("nom").eq("repas_origine_id", repasId);
    expect(plats).toEqual([{ nom: "Mafé du 7/12 : ma part" }]);
  });

  // Ne passe qu'avec les Edge Functions servies depuis cette branche (analyser-repas lit le Plat cuisiné).
  it("analyser-repas estime la part d'après la marmite : haute avec le poids cuit, moyenne sans", async () => {
    const pese = await platCuisine(moi.client);
    const repasPese = await part(moi.client, pese);
    expect((await analyser(moi, repasPese)).status).toBe(202);
    const { data: avecPoids } = await moi.client.from("repas").select("confiance, commentaire").eq("id", repasPese).single();
    expect(avecPoids?.confiance).toBe("haute");
    expect(avecPoids?.commentaire).toContain("Plat cuisiné : Mafé");
    expect(await platsDe(moi.client, pese)).toHaveLength(1);

    const nonPese = await platCuisine(moi.client, { poids: null });
    const repasNonPese = await part(moi.client, nonPese);
    expect((await analyser(moi, repasNonPese)).status).toBe(202);
    const { data: sansPoids } = await moi.client.from("repas").select("confiance").eq("id", repasNonPese).single();
    expect(sansPoids?.confiance).toBe("moyenne");
  });
});
