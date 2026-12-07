import { describe, expect, it } from "vitest";
import {
  NUTRIMENTS,
  alimentParCode,
  alimentsDeReference,
  chercherAliments,
  normaliserNom,
  tableDeReferenceEnTexte,
  valeursPour,
} from "./index.ts";

const aliments = alimentsDeReference();

describe("table de référence : données", () => {
  it("contient les aliments courants, chacun une seule fois, avec un code FAO et un nom français", () => {
    expect(aliments.length).toBeGreaterThanOrEqual(150);
    expect(new Set(aliments.map((a) => a.code)).size).toBe(aliments.length);
    for (const a of aliments) {
      expect(a.code).toMatch(/^\d\d_\d\d\d$/);
      expect(a.nom.length).toBeGreaterThan(2);
      expect(a.nom).not.toMatch(/\*|Editorial|resolve/);
      expect(["cru", "cuit", "tel quel"]).toContain(a.etat);
    }
  });

  it("donne les 9 nutriments, sucres et sucres libres absents (null, jamais 0 inventé)", () => {
    for (const a of aliments) {
      expect(Object.keys(a.pour100g).sort()).toEqual([...NUTRIMENTS].sort());
      expect(a.pour100g.sucres).toBeNull();
      expect(a.pour100g.sucres_libres).toBeNull();
      for (const n of ["calories", "proteines", "glucides", "lipides", "fibres", "sel"] as const) {
        expect(a.pour100g[n], `${a.code} ${n}`).not.toBeNull();
      }
    }
  });

  it("a des valeurs plausibles pour 100 g : grammes entre 0 et 100, AGS ≤ lipides, kcal ≤ 900", () => {
    for (const a of aliments) {
      const v = a.pour100g;
      for (const n of NUTRIMENTS) {
        const x = v[n];
        if (x === null) continue;
        expect(x, `${a.code} ${n}`).toBeGreaterThanOrEqual(0);
        if (n !== "calories") expect(x, `${a.code} ${n}`).toBeLessThanOrEqual(100);
      }
      expect(v.calories!, a.code).toBeLessThanOrEqual(900);
      const macros = v.proteines! + v.glucides! + v.lipides! + v.fibres!;
      expect(macros, `${a.code} somme des macronutriments`).toBeLessThanOrEqual(101);
      if (v.ags !== null) expect(v.ags, `${a.code} AGS`).toBeLessThanOrEqual(v.lipides! + 0.01);
    }
  });

  it("a des calories cohérentes avec 4/4/9 (et 2 pour les fibres) à ±15 % (±5 kcal pour les aliments très peu caloriques)", () => {
    for (const a of aliments) {
      const v = a.pour100g;
      const calcul = 4 * v.proteines! + 4 * v.glucides! + 9 * v.lipides! + 2 * v.fibres!;
      const ecart = Math.abs(v.calories! - calcul);
      expect(ecart, `${a.code} ${a.nom} : ${v.calories} kcal contre ${calcul.toFixed(0)}`).toBeLessThanOrEqual(
        Math.max(0.15 * calcul, 5),
      );
    }
  });

  it("donne environ 100 g de lipides à l'huile de palme rouge, dont environ la moitié d'AGS", () => {
    const palme = alimentParCode("11_004")!;
    expect(palme.pour100g.lipides).toBeGreaterThanOrEqual(99);
    expect(palme.pour100g.calories).toBeGreaterThanOrEqual(880);
    expect(palme.pour100g.ags).toBeGreaterThan(40);
    expect(palme.pour100g.ags).toBeLessThan(55);
  });

  it("calcule le sel à partir du sodium (× 2,5) : le sel de table en contient environ 97 g pour 100 g", () => {
    expect(alimentParCode("13_015")!.pour100g.sel).toBeCloseTo(97, 0);
    expect(alimentParCode("13_008")!.pour100g.sel).toBeGreaterThan(40); // bouillon-cube
  });

  it("indique l'état cru ou cuit, et donne les deux pour les aliments qu'on pèse crus", () => {
    expect(alimentParCode("01_036")!.etat).toBe("cru");
    expect(alimentParCode("01_069")!.etat).toBe("cuit");
    expect(alimentParCode("11_004")!.etat).toBe("tel quel");
  });
});

