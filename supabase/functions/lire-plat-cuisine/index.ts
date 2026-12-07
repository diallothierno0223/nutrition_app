// Lit un Plat cuisiné décrit en une phrase (« Décris ta marmite », ticket 37) et rend de quoi remplir le formulaire
// « J'ai cuisiné » : { nom, ingredients [{ nom, quantite }], poids_cuit_g }. Rien n'est enregistré : l'utilisateur
// relit, corrige, puis enregistre le Plat cuisiné (avec ce texte) par enregistrer_plat_cuisine.
// Entrée : POST { texte }. La session de l'appelant est exigée (elle sert aussi à lire son choix de Modèle d'IA).
import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import { TEXTE_DICTE_MAX } from "../../../noyau/index.ts";
import { clePublique } from "../_shared/cles.ts";
import { iaDepuisEnvironnement } from "../_shared/ia.ts";
import { choixDesModeles } from "../_shared/modeles.ts";
import { messageDEchecIA } from "../_shared/openrouter.ts";

Deno.serve(async (requete) => {
  if (requete.method !== "POST") return Response.json({ erreur: "POST attendu" }, { status: 405 });

  // La passerelle vérifie déjà le jeton (verify_jwt) ; on refuse quand même explicitement un appel sans session.
  const autorisation = requete.headers.get("Authorization");
  if (!autorisation) return Response.json({ erreur: "Session requise" }, { status: 401 });

  const corps = await requete.json().catch(() => null);
  const texte = typeof corps?.texte === "string" ? corps.texte.trim() : null;
  if (texte === null) return Response.json({ erreur: "texte manquant" }, { status: 400 });
  if (!texte) return Response.json({ erreur: "Décris d'abord ta marmite : ce que tu as mis, avec les quantités." }, { status: 400 });
  if (texte.length > TEXTE_DICTE_MAX) {
    return Response.json({ erreur: `Ta description dépasse ${TEXTE_DICTE_MAX} caractères : raccourcis-la.` }, { status: 400 });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, clePublique(), {
    global: { headers: { Authorization: autorisation } },
    auth: { persistSession: false },
  });
  // Une session invalide est refusée ici, avant tout appel payant à l'IA.
  const jeton = autorisation.replace(/^Bearer\s+/i, "");
  const { data: utilisateur, error: erreurDeSession } = await supabase.auth.getUser(jeton);
  if (erreurDeSession || !utilisateur.user) return Response.json({ erreur: "Session requise" }, { status: 401 });

  try {
    const lu = await iaDepuisEnvironnement(await choixDesModeles(supabase, null)).lirePlatCuisine({ texte });
    return Response.json(lu);
  } catch (e) {
    console.error("lire-plat-cuisine :", e instanceof Error ? e.message : String(e));
    return Response.json({ erreur: messageDEchecIA("La lecture de ta marmite", e) }, { status: 502 });
  }
});
