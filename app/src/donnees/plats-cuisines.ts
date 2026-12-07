// Plats cuisinés (ticket 36c) : ce qu'on a mis dans la marmite. Créer ou modifier un Plat cuisiné demande le réseau
// (comme un Plat) ; la liste et chaque Plat cuisiné restent consultables hors ligne (cache), et une part saisie sans
// réseau devient un Repas en attente, analysé au retour du réseau.
import { randomUUID } from "expo-crypto";

import {
  descriptionDeLaPart,
  lirePlatCuisineDicte,
  type IngredientDePlatCuisine,
  type PlatCuisine,
  type PlatCuisineLu,
} from "@noyau";

import { saisirRepas } from "@/donnees/repas";
import { EchecDeFonction, leverErreurDeFonction } from "@/lib/fonctions";
import { supabase } from "@/lib/supabase";
import { estErreurReseau } from "@/synchro/reseau";
import { lectureEnCache } from "@/synchro/synchro";

export type PlatCuisineResume = { id: string; nom: string; cuisine_le: string; poids_cuit_g: number | null };

export type PlatCuisineDetaille = PlatCuisineResume & {
  ingredients: IngredientDePlatCuisine[];
  /** « Décris ta marmite » (ticket 37) ; null s'il a été saisi ligne par ligne. */
  texte_dicte: string | null;
  /** Le Plat « … : ma part », créé à la première part analysée ; null avant (ou s'il a été supprimé). */
  plat: { id: string; nom: string } | null;
};

const COLONNES = "id, nom, cuisine_le, poids_cuit_g";

/** PostgREST rend un numeric en nombre ; null reste null. */
const enNombre = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Tous les Plats cuisinés, du plus récent au plus ancien (le noyau les classe en récents et « Plus ancien »). */
export async function listerPlatsCuisines(): Promise<PlatCuisineResume[]> {
  return lectureEnCache("plats-cuisines", async () => {
    const { data, error } = await supabase
      .from("plats_cuisines")
      .select(COLONNES)
      .order("cuisine_le", { ascending: false })
      .order("cree_le", { ascending: false });
    if (error) throw error;
    return data.map((p) => ({ ...p, poids_cuit_g: enNombre(p.poids_cuit_g) }));
  });
}

export async function chargerPlatCuisine(id: string): Promise<PlatCuisineDetaille | null> {
  const plat = await lectureEnCache(`plat-cuisine:${id}`, async () => {
    const { data, error } = await supabase
      .from("plats_cuisines")
      .select(`${COLONNES}, texte_dicte, ingredients:ingredients_de_plat_cuisine (nom, quantite), plats (id, nom)`)
      .eq("id", id)
      .order("position", { referencedTable: "ingredients_de_plat_cuisine" })
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { plats, ...reste } = data as unknown as Omit<PlatCuisineDetaille, "plat"> & {
      plats: { id: string; nom: string }[] | null;
    };
    return { ...reste, poids_cuit_g: enNombre(reste.poids_cuit_g), plat: plats?.[0] ?? null };
  });
  // Une copie en cache d'avant le ticket 37 n'a pas de texte dicté.
  return plat && { ...plat, texte_dicte: plat.texte_dicte ?? null };
}

/** « J'ai cuisiné » : crée le Plat cuisiné (sans `id`) ou le remplace ; renvoie son identifiant. */
export async function enregistrerPlatCuisine(plat: PlatCuisine, id: string = randomUUID()): Promise<string> {
  const { error } = await supabase.rpc("enregistrer_plat_cuisine", {
    p_id: id,
    p_nom: plat.nom,
    p_cuisine_le: plat.cuisine_le,
    p_poids_cuit_g: plat.poids_cuit_g,
    p_ingredients: plat.ingredients,
    // Un texte vide efface celui déjà enregistré (null le garderait : c'est ce qu'envoie une app plus ancienne).
    p_texte_dicte: plat.texte_dicte ?? "",
  });
  if (error) throw error;
  return id;
}

/**
 * « Remplir avec l'IA » (ticket 37) : l'IA lit le texte dicté et rend nom, ingrédients et poids cuit, sans rien
 * enregistrer. Demande le réseau ; l'erreur levée porte un message à afficher (aucun ingrédient reconnu…).
 */
export async function lirePlatCuisineParLIA(texte: string): Promise<PlatCuisineLu> {
  try {
    const { data, error } = await supabase.functions.invoke("lire-plat-cuisine", { body: { texte } });
    if (error) await leverErreurDeFonction(error);
    // Déjà validé par la fonction ; relu ici pour qu'une réponse inattendue ne remplisse pas le formulaire.
    return lirePlatCuisineDicte(data);
  } catch (e) {
    if (estErreurReseau(e)) {
      throw new EchecDeFonction("Pas de réseau : l'IA ne peut lire ta marmite qu'en ligne. Réessaie une fois connecté.");
    }
    throw e;
  }
}

/** Supprime le Plat cuisiné ; ses parts déjà enregistrées et son Plat restent (ce sont des copies). */
export async function supprimerPlatCuisine(id: string): Promise<void> {
  const { error } = await supabase.from("plats_cuisines").delete().eq("id", id);
  if (error) throw error;
}

/**
 * Une part du Plat cuisiné : un Repas analysé par l'IA d'après la marmite (« 300 g de sauce »), plus ce qui n'était
 * pas dans la marmite (riz cuit à part, fruit). À la première part analysée, le serveur en fait un Plat.
 */
export function mangerUnePart(plat: Pick<PlatCuisineResume, "id" | "nom">, part: string, enPlus: string) {
  return saisirRepas(descriptionDeLaPart(plat.nom, part, enPlus), null, { platCuisineId: plat.id });
}