describe("table de référence : recherche", () => {
  it("trouve un aliment par son code", () => {
    expect(alimentParCode("06_026")!.nom).toBe("Arachide, pâte pure");
    expect(alimentParCode(" 06_026 ")!.code).toBe("06_026");
    expect(alimentParCode("99_999")).toBeNull();
  });

  it("normalise les noms : accents, casse, ligatures, apostrophes", () => {
    expect(normaliserNom("Pâte d’Arachide")).toBe("pate d arachide");
    expect(normaliserNom("ŒUF")).toBe("oeuf");
  });

  it("trouve un aliment par nom ou alias, sans tenir compte des accents ni de la casse", () => {
    expect(chercherAliments("SOUMBALA")[0]!.code).toBe("03_042");
    expect(chercherAliments("gari")[0]!.code).toBe("02_039");
    expect(chercherAliments("pate d'arachide")[0]!.code).toBe("06_026");
    expect(chercherAliments("Huile de palme")[0]!.code).toBe("11_004");
    expect(chercherAliments("oeuf dur")[0]!.code).toBe("08_002");
    expect(chercherAliments("œuf")[0]!.code).toBe("08_001");
  });

  it("met en tête l'alias exact, puis les noms qui commencent par la recherche, puis les autres", () => {
    const riz = chercherAliments("riz");
    expect(riz[0]!.code).toBe("01_036");
    expect(riz.map((a) => a.code)).toContain("01_069");
    expect(riz.every((a) => normaliserNom(`${a.nom} ${a.alias.join(" ")}`).includes("riz"))).toBe(true);
  });

  it("cherche tous les mots de la recherche, en début de mot", () => {
    const resultats = chercherAliments("feuilles manioc cuites");
    expect(resultats[0]!.code).toBe("04_028");
  });

  it("ne trouve rien pour une recherche vide ou inconnue", () => {
    expect(chercherAliments("")).toEqual([]);
    expect(chercherAliments("  ")).toEqual([]);
    expect(chercherAliments("caviar")).toEqual([]);
  });
});

describe("table de référence : calcul pour une quantité", () => {
  it("multiplie les valeurs pour 100 g par la quantité", () => {
    const v = valeursPour("11_004", 56)!; // environ 4 cuillères à soupe d'huile de palme
    expect(v.calories).toBeCloseTo(898 * 0.56, 5);
    expect(v.lipides).toBeCloseTo(99.8 * 0.56, 5);
    expect(v.ags).toBeCloseTo(48.5 * 0.56, 5);
    expect(v.sel).toBe(0);
  });

  it("laisse null ce que la table ne donne pas", () => {
    const v = valeursPour("01_069", 200)!;
    expect(v.sucres).toBeNull();
    expect(v.sucres_libres).toBeNull();
    expect(v.glucides).toBeGreaterThan(0);
  });

  it("donne 0 pour 0 g, null pour un code inconnu, et refuse une quantité négative ou invalide", () => {
    expect(valeursPour("06_026", 0)!.calories).toBe(0);
    expect(valeursPour("99_999", 100)).toBeNull();
    expect(() => valeursPour("06_026", -1)).toThrow(RangeError);
    expect(() => valeursPour("06_026", Number.NaN)).toThrow(RangeError);
  });
});

describe("table de référence : texte pour la consigne d'analyse (ticket 36b)", () => {
  const texte = tableDeReferenceEnTexte();
  const lignes = texte.split("\n");

  it("donne une ligne par aliment, avec la source FAO en tête", () => {
    expect(lignes[0]).toMatch(/FAO\/INFOODS.*Afrique de l'Ouest.*2019/);
    expect(lignes[0]).toMatch(/pour 100 g/);
    expect(lignes.length).toBe(aliments.length + 1);
  });

  it("écrit les valeurs pour 100 g d'un aliment, arrondies au dixième, sans les sucres que la table ne donne pas", () => {
    expect(texte).toContain("Huile de palme, rouge (tel quel) : 898 kcal, protéines 0, glucides 0, lipides 99,8, AGS 48,5, fibres 0, sel 0");
    expect(lignes.find((l) => l.startsWith("Riz, blanc, poli, cru (cru) : 351 kcal, protéines 6,8, glucides 78,6"))).toBeDefined();
    expect(texte).not.toMatch(/sucres/i);
  });
});
