import { describe, expect, it } from "vitest";
import {
  INGREDIENTS_LUS_MAX,
  JOURS_DES_PLATS_CUISINES_RECENTS,
  TEXTE_DICTE_MAX,
  classerPlatsCuisines,
  descriptionDeLaPart,
  formulaireDejaRempli,
  ingredientsDeLaRecette,
  lirePlatCuisineDicte,
  lirePlatCuisineSaisi,
  plafonnerLaConfiance,
  remplirAvecLaLecture,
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
    texteDicte: "",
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
      texte_dicte: null,
      ingredients: [
        { nom: "Huile de palme", quantite: "3 louches" },
        { nom: "Poulet", quantite: "800 g" },
      ],
    });
  });

  it("garde le texte dicté (« Décris ta marmite »), sans les espaces autour", () => {
    expect(lirePlatCuisineSaisi({ ...saisie, texteDicte: "  Mafé avec 800 g de poulet\n " }).texte_dicte).toBe(
      "Mafé avec 800 g de poulet",
    );
  });

  it("refuse un texte dicté trop long", () => {
    expect(() => lirePlatCuisineSaisi({ ...saisie, texteDicte: "a".repeat(TEXTE_DICTE_MAX + 1) })).toThrow(
      `Ta description dépasse ${TEXTE_DICTE_MAX} caractères : raccourcis-la.`,
    );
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

describe("lecture d'un Plat cuisiné dicté (ticket 37)", () => {
  const reponse = {
    nom: " Mafé ",
    ingredients: [
      { nom: "Poulet", quantite: "4 cuisses" },
      { nom: " Pâte\n d'arachide ", quantite: " 200   g " },
    ],
    poids_cuit_g: 2300,
  };

  it("garde le nom, les ingrédients (ramenés à une ligne) et le poids de la marmite cuite", () => {
    expect(lirePlatCuisineDicte(reponse)).toEqual({
      nom: "Mafé",
      ingredients: [
        { nom: "Poulet", quantite: "4 cuisses" },
        { nom: "Pâte d'arachide", quantite: "200 g" },
      ],
      poids_cuit_g: 2300,
    });
  });

  it("un poids cuit à 0 (non dit) devient inconnu ; un poids est arrondi au gramme", () => {
    expect(lirePlatCuisineDicte({ ...reponse, poids_cuit_g: 0 }).poids_cuit_g).toBeNull();
    expect(lirePlatCuisineDicte({ ...reponse, poids_cuit_g: 2300.4 }).poids_cuit_g).toBe(2300);
  });

  it("relit sa propre sortie : l'app relit ce que la fonction a déjà lu, poids cuit inconnu compris", () => {
    const parLaFonction = lirePlatCuisineDicte({ ...reponse, poids_cuit_g: 0 });
    expect(lirePlatCuisineDicte(parLaFonction)).toEqual(parLaFonction);
  });

  it("ignore les ingrédients sans nom ; une quantité non dite reste vide, à compléter dans le formulaire", () => {
    const lu = lirePlatCuisineDicte({
      ...reponse,
      ingredients: [{ nom: " ", quantite: "2 louches" }, { nom: "Sel", quantite: "" }],
    });
    expect(lu.ingredients).toEqual([{ nom: "Sel", quantite: "" }]);
  });

  it("garde au plus 30 ingrédients", () => {
    expect(INGREDIENTS_LUS_MAX).toBe(30);
    const nombreux = Array.from({ length: 40 }, (_, i) => ({ nom: `Ingrédient ${i}`, quantite: "1 g" }));
    expect(lirePlatCuisineDicte({ ...reponse, ingredients: nombreux }).ingredients).toHaveLength(30);
  });

  it("rend une liste vide quand aucun ingrédient n'est reconnu (l'appelant le dit à l'utilisateur)", () => {
    expect(lirePlatCuisineDicte({ nom: "", ingredients: [], poids_cuit_g: 0 }).ingredients).toEqual([]);
  });

  it.each([
    [null],
    [{ ...reponse, nom: 3 }],
    [{ ...reponse, ingredients: "poulet" }],
    [{ ...reponse, ingredients: [{ nom: "Poulet" }] }],
    [{ ...reponse, poids_cuit_g: -5 }],
    [{ ...reponse, poids_cuit_g: "2 kg" }],
  ])("refuse une réponse mal formée (%o)", (brut) => {
    expect(() => lirePlatCuisineDicte(brut)).toThrow(/Lecture de l'IA invalide/);
  });
});

describe("formulaire « J'ai cuisiné » rempli par l'IA (ticket 37)", () => {
  const vide = { nom: "", poidsCuit: "", ingredients: [{ nom: "", quantite: "" }] };
  const lu = { nom: "Mafé", ingredients: [{ nom: "Poulet", quantite: "4 cuisses" }], poids_cuit_g: 2300.5 };

  it("un formulaire vide (ou une seule ligne vide) n'a rien à confirmer", () => {
    expect(formulaireDejaRempli(vide)).toBe(false);
    expect(formulaireDejaRempli({ ...vide, ingredients: [] })).toBe(false);
  });

  it("des lignes, un nom ou un poids déjà saisis demandent une confirmation avant d'être remplacés", () => {
    expect(formulaireDejaRempli({ ...vide, nom: "Mafé" })).toBe(true);
    expect(formulaireDejaRempli({ ...vide, poidsCuit: "2400" })).toBe(true);
    expect(formulaireDejaRempli({ ...vide, ingredients: [{ nom: "", quantite: "3 louches" }] })).toBe(true);
  });

  it("remplace les ingrédients, le nom et le poids par ce que l'IA a lu", () => {
    expect(remplirAvecLaLecture({ ...vide, nom: "Ancien", poidsCuit: "1000" }, lu)).toEqual({
      nom: "Mafé",
      poidsCuit: "2300,5",
      ingredients: [{ nom: "Poulet", quantite: "4 cuisses" }],
    });
  });

  it("garde le nom et le poids déjà saisis quand le texte ne les dit pas", () => {
    expect(
      remplirAvecLaLecture({ ...vide, nom: "Mafé de la Recette", poidsCuit: "2400" }, { ...lu, nom: "", poids_cuit_g: null }),
    ).toEqual({ nom: "Mafé de la Recette", poidsCuit: "2400", ingredients: [{ nom: "Poulet", quantite: "4 cuisses" }] });
  });
});
