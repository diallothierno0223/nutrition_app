import { describe, expect, it } from "vitest";
import { ajouterLesSources, decouperLesLiens } from "./index.ts";

describe("sources d'une vérification sur le web", () => {
  it("s'ajoutent à la fin du Commentaire, une par ligne avec son lien", () => {
    const commentaire = ajouterLesSources("Point fort : des protéines.", [
      { titre: "Danette chocolat | Danone", url: "https://www.danone.com/danette" },
      { titre: "", url: "https://fr.openfoodfacts.org/produit/123" },
    ]);
    expect(commentaire).toBe(
      "Point fort : des protéines.\n\nSources :\n" +
        "- Danette chocolat | Danone : https://www.danone.com/danette\n" +
        "- fr.openfoodfacts.org : https://fr.openfoodfacts.org/produit/123",
    );
  });

  it("ne garde qu'une fois la même adresse et ne touche pas au Commentaire sans source", () => {
    const source = { titre: "Danone", url: "https://www.danone.com/danette" };
    expect(ajouterLesSources("Texte.", [source, source])).toBe("Texte.\n\nSources :\n- Danone : https://www.danone.com/danette");
    expect(ajouterLesSources("Texte.", [])).toBe("Texte.");
  });

  it("n'ajoute que des liens web (jamais un autre schéma d'adresse)", () => {
    expect(ajouterLesSources("Texte.", [{ titre: "Piège", url: "javascript:alert(1)" }])).toBe("Texte.");
  });
});

describe("liens d'un Commentaire", () => {
  it("découpe le texte en morceaux de texte et en liens cliquables", () => {
    expect(decouperLesLiens("Sources :\n- Danone : https://www.danone.com/danette\n- fin")).toEqual([
      { texte: "Sources :\n- Danone : " },
      { texte: "https://www.danone.com/danette", url: "https://www.danone.com/danette" },
      { texte: "\n- fin" },
    ]);
  });

  it("laisse la ponctuation finale hors du lien", () => {
    expect(decouperLesLiens("Voir https://exemple.org/page.")).toEqual([
      { texte: "Voir " },
      { texte: "https://exemple.org/page", url: "https://exemple.org/page" },
      { texte: "." },
    ]);
  });

  it("renvoie le texte tel quel quand il n'a aucun lien", () => {
    expect(decouperLesLiens("Point fort : des fibres.")).toEqual([{ texte: "Point fort : des fibres." }]);
  });
});
