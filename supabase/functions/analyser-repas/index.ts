// Analyse un Repas par l'IA et enregistre directement ses Constituants, son Commentaire et son Indice de confiance
// (ADR 0003, ticket 36a).
// Entrée : POST { repas_id }. Toutes les lectures et écritures passent par la session de l'appelant (RLS).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.2";
import {
  NUTRIMENTS,
  NUTRIMENTS_AVEC_OBJECTIF,
  objectifsRestants,
  plafonnerLaConfiance,
  retirerValeurs,
  totauxDuRepas,
  type Constituant,
  type ObjectifsJournaliers,
  type PlatCuisine,
  type ValeursNutritionnelles,
} from "../../../noyau/index.ts";
import { clePublique } from "../_shared/cles.ts";
import { iaDepuisEnvironnement, type PhotoDuRepas } from "../_shared/ia.ts";
import { messageDEchecIA, raisonPourLUtilisateur } from "../_shared/openrouter.ts";
import { choixDesModeles } from "../_shared/modeles.ts";
import { reglesActives } from "../_shared/regles.ts";

const COLONNES_NUTRIMENTS = NUTRIMENTS.join(", ");
// Les Sucres totaux n'ont pas d'Objectif (ticket 33).
const COLONNES_OBJECTIFS = NUTRIMENTS_AVEC_OBJECTIF.join(", ");
const RIEN = Object.fromEntries(NUTRIMENTS.map((n) => [n, 0])) as ValeursNutritionnelles;

type RepasAAnalyser = { id: string; journee: string; statut: string };

/** Relit la photo du Repas dans le bucket privé, avec la session de l'appelant. */
async function lirePhoto(supabase: SupabaseClient, chemin: string | null): Promise<PhotoDuRepas | null> {
  if (!chemin) return null;
  const { data, error } = await supabase.storage.from("photos-repas").download(chemin);
  if (error || !data) throw new Error(`photo illisible : ${error?.message ?? "absente"}`);
  return { typeMime: data.type || "image/jpeg", octets: new Uint8Array(await data.arrayBuffer()) };
}

const COLONNES_CONSTITUANT = ["nom", "quantite", "unite", "equivalent_cuisine", ...NUTRIMENTS].join(", ");

/** Les Constituants actuels d'un Repas déjà analysé (base d'une relance) ; aucun pour un Repas en attente. */
async function constituantsActuels(supabase: SupabaseClient, repas: RepasAAnalyser): Promise<Constituant[]> {
  if (repas.statut !== "analyse") return [];
  const { data, error } = await supabase
    .from("constituants")
    .select(COLONNES_CONSTITUANT)
    .eq("repas_id", repas.id)
    .order("position");
  if (error) throw new Error(error.message);
  return data as unknown as Constituant[];
}

/**
 * Le Plat cuisiné dont vient la part (ticket 36c), avec ses ingrédients et son texte dicté (ticket 37) ; null pour un
 * Repas ordinaire, ou si le Plat cuisiné a été supprimé entre-temps.
 */
async function platCuisineDuRepas(supabase: SupabaseClient, platCuisineId: string | null): Promise<PlatCuisine | null> {
  if (!platCuisineId) return null;
  const { data, error } = await supabase
    .from("plats_cuisines")
    .select("nom, cuisine_le, poids_cuit_g, texte_dicte, ingredients:ingredients_de_plat_cuisine (nom, quantite)")
    .eq("id", platCuisineId)
    .order("position", { referencedTable: "ingredients_de_plat_cuisine" })
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { poids_cuit_g: poids, ...reste } = data as unknown as PlatCuisine;
  // PostgREST rend un numeric en nombre ; null reste null.
  return { ...reste, poids_cuit_g: poids === null ? null : Number(poids) };
}

/**
 * Ce qui reste des Objectifs de la Journée sans compter ce Repas : les totaux du jour (vue SQL, Repas analysés
 * seulement) moins les Constituants actuels de ce Repas, pour qu'une relance ne se compte pas elle-même.
 */
