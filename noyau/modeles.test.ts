import { describe, expect, it } from "vitest";
import {
  DATE_DES_PRIX,
  MODELES_D_IA,
  MODELE_PAR_DEFAUT,
  estUnModeleDIA,
  libelleDuPrix,
  lireChoixDesModeles,
  modelesAEssayer,
} from "./index.ts";

describe("liste des Modèles d'IA (ticket 35)", () => {
  it("propose six modèles connus, du moins cher au plus cher, sans deepseek ni Astra", () => {
    expect(MODELES_D_IA.map((m) => m.id)).toEqual([
      "openai/gpt-6-luna",
      "anthropic/claude-haiku-5.5",
      "openai/gpt-6.1-terra",
      "openai/gpt-6.2-sol",
      "anthropic/claude-sonnet-5.5",
      "google/gemini-4-hydrogen",
    ]);
    // Coût réel d'une analyse : Gemini réfléchit beaucoup, il coûte plus que Sonnet malgré un prix au token plus bas.
    const prix = MODELES_D_IA.flatMap((m) => (m.coutParAnalyse === null ? [] : [m.coutParAnalyse]));
    expect(prix).toEqual([...prix].sort((a, b) => a - b));
  });

  it("recommande gpt-6.1-terra par défaut, et prévient que gpt-6-luna est moins fiable sur photo", () => {
    expect(MODELE_PAR_DEFAUT).toBe("openai/gpt-6.1-terra");
    expect(MODELES_D_IA.find((m) => m.id === MODELE_PAR_DEFAUT)?.remarque).toMatch(/recommandé/i);
    expect(MODELES_D_IA.find((m) => m.id === "openai/gpt-6-luna")?.remarque).toMatch(/photo/i);
    expect(DATE_DES_PRIX).toBe("2026-11-30");
  });

  it("écrit le prix indicatif en dollars par million de tokens", () => {
    const terra = MODELES_D_IA.find((m) => m.id === "openai/gpt-6.1-terra")!;
    expect(libelleDuPrix(terra)).toBe("1 $ / 5 $ par million de tokens · environ 0,0055 $ par analyse");
    const haiku = MODELES_D_IA.find((m) => m.id === "anthropic/claude-haiku-5.5")!;
    expect(libelleDuPrix(haiku)).toBe("0,1 $ / 0,5 $ par million de tokens · environ 0,0012 $ par analyse");
    const sol = MODELES_D_IA.find((m) => m.id === "openai/gpt-6.2-sol")!;
    expect(libelleDuPrix(sol)).toBe("Prix non relevé");
  });

  it("ne reconnaît que les identifiants de la liste", () => {
    expect(estUnModeleDIA("openai/gpt-6.1-terra")).toBe(true);
    expect(estUnModeleDIA("openai/gpt-6.2-astra")).toBe(false);
    expect(estUnModeleDIA("deepseek/deepseek-v4.1-flash")).toBe(false);
    expect(estUnModeleDIA(null)).toBe(false);
    expect(estUnModeleDIA(42)).toBe(false);
  });
});

describe("choix des Modèles d'IA", () => {
  it("lit les deux choix de la ligne Réglages ; absent ou inconnu → le modèle par défaut", () => {
    expect(lireChoixDesModeles({ modele_analyse: "anthropic/claude-haiku-5.5", modele_redaction: null })).toEqual({
      analyse: "anthropic/claude-haiku-5.5",
      redaction: MODELE_PAR_DEFAUT,
    });
    expect(lireChoixDesModeles({ modele_analyse: "inconnu/x", modele_redaction: "google/gemini-4-hydrogen" })).toEqual({
      analyse: MODELE_PAR_DEFAUT,
      redaction: "google/gemini-4-hydrogen",
    });
    expect(lireChoixDesModeles(null)).toEqual({ analyse: MODELE_PAR_DEFAUT, redaction: MODELE_PAR_DEFAUT });
  });

  it("essaie le modèle choisi d'abord, puis la liste par défaut, sans doublon", () => {
    const parDefaut = ["openai/gpt-6.1-terra", "anthropic/claude-haiku-5.5", "openai/gpt-6-luna"];
    expect(modelesAEssayer("google/gemini-4-hydrogen", parDefaut)).toEqual(["google/gemini-4-hydrogen", ...parDefaut]);
    expect(modelesAEssayer("anthropic/claude-haiku-5.5", parDefaut)).toEqual([
      "anthropic/claude-haiku-5.5",
      "openai/gpt-6.1-terra",
      "openai/gpt-6-luna",
    ]);
  });

  it("ignore un choix hors de la liste (ou absent) : la liste par défaut seule", () => {
    const parDefaut = ["openai/gpt-6.1-terra", "anthropic/claude-haiku-5.5"];
    expect(modelesAEssayer("openai/gpt-6.2-astra", parDefaut)).toEqual(parDefaut);
    expect(modelesAEssayer(null, parDefaut)).toEqual(parDefaut);
    expect(modelesAEssayer(undefined, parDefaut)).toEqual(parDefaut);
  });
});
