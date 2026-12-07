import { describe, expect, it } from "vitest";
import { indiceSurLaCarte, libelleDeConfiance, lireAnalyseRepas } from "./index.ts";

const constituantValide = {
  nom: "Riz blanc cuit",
  quantite: 150,
  unite: "g",
  equivalent_cuisine: "1 bol",
  calories: 195,
  proteines: 4,
  glucides: 42,
  sucres: 0.1,
  sucres_libres: 0,
  lipides: 0.5,
  ags: 0.1,
  fibres: 0.6,
  sel: 0,
};

const confianceValide = {
  niveau: "basse",
  raison: "Photo seule : quantité d'huile inconnue.",
  a_preciser: "La quantité d'huile mise dans la sauce.",
};

const analyseValide = { constituants: [constituantValide], commentaire: "Point fort : peu gras.", confiance: confianceValide };

describe("lecture d'une analyse de l'IA", () => {
  it("accepte une analyse bien formée", () => {
    expect(lireAnalyseRepas(analyseValide)).toEqual(analyseValide);
  });

  it("limite le Commentaire du repas à 10 lignes", () => {
    const douzeLignes = Array.from({ length: 12 }, (_, i) => `Ligne ${i + 1}`).join("\n");
    const analyse = lireAnalyseRepas({ ...analyseValide, commentaire: douzeLignes });
    expect(analyse.commentaire.split("\n")).toHaveLength(10);
    expect(analyse.commentaire.endsWith("Ligne 10")).toBe(true);
  });

  it("refuse une analyse sans Constituant", () => {
    expect(() => lireAnalyseRepas({ ...analyseValide, constituants: [] })).toThrow();
  });

  it("refuse un nutriment manquant", () => {
    const { ags: _ags, ...sansAgs } = constituantValide;
    expect(() => lireAnalyseRepas({ ...analyseValide, constituants: [sansAgs] })).toThrow(/ags/);
  });

  it("refuse une valeur négative", () => {
    expect(() => lireAnalyseRepas({ ...analyseValide, constituants: [{ ...constituantValide, sel: -1 }] })).toThrow(/sel/);
  });

  it("refuse des sucres libres manquants", () => {
    const { sucres_libres: _libres, ...sansLibres } = constituantValide;
    expect(() => lireAnalyseRepas({ ...analyseValide, constituants: [sansLibres] })).toThrow(/sucres_libres/);
  });

  it("ramène les sucres libres aux sucres totaux quand l'IA les dépasse (un sucre libre est aussi un sucre)", () => {
    const soda = { ...constituantValide, nom: "Soda", sucres: 35, sucres_libres: 35.4 };
    const [lu] = lireAnalyseRepas({ ...analyseValide, constituants: [soda] }).constituants;
    expect(lu).toMatchObject({ sucres: 35, sucres_libres: 35 });
  });

  it("refuse une unité autre que g ou ml", () => {
    expect(() => lireAnalyseRepas({ ...analyseValide, constituants: [{ ...constituantValide, unite: "louche" }] })).toThrow(/unite/);
  });

  it("refuse une réponse qui n'est pas un objet", () => {
    expect(() => lireAnalyseRepas("du texte")).toThrow();
    expect(() => lireAnalyseRepas(null)).toThrow();
  });

  it("ignore les champs inattendus", () => {
    const analyse = lireAnalyseRepas({
      ...analyseValide,
      intrus: true,
      constituants: [{ ...constituantValide, intrus: "x" }],
    });
    expect(analyse).toEqual(analyseValide);
  });
});

describe("Indice de confiance (ticket 36a)", () => {
  const avec = (confiance: unknown) => lireAnalyseRepas({ ...analyseValide, confiance });

  it("lit le niveau, la raison et ce qu'il faut préciser", () => {
    expect(avec(confianceValide).confiance).toEqual(confianceValide);
  });

  it("n'a rien à préciser quand la confiance est haute", () => {
    const lue = avec({ niveau: "haute", raison: "Quantités pesées.", a_preciser: "Rien." }).confiance;
    expect(lue).toEqual({ niveau: "haute", raison: "Quantités pesées.", a_preciser: null });
  });

  it("garde une raison et une chose à préciser d'une ligne, sans blancs autour", () => {
    const lue = avec({ niveau: "moyenne", raison: "  Huile estimée.\nDétail en trop  ", a_preciser: "  \n " }).confiance;
    expect(lue).toEqual({ niveau: "moyenne", raison: "Huile estimée.", a_preciser: null });
  });

  it("accepte « à préciser » absent (null)", () => {
    expect(avec({ ...confianceValide, a_preciser: null }).confiance.a_preciser).toBeNull();
  });

  it("refuse un niveau inconnu, comme une unité inconnue", () => {
    expect(() => avec({ ...confianceValide, niveau: "excellente" })).toThrow(/niveau/);
  });

  it("refuse une analyse sans Indice de confiance", () => {
    const { confiance: _confiance, ...sansConfiance } = analyseValide;
    expect(() => lireAnalyseRepas(sansConfiance)).toThrow(/confiance/);
  });

  it("refuse une raison qui n'est pas un texte", () => {
    expect(() => avec({ ...confianceValide, raison: 3 })).toThrow(/raison/);
  });

  it("donne un libellé pour la fiche, et n'affiche sur la carte que les niveaux moyen et bas", () => {
    expect(libelleDeConfiance("haute")).toBe("Confiance haute");
    expect(indiceSurLaCarte("haute")).toBeNull();
    expect(indiceSurLaCarte(null)).toBeNull();
    expect(indiceSurLaCarte("moyenne")).toBe("Confiance moyenne");
    expect(indiceSurLaCarte("basse")).toBe("Confiance basse");
  });
});