async function objectifsRestantsSansCeRepas(
  supabase: SupabaseClient,
  repas: RepasAAnalyser,
  actuels: Constituant[],
): Promise<ObjectifsJournaliers | null> {
  const objectifs = await supabase.from("objectifs_journaliers").select(COLONNES_OBJECTIFS).maybeSingle();
  if (objectifs.error) throw new Error(objectifs.error.message);
  if (!objectifs.data) return null;

  const totaux = await supabase
    .from("totaux_du_jour")
    .select(COLONNES_NUTRIMENTS)
    .eq("journee", repas.journee)
    .maybeSingle();
  if (totaux.error) throw new Error(totaux.error.message);
  const consommes = retirerValeurs((totaux.data as ValeursNutritionnelles | null) ?? RIEN, totauxDuRepas(actuels));
  return objectifsRestants(objectifs.data as ObjectifsJournaliers, consommes);
}

Deno.serve(async (requete) => {
  if (requete.method !== "POST") return Response.json({ erreur: "POST attendu" }, { status: 405 });

  const corps = await requete.json().catch(() => null);
  const repasId = corps?.repas_id;
  if (typeof repasId !== "string") return Response.json({ erreur: "repas_id manquant" }, { status: 400 });

  // La passerelle vérifie déjà le jeton (verify_jwt) ; on refuse quand même explicitement un appel sans session.
  const autorisation = requete.headers.get("Authorization");
  if (!autorisation) return Response.json({ erreur: "Session requise" }, { status: 401 });

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, clePublique(), {
    global: { headers: { Authorization: autorisation } },
    auth: { persistSession: false },
  });

  const { data: repas } = await supabase
    .from("repas")
    .select("id, description, photo_chemin, precision, type_repas, journee, statut, plat_cuisine_id")
    .eq("id", repasId)
    .maybeSingle();
  if (!repas) return Response.json({ erreur: "Repas introuvable" }, { status: 404 });

  // « Vérifier sur le web » (ticket 30) : seulement sur demande, et au plus 10 fois sur 24 heures. Réservée une fois
  // le Repas trouvé ; une analyse qui échoue ensuite reste comptée (l'appel à l'IA a pu être payé).
  const verificationSurLeWeb = corps?.verifier_sur_le_web === true;
  if (verificationSurLeWeb) {
    const { data: accordee, error } = await supabase.rpc("reserver_verification_web");
    if (error) return Response.json({ erreur: "Vérification sur le web impossible, réessaie plus tard." }, { status: 500 });
    if (!accordee) {
      return Response.json(
        { erreur: "Tu as déjà fait 10 vérifications sur le web en 24 heures : réessaie demain." },
        { status: 429 },
      );
    }
  }

  try {
    const actuels = await constituantsActuels(supabase, repas);
    const platCuisine = await platCuisineDuRepas(supabase, repas.plat_cuisine_id);
    const analyse = await iaDepuisEnvironnement(await choixDesModeles(supabase, null)).analyserRepas({
      description: repas.description,
      photo: await lirePhoto(supabase, repas.photo_chemin),
      precision: repas.precision,
      constituantsActuels: actuels,
      typeDeRepas: repas.type_repas,
      objectifsRestants: await objectifsRestantsSansCeRepas(supabase, repas, actuels),
      reglesDuMedecin: await reglesActives(supabase, null),
      verificationSurLeWeb,
      platCuisine,
    });
    // Enregistre aussi, à la première analyse réussie d'une part de Plat cuisiné, le Plat « … : ma part » (SQL).
    const { error } = await supabase.rpc("enregistrer_analyse", {
      p_repas_id: repas.id,
      p_constituants: analyse.constituants,
      p_commentaire: analyse.commentaire,
      p_confiance: plafonnerLaConfiance(analyse.confiance, platCuisine),
    });
    if (error) throw new Error(error.message);
    return Response.json({ repas_id: repas.id, statut: "analyse" });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("analyser-repas :", message);
    // Sur le Repas, la raison lisible (affichée dans sa fiche) ; le détail technique reste dans les journaux.
    const raison = raisonPourLUtilisateur(e) ?? "erreur interne, réessaie plus tard";
    await supabase.from("repas").update({ erreur_analyse: raison }).eq("id", repas.id);
    return Response.json({ erreur: messageDEchecIA("L'analyse", e) }, { status: 502 });
  }
});
