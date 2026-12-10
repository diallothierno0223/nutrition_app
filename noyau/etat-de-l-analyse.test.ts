import { describe, expect, it } from "vitest";
import { ANALYSE_EN_COURS_MAX_MS, etatDeLAnalyse } from "./etat-de-l-analyse.ts";

// L'analyse tourne en tâche de fond sur le serveur : l'app ne l'attend que quelques secondes, puis lit son état
// sur le Repas. Lancée il y a moins de 3 minutes, elle est en cours ; au-delà, elle n'a pas abouti.
const maintenant = new Date("2026-12-10T12:00:00Z");
const ilYa = (ms: number) => new Date(maintenant.getTime() - ms).toISOString();
const aFaire = { statut: "en_attente", erreur_analyse: null, analyse_lancee_le: null } as const;

describe("état de l'analyse d'un Repas", () => {
  it("à faire tant qu'elle n'a pas été lancée", () => {
    expect(etatDeLAnalyse(aFaire, maintenant)).toEqual({ etat: "a_faire", raison: null });
  });

  it("en cours quand elle a été lancée il y a moins de 3 minutes", () => {
    expect(ANALYSE_EN_COURS_MAX_MS).toBe(3 * 60_000);
    expect(etatDeLAnalyse({ ...aFaire, analyse_lancee_le: ilYa(5_000) }, maintenant).etat).toBe("en_cours");
  });

  it("en cours aussi quand une relance refait l'analyse d'un Repas déjà analysé", () => {
    const relance = { statut: "analyse", erreur_analyse: null, analyse_lancee_le: ilYa(30_000) } as const;
    expect(etatDeLAnalyse(relance, maintenant).etat).toBe("en_cours");
  });

  it("faite quand le Repas est analysé", () => {
    expect(etatDeLAnalyse({ ...aFaire, statut: "analyse" }, maintenant)).toEqual({ etat: "faite", raison: null });
  });

  it("échouée avec la raison notée par le serveur", () => {
    expect(etatDeLAnalyse({ ...aFaire, erreur_analyse: "crédit OpenRouter épuisé" }, maintenant)).toEqual({
      etat: "echouee",
      raison: "crédit OpenRouter épuisé",
    });
  });

  it("échouée quand elle a été lancée il y a plus de 3 minutes sans résultat (le serveur a été interrompu)", () => {
    expect(etatDeLAnalyse({ ...aFaire, analyse_lancee_le: ilYa(ANALYSE_EN_COURS_MAX_MS + 1) }, maintenant)).toEqual({
      etat: "echouee",
      raison: "l'analyse n'a pas abouti",
    });
  });

  it("une relance qui échoue sur un Repas analysé est échouée (ses Constituants restent ceux d'avant)", () => {
    const relance = { statut: "analyse", erreur_analyse: "aucune réponse en 130 s", analyse_lancee_le: null } as const;
    expect(etatDeLAnalyse(relance, maintenant)).toEqual({ etat: "echouee", raison: "aucune réponse en 130 s" });
  });

  it("une relance interrompue laisse le Repas analysé tel qu'il était", () => {
    const relance = { statut: "analyse", erreur_analyse: null, analyse_lancee_le: ilYa(10 * 60_000) } as const;
    expect(etatDeLAnalyse(relance, maintenant).etat).toBe("faite");
  });
});
