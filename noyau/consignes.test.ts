import { describe, expect, it } from "vitest";
import { emplacementsDe, lireFichierDeConsignes, remplirDemande } from "./index.ts";

const FICHIER = `ACTION : Analyse d'un Repas
QUAND : à chaque Repas saisi.

=== CONSIGNES ===
Tu es nutritionniste.
Réponds uniquement en JSON.

=== DEMANDE ===
Type de repas : {{type_de_repas}}
Règles :
{{regles}}

=== RÉPONSE ATTENDUE ===
constituants, commentaire
`;

describe("lireFichierDeConsignes", () => {
  it("sépare l'en-tête, les consignes, le modèle de demande et la réponse attendue", () => {
    const lu = lireFichierDeConsignes(FICHIER);
    expect(lu.action).toBe("Analyse d'un Repas");
    expect(lu.consignes).toBe("Tu es nutritionniste.\nRéponds uniquement en JSON.");
    expect(lu.demande).toBe("Type de repas : {{type_de_repas}}\nRègles :\n{{regles}}");
    expect(lu.reponseAttendue).toBe("constituants, commentaire");
  });

  it("accepte les fins de ligne Windows", () => {
    expect(lireFichierDeConsignes(FICHIER.replaceAll("\n", "\r\n")).consignes).toBe(
      "Tu es nutritionniste.\nRéponds uniquement en JSON.",
    );
  });

  it("refuse un fichier auquel il manque une section", () => {
    expect(() => lireFichierDeConsignes("ACTION : x\n=== CONSIGNES ===\nTexte")).toThrow(/DEMANDE/);
  });
});

describe("emplacementsDe", () => {
  it("liste les emplacements d'un modèle, sans doublon", () => {
    expect(emplacementsDe("{{a}} et {{b}}, encore {{a}}")).toEqual(["a", "b"]);
  });
});

describe("remplirDemande", () => {
  it("remplace chaque emplacement par sa valeur", () => {
    expect(remplirDemande("Type : {{type}}\n{{regles}}", { type: "Déjeuner", regles: "Aucune" })).toBe("Type : Déjeuner\nAucune");
  });

  it("refuse une valeur manquante : la consigne partirait avec un trou", () => {
    expect(() => remplirDemande("{{type}} {{regles}}", { type: "Déjeuner" })).toThrow(/regles/);
  });

  it("refuse une valeur que le modèle n'attend pas : le fichier a été modifié sans le code", () => {
    expect(() => remplirDemande("{{type}}", { type: "Déjeuner", oubli: "x" })).toThrow(/oubli/);
  });

  it("n'interprète pas les emplacements présents dans les valeurs", () => {
    expect(remplirDemande("{{a}}", { a: "{{b}}" })).toBe("{{b}}");
  });
});
