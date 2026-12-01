import { describe, expect, it } from "vitest";
import {
  NUTRIMENTS,
  NUTRIMENTS_AVEC_OBJECTIF,
  aUnObjectif,
  explicationDuNutriment,
  libelleDuNutriment,
  plafondDeSucresLibres,
  sensDuNutriment,
  uniteDuNutriment,
} from "./index.ts";

describe("unités des nutriments", () => {
  it("compte les calories en kcal et le reste en grammes", () => {
    expect(NUTRIMENTS.map(uniteDuNutriment)).toEqual(["kcal", "g", "g", "g", "g", "g", "g", "g", "g"]);
  });
});

describe("libellés des nutriments", () => {
  it("donne le libellé affiché de chaque nutriment", () => {
    expect(NUTRIMENTS.map(libelleDuNutriment)).toEqual([
      "Calories",
      "Protéines",
      "Glucides",
      "Sucres totaux",
      "Sucres libres",
      "Lipides",
      "AGS",
      "Fibres",
      "Sel",
    ]);
  });

  it("explique brièvement ce que comptent les sucres libres et les sucres totaux", () => {
    expect(explicationDuNutriment("sucres_libres")).toBe("sucre ajouté, miel, sirops, jus de fruits");
    expect(explicationDuNutriment("sucres")).toBe("fruits et lait compris, pour information");
    expect(explicationDuNutriment("sel")).toBeNull();
  });
});

describe("sens des nutriments", () => {
  it("suit 9 nutriments : les 8 de la V1 et les sucres libres", () => {
    expect(NUTRIMENTS).toEqual([
      "calories",
      "proteines",
      "glucides",
      "sucres",
      "sucres_libres",
      "lipides",
      "ags",
      "fibres",
      "sel",
    ]);
  });

  it("traite les AGS, les Sucres libres et le Sel comme des Plafonds", () => {
    expect(sensDuNutriment("ags")).toBe("plafond");
    expect(sensDuNutriment("sucres_libres")).toBe("plafond");
    expect(sensDuNutriment("sel")).toBe("plafond");
  });

  it("traite les Protéines et les Fibres comme des Cibles", () => {
    expect(sensDuNutriment("proteines")).toBe("cible");
    expect(sensDuNutriment("fibres")).toBe("cible");
  });

  it("traite Calories, Glucides et Lipides comme des Plages", () => {
    expect(sensDuNutriment("calories")).toBe("plage");
    expect(sensDuNutriment("glucides")).toBe("plage");
    expect(sensDuNutriment("lipides")).toBe("plage");
  });
});

describe("nutriments avec Objectif", () => {
  it("donne un Objectif à tous les nutriments sauf les Sucres totaux, affichés pour information", () => {
    expect(NUTRIMENTS_AVEC_OBJECTIF).toEqual(NUTRIMENTS.filter((n) => n !== "sucres"));
    expect(aUnObjectif("sucres")).toBe(false);
    expect(aUnObjectif("sucres_libres")).toBe(true);
  });
});

describe("plafond de sucres libres (OMS : moins de 10 % de l'énergie)", () => {
  it("vaut 10 % de l'Objectif de calories, à 4 kcal par gramme, arrondi au gramme inférieur", () => {
    expect(plafondDeSucresLibres(2000)).toBe(50);
    expect(plafondDeSucresLibres(2500)).toBe(62); // 62,5 : jamais au-dessus des 10 %
    expect(plafondDeSucresLibres(2210)).toBe(55); // 55,25
  });
});
