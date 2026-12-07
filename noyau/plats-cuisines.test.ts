import { describe, expect, it } from "vitest";
import {
  JOURS_DES_PLATS_CUISINES_RECENTS,
  classerPlatsCuisines,
  descriptionDeLaPart,
  ingredientsDeLaRecette,
  lirePlatCuisineSaisi,
  plafonnerLaConfiance,
  type IndiceDeConfiance,
} from "./index.ts";

const ingredient = (nom: string, quantite: number, unite: "g" | "ml", equivalent_cuisine = "") => ({
  nom, quantite, unite, equivalent_cuisine,
  calories: 0, proteines: 0, glucides: 0, sucres: 0, sucres_libres: 0, lipides: 0, ags: 0, fibres: 0, sel: 0,
});

describe("Plats cuisinés récents et plus anciens", () => {
  const plat = (id: string, cuisine_le: string) => ({ id, cuisine_le });

  it("garde en haut les plats cuisinés il y a 14 jours au plus, du plus récent au plus ancien", () => {
    expect(JOURS_DES_PLATS_CUISINES_RECENTS).toBe(14);
    const { recents, plusAnciens } = classerPlatsCuisines(
      [plat("a", "2026-11-20"), plat("b", "2026-12-07"), plat("c", "2026-11-23"), plat("d", "2026-11-22")],
      "2026-12-07",
    );
    expect(recents.map((p) => p.id)).toEqual(["b", "c"]);
    expect(plusAnciens.map((p) => p.id)).toEqual(["d", "a"]);
  });

  it("compte un plat daté dans le futur (erreur de date) parmi les récents", () => {
    const { recents, plusAnciens } = classerPlatsCuisines([plat("a", "2026-12-09")], "2026-12-07");
    expect(recents).toHaveLength(1);
    expect(plusAnciens).toEqual([]);
  });
});

describe("saisie préremplie depuis une Recette (« Je l'ai cuisinée »)", () => {
  it("reprend chaque ingrédient de la Recette, pour toutes ses portions, avec son équivalent en cuisine (nombre sans espace, facile à corriger)", () => {
    expect(
      ingredientsDeLaRecette({
        ingredients: [ingredient("Huile d'arachide", 30, "ml", "2 c. à soupe"), ingredient("Poulet", 1500, "g")],
      }),
    ).toEqual([
      { nom: "Huile d'arachide", quantite: "30 ml (2 c. à soupe)" },
      { nom: "Poulet", quantite: "1500 g" },
    ]);
  });
});

describe("lecture d'un Plat cuisiné saisi", () => {
  const saisie = {
    nom: "  Mafé  ",
    cuisineLe: "2026-12-07",
    poidsCuit: "",
    ingredients: [
      { nom: "Huile de palme", quantite: "3 louches" },
      { nom: "", quantite: "" },
      { nom: " Poulet ", quantite: " 800 g " },
    ],
  };

  it("garde le nom, la date et les ingrédients remplis ; sans poids cuit, il est inconnu", () => {
    expect(lirePlatCuisineSaisi(saisie)).toEqual({
      nom: "Mafé",
      cuisine_le: "2026-12-07",
      poids_cuit_g: null,
      ingredients: [
        { nom: "Huile de palme", quantite: "3 louches" },
        { nom: "Poulet", quantite: "800 g" },
      ],
    });
  });

  it("lit le poids de la marmite cuite en grammes, virgule acceptée", () => {
    expect(lirePlatCuisineSaisi({ ...saisie, poidsCuit: "2400,5" }).poids_cuit_g).toBe(2400.5);
  });

  it.each([
    [{ nom: " " }, "Donne un nom au plat cuisiné."],
    [{ cuisineLe: "" }, "Choisis la date de cuisson."],
    [{ ingredients: [{ nom: "", quantite: "" }] }, "Ajoute au moins un ingrédient."],
    [{ ingredients: [{ nom: "Poulet", quantite: " " }] }, "Indique la quantité de « Poulet »."],
    [{ ingredients: [{ nom: "", quantite: "2 louches" }] }, "Nomme l'ingrédient de « 2 louches »."],
    [{ poidsCuit: "beaucoup" }, "Le poids de la marmite cuite doit être un nombre de grammes positif."],
    [{ poidsCuit: "0" }, "Le poids de la marmite cuite doit être un nombre de grammes positif."],
  ])("refuse une saisie incomplète (%o)", (changement, message) => {
    expect(() => lirePlatCuisineSaisi({ ...saisie, ...changement })).toThrow(message);
  });
});

describe("description d'une part de Plat cuisiné", () => {
  it("nomme le plat, la part, puis ce qui n'était pas dans la marmite", () => {
    expect(descriptionDeLaPart("Mafé", " 300 g de sauce ", " 150 g de riz cuit à part ")).toBe(
      "Mafé : 300 g de sauce. En plus : 150 g de riz cuit à part",
    );
    expect(descriptionDeLaPart("Mafé", "300 g de sauce", " ")).toBe("Mafé : 300 g de sauce");
  });
});

describe("Indice de confiance d'une part de Plat cuisiné", () => {
  const haute: IndiceDeConfiance = { niveau: "haute", raison: "Marmite et part pesées.", a_preciser: null };

  it("ne dépasse pas moyenne sans le poids de la marmite cuite", () => {
    expect(plafonnerLaConfiance(haute, { poids_cuit_g: null })).toEqual({
      niveau: "moyenne",
      raison: "Poids de la marmite cuite inconnu : évaporation estimée.",
      a_preciser: "Le poids de la marmite cuite.",
    });
  });

  it("reste tel quel avec le poids cuit, hors Plat cuisiné, ou déjà sous haute", () => {
    expect(plafonnerLaConfiance(haute, { poids_cuit_g: 2400 })).toEqual(haute);
    expect(plafonnerLaConfiance(haute, null)).toEqual(haute);
    const basse: IndiceDeConfiance = { niveau: "basse", raison: "Part non pesée.", a_preciser: "Le poids de ta part." };
    expect(plafonnerLaConfiance(basse, { poids_cuit_g: null })).toEqual(basse);
  });
});
