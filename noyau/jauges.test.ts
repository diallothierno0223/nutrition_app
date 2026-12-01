import { describe, expect, it } from "vitest";
import { etatDeJauge, jaugeDe, jaugeHydratation, objectifDe, objectifsRestants } from "./index.ts";

describe("état d'une jauge de Plafond (AGS, Sel)", () => {
  it("reste normale sous 80 %", () => {
    expect(etatDeJauge("ags", 15.8, 20).etat).toBe("normal"); // 79 %
  });

  it("signale l'approche dès 80 % et jusqu'à 100 % inclus", () => {
    expect(etatDeJauge("ags", 16, 20).etat).toBe("approche");
    expect(etatDeJauge("sel", 5, 5).etat).toBe("approche");
  });

  it("signale le dépassement au-delà de 100 %", () => {
    expect(etatDeJauge("ags", 20.2, 20).etat).toBe("depasse"); // 101 %
  });
});

describe("état d'une jauge de Plage (Calories, Glucides, Lipides)", () => {
  it("est normale entre 90 % et 110 % inclus", () => {
    expect(etatDeJauge("calories", 2250, 2500).etat).toBe("normal");
    expect(etatDeJauge("calories", 2750, 2500).etat).toBe("normal");
  });

  it("signale un dépassement au-dessus de 110 %", () => {
    expect(etatDeJauge("glucides", 331, 300).etat).toBe("depasse");
  });

  it("signale un manque en dessous de 90 %", () => {
    expect(etatDeJauge("lipides", 89, 100).etat).toBe("en_dessous");
  });
});

describe("état d'une jauge de Cible (Protéines, Fibres)", () => {
  it("ne déclenche jamais d'alerte en journée", () => {
    expect(etatDeJauge("fibres", 0, 30).etat).toBe("normal");
    expect(etatDeJauge("proteines", 200, 90).etat).toBe("normal");
  });
});

describe("jauge en général", () => {
  it("donne la progression en pourcentage de l'Objectif", () => {
    expect(etatDeJauge("fibres", 15, 30).pourcentage).toBe(50);
  });

  it("n'a pas d'état sans Objectif défini", () => {
    expect(etatDeJauge("sel", 3, null)).toEqual({ etat: "sans_objectif", pourcentage: null });
    expect(etatDeJauge("sel", 3, 0)).toEqual({ etat: "sans_objectif", pourcentage: null });
  });
});

describe("jauge d'Hydratation (Cible)", () => {
  it("donne la progression sans jamais alerter en journée", () => {
    expect(jaugeHydratation(1250, 2000)).toEqual({ etat: "normal", pourcentage: 63 });
    expect(jaugeHydratation(0, 2000)).toEqual({ etat: "normal", pourcentage: 0 });
  });

  it("n'a pas d'état sans objectif d'eau", () => {
    expect(jaugeHydratation(500, null)).toEqual({ etat: "sans_objectif", pourcentage: null });
  });
});

describe("Objectifs restants", () => {
  it("retire du jour ce qui est déjà consommé, nutriment par nutriment", () => {
    const restants = objectifsRestants(
      { calories: 2500, proteines: 90, glucides: null, sucres_libres: 40, lipides: 85, ags: 20, fibres: 30, sel: 5 },
      { calories: 1200, proteines: 40, glucides: 150, sucres: 60, sucres_libres: 45, lipides: 50, ags: 22, fibres: 10.5, sel: 2 },
    );
    // Les sucres totaux n'ont pas d'Objectif : ils n'ont pas de reste.
    expect(restants).toEqual({
      calories: 1300, proteines: 50, glucides: null, sucres_libres: -5, lipides: 35, ags: -2, fibres: 19.5, sel: 3,
    });
  });
});

describe("jauge de n'importe quel nutriment (écrans qui listent les 9)", () => {
  const objectifs = { calories: 2000, proteines: 90, glucides: 250, sucres_libres: 50, lipides: 70, ags: 18, fibres: 30, sel: 5 };

  it("n'a jamais d'Objectif ni d'alerte pour les Sucres totaux", () => {
    expect(objectifDe(objectifs, "sucres")).toBeNull();
    expect(jaugeDe("sucres", 120, objectifDe(objectifs, "sucres"))).toEqual({ etat: "sans_objectif", pourcentage: null });
  });

  it("suit l'Objectif des autres nutriments", () => {
    expect(objectifDe(objectifs, "sucres_libres")).toBe(50);
    expect(jaugeDe("sucres_libres", 60, 50).etat).toBe("depasse");
  });
});

describe("jauge des Sucres libres (Plafond)", () => {
  it("passe au rouge au-delà de son plafond", () => {
    expect(etatDeJauge("sucres_libres", 51, 50).etat).toBe("depasse");
    expect(etatDeJauge("sucres_libres", 5, 50).etat).toBe("normal");
  });
});
