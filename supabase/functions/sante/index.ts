// Vérification de bout en bout : la fonction répond, utilise le noyau métier, et lit les consignes de l'IA (`prompts/`,
// embarquées au déploiement). Le mode IA est indiqué, jamais les clés.
// La session est exigée par la passerelle Supabase (verify_jwt, activé par défaut), pas par ce code.
import { NUTRIMENTS_AVEC_OBJECTIF, emplacementsDe, sensDuNutriment } from "../../../noyau/index.ts";
import { NOMS_DE_CONSIGNES, chargerConsignes } from "../_shared/consignes.ts";

Deno.serve(async () => {
  const sens = Object.fromEntries(NUTRIMENTS_AVEC_OBJECTIF.map((n) => [n, sensDuNutriment(n)]));
  const consignes = Object.fromEntries(
    await Promise.all(
      NOMS_DE_CONSIGNES.map(async (nom) => {
        try {
          const fichier = await chargerConsignes(nom);
          return [nom, { action: fichier.action, emplacements: emplacementsDe(fichier.demande) }];
        } catch (e) {
          console.error(`consignes « ${nom} » :`, e);
          return [nom, { erreur: "illisible" }];
        }
      }),
    ),
  );
  const pret = Object.values(consignes).every((c) => !("erreur" in c));
  return Response.json({ statut: pret ? "ok" : "consignes illisibles", ia: Deno.env.get("IA_MODE") ?? "non défini", sens, consignes });
});
