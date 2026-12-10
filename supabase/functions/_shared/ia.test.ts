// Tests des modules partagés des Edge Functions qui ne dépendent pas de Deno à l'import (lancés par vitest dans Node).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { estUnModeleDIA, lireFichierDeConsignes, remplirDemande, type ObjectifsJournaliers } from "../../../noyau/index.ts";
import { NOMS_DE_CONSIGNES, type NomDeConsignes } from "./consignes.ts";
import {
  MODELES_PAR_DEFAUT,
  SCHEMA_ANALYSE,
  SCHEMA_ESTIMATION,
  SCHEMA_LECTURE_PLAT_CUISINE,
  SCHEMA_RENDEZ_VOUS,
  iaFactice,
  lireAnalyseDeLIA,
  lireLectureDeLIA,
  listeDeModeles,
  modelesParTache,
  valeursAnalyse,
  valeursEstimation,
  valeursLecturePlatCuisine,
  valeursRendezVous,
  type DemandeAnalyseRepas,
  type DemandeEstimationObjectifs,
  type DemandeRendezVous,
} from "./ia.ts";
import {
  EchecIA,
  appelerOpenRouter,
  corpsDeRequete,
  lireReponse,
  raisonPourLUtilisateur,
  schemaStrict,
  URL_OPENROUTER,
} from "./openrouter.ts";

const fichier = (nom: NomDeConsignes) =>
  lireFichierDeConsignes(readFileSync(join(import.meta.dirname, "..", "..", "..", "prompts", `${nom}.txt`), "utf8"));

const OBJECTIFS: ObjectifsJournaliers = {
  calories: 1959, proteines: 90, glucides: 330, sucres_libres: 48, lipides: 85, ags: 18, fibres: 30, sel: 5,
};
const REGLE = { categorie: "a_eviter" as const, texte: "Huile de palme" };

const ANALYSE: DemandeAnalyseRepas = {
  description: "mafé au poulet et riz",
  photo: null,
  precision: null,
  constituantsActuels: [],
  typeDeRepas: "dejeuner",
  objectifsRestants: OBJECTIFS,
  reglesDuMedecin: [REGLE],
  verificationSurLeWeb: false,
  platCuisine: null,
};
const ESTIMATION: DemandeEstimationObjectifs = {
  profil: { taille_cm: 175, sexe: "homme", niveau_activite: "modere", date_naissance: "2004-03-03" } as never,
  poidsKg: 71.8,
  age: 22,
  objectifsPersonnels: "",
  objectifDePoids: { variationKg: 3, echeance: "2027-06-01" },
  caloriesGardeFou: 2600,
  reglesDuMedecin: [],
};
const RENDEZ_VOUS: DemandeRendezVous = {
  samedi: "2026-11-28",
  periode: [],
  objectifs: OBJECTIFS,
  reglesDuMedecin: [REGLE],
  interdites: ["Yassa de poulet"],
  aRefaire: [],
  reglages: { recettes: 3, portions: 10, portionsNomade: 3, matinsRapides: 4 },
};

describe("fichiers de prompts/", () => {
  it("existent, se lisent, et ont exactement les emplacements que le code remplit", () => {
    const valeurs: Record<NomDeConsignes, Record<string, string>> = {
      "analyse-repas": valeursAnalyse(ANALYSE),
      "estimation-objectifs": valeursEstimation(ESTIMATION),
      "rendez-vous-du-samedi": valeursRendezVous(RENDEZ_VOUS),
      "lecture-plat-cuisine": valeursLecturePlatCuisine({ texte: "Mafé avec 4 cuisses de poulet" }),
    };
    for (const nom of NOMS_DE_CONSIGNES) {
      const lu = fichier(nom);
      expect(lu.consignes.length).toBeGreaterThan(100);
      expect(() => remplirDemande(lu.demande, valeurs[nom])).not.toThrow();
    }
  });

  it("remplissent la demande d'analyse avec les données du Repas", () => {
    const demande = remplirDemande(fichier("analyse-repas").demande, valeursAnalyse({ ...ANALYSE, precision: "sauce à part" }));
    expect(demande).toContain("Type de repas : Déjeuner");
    expect(demande).toContain("Description : mafé au poulet et riz");
    expect(demande).toContain("sauce à part");
    expect(demande).toContain("Huile de palme");
    expect(demande).not.toContain("{{");
  });

  it("disent au modèle quand l'utilisateur a demandé une vérification sur le web", () => {
    const sans = remplirDemande(fichier("analyse-repas").demande, valeursAnalyse(ANALYSE));
    const avec = remplirDemande(fichier("analyse-repas").demande, valeursAnalyse({ ...ANALYSE, verificationSurLeWeb: true }));
    expect(sans).toContain("Vérification sur le web : non");
    expect(avec).toContain("Vérification sur le web : oui");
  });

  it("donnent au Rendez-vous les nombres des Réglages du samedi et les Recettes à éviter", () => {
    const demande = remplirDemande(fichier("rendez-vous-du-samedi").demande, valeursRendezVous(RENDEZ_VOUS));
    expect(demande).toContain("3 Recettes « repas » couvrant 10 portions");
    expect(demande).toContain("Yassa de poulet");
  });
});

describe("variété des Recettes et petits-déjeuners simples (ticket 34)", () => {
  const consignes = () => fichier("rendez-vous-du-samedi").consignes;

  it("demandent au moins les deux tiers de Recettes « repas » africaines, et laissent place à d'autres cuisines", () => {
    expect(consignes()).toContain("au moins les deux tiers");
    expect(consignes()).toMatch(/européenne.*méditerranéenne.*asiatique/);
    expect(consignes()).toContain("toujours adaptées au cholestérol");
  });

  it("veulent des idées de petit-déjeuner rapide sans cuisson, assemblées en 5 minutes au plus", () => {
    expect(consignes()).toContain("rien à cuire");
    expect(consignes()).toContain("5 minutes au plus");
    expect(consignes()).toContain("pas de bouillie");
    expect(consignes()).toContain("yaourt nature");
  });

  it("laissent le Petit-déjeuner nomade être cuisiné à l'avance", () => {
    expect(consignes()).toMatch(/Petit-déjeuner nomade[^\n]*peut être cuisinée à l'avance/);
  });

  it("donnent à éviter les Recettes des 3 dernières semaines, sauf celles à refaire", () => {
    const demande = remplirDemande(
      fichier("rendez-vous-du-samedi").demande,
      valeursRendezVous({ ...RENDEZ_VOUS, aRefaire: ["Mafé de poisson"] }),
    );
    expect(demande).toContain("Recettes à éviter (proposées ces 3 dernières semaines) : Yassa de poulet.");
    expect(demande).toContain("qui peuvent revenir : Mafé de poisson.");
  });

  it("l'IA factice ne propose aucune bouillie à cuire en petit-déjeuner rapide", async () => {
    const { recettes } = await iaFactice.genererRendezVous(RENDEZ_VOUS);
    const rapides = recettes.filter((r) => r.categorie === "petit_dejeuner_rapide").map((r) => r.nom);
    expect(rapides.length).toBeGreaterThan(0);
    expect(rapides.some((n) => /bouillie/i.test(n))).toBe(false);
  });
});

describe("sucres libres et sucres totaux (ticket 33)", () => {
  it("demandent à l'IA les sucres libres de chaque Constituant et de chaque ingrédient de Recette", () => {
    expect(SCHEMA_ANALYSE.properties.constituants.items.required).toContain("sucres_libres");
    expect(SCHEMA_RENDEZ_VOUS.properties.recettes.items.properties.ingredients.items.required).toContain("sucres_libres");
  });

  it("ne demandent un Objectif que pour les sucres libres, jamais pour les sucres totaux", () => {
    expect(SCHEMA_ESTIMATION.properties.objectifs.required).toContain("sucres_libres");
    expect(SCHEMA_ESTIMATION.properties.objectifs.required).not.toContain("sucres");
  });

  it("donnent à l'analyse ce qui reste de sucres libres", () => {
    expect(valeursAnalyse(ANALYSE).objectifs_restants).toContain("Sucres libres : reste 48 g");
  });

  it("donnent au Rendez-vous les sucres totaux et libres des Journées, et le plafond de sucres libres", () => {
    const valeurs = valeursRendezVous({
      ...RENDEZ_VOUS,
      periode: [{
        journee: "2026-11-23",
        totaux: { calories: 1800, proteines: 80, glucides: 250, sucres: 47.5, sucres_libres: 5, lipides: 70, ags: 15, fibres: 25, sel: 4 },
      }],
    });
    expect(valeurs.totaux_des_jours).toContain("Sucres totaux 47.5 g, Sucres libres 5 g");
    expect(valeurs.objectifs).toContain("Sucres libres 48 g");
  });

  it("expliquent à l'IA comment classer les sucres libres, et proposent le plafond de l'OMS", () => {
    const analyse = fichier("analyse-repas").consignes;
    for (const repere of ["sucres_libres", "jus", "miel", "fruit entier", "lait nature", "lait concentré sucré"]) {
      expect(analyse).toContain(repere);
    }
    expect(fichier("estimation-objectifs").consignes).toMatch(/sucres libres.*10 %/);
    expect(fichier("rendez-vous-du-samedi").consignes).toContain("sucres_libres");
  });
});

describe("lecture de l'analyse", () => {
  it("dit clairement que l'IA n'a reconnu aucun aliment (description trop vague, photo sans repas)", () => {
    const echec = (() => {
      try {
        lireAnalyseDeLIA({ constituants: [], commentaire: "Je ne vois pas de repas." });
      } catch (e) {
        return e;
      }
    })();
    expect(echec).toBeInstanceOf(EchecIA);
    expect(raisonPourLUtilisateur(echec)).toMatch(/aucun aliment/);
  });

  it("refuse un niveau de confiance inconnu, avec la raison habituelle d'une réponse inexploitable", () => {
    const riz = {
      nom: "Riz", quantite: 150, unite: "g", equivalent_cuisine: "1 bol",
      calories: 195, proteines: 4, glucides: 42, sucres: 0, sucres_libres: 0, lipides: 0.5, ags: 0.1, fibres: 0.6, sel: 0,
    };
    const echec = (() => {
      try {
        lireAnalyseDeLIA({ constituants: [riz], commentaire: "", confiance: { niveau: "certaine", raison: "", a_preciser: "" } });
      } catch (e) {
        return e;
      }
    })();
    expect(echec).toBeInstanceOf(EchecIA);
    expect(raisonPourLUtilisateur(echec)).toMatch(/pas exploitable/);
  });
});

describe("Indice de confiance (ticket 36a)", () => {
  it("est demandé à l'IA avec chaque analyse : niveau imposé, raison, et ce qu'il faut préciser", () => {
    expect(SCHEMA_ANALYSE.required).toContain("confiance");
    const confiance = SCHEMA_ANALYSE.properties.confiance;
    expect(confiance.properties.niveau.enum).toEqual(["haute", "moyenne", "basse"]);
    expect(confiance.required).toEqual(["niveau", "raison", "a_preciser"]);
    // En mode strict, chaque propriété est obligatoire : « à préciser » est un texte, vide quand la confiance est haute.
    expect(confiance.properties.a_preciser.type).toBe("string");
  });

  it("a sa consigne : haute avec les quantités, basse pour une photo seule, l'huile des sauces d'abord", () => {
    const { consignes, reponseAttendue: reponse } = fichier("analyse-repas");
    expect(consignes).toMatch(/Indice de confiance/);
    expect(consignes).toMatch(/haute.*quantités/);
    expect(consignes).toMatch(/basse.*photo seule/);
    expect(consignes).toMatch(/huile/);
    expect(reponse).toContain("confiance");
  });

  it("l'IA factice en rend un : haute avec des quantités, basse pour une photo sans note, moyenne sinon", async () => {
    expect((await iaFactice.analyserRepas(ANALYSE)).confiance).toMatchObject({ niveau: "moyenne" });
    expect((await iaFactice.analyserRepas(ANALYSE)).confiance.a_preciser).toBeTruthy();

    const pesee = await iaFactice.analyserRepas({ ...ANALYSE, precision: "200 g de riz, 1 c. à soupe d'huile" });
    expect(pesee.confiance).toMatchObject({ niveau: "haute", a_preciser: null });

    const photo = { typeMime: "image/jpeg", octets: new Uint8Array(3) };
    const photoSeule = await iaFactice.analyserRepas({ ...ANALYSE, description: "", photo });
    expect(photoSeule.confiance.niveau).toBe("basse");
  });
});

describe("part d'un Plat cuisiné (ticket 36c)", () => {
  const MAFE = {
    nom: "Mafé",
    cuisine_le: "2026-12-07",
    poids_cuit_g: 2400,
    ingredients: [
      { nom: "Huile d'arachide", quantite: "3 louches" },
      { nom: "Poulet", quantite: "800 g" },
    ],
    texte_dicte: null,
  };
  const PART: DemandeAnalyseRepas = { ...ANALYSE, description: "Mafé : 300 g de sauce", platCuisine: MAFE };

  it("hors Plat cuisiné, la demande dit « aucun »", () => {
    expect(valeursAnalyse(ANALYSE).plat_cuisine).toBe("aucun");
  });

  it("donne au modèle la composition de la marmite et son poids cuit", () => {
    const demande = remplirDemande(fichier("analyse-repas").demande, valeursAnalyse(PART));
    expect(demande).toContain("Mafé, cuisiné le 2026-12-07");
    expect(demande).toContain("- Huile d'arachide : 3 louches");
    expect(demande).toContain("- Poulet : 800 g");
    expect(demande).toContain("Poids de la marmite cuite : 2400 g");
  });

  it("dit quand la marmite cuite n'a pas été pesée", () => {
    const valeurs = valeursAnalyse({ ...PART, platCuisine: { ...MAFE, poids_cuit_g: null } });
    expect(valeurs.plat_cuisine).toContain("Poids de la marmite cuite : non pesé");
  });

  it("a sa consigne : rapporter la marmite à la part, estimer l'évaporation sans poids cuit, confiance haute avec", () => {
    const { consignes } = fichier("analyse-repas");
    expect(consignes).toMatch(/plat cuisiné/i);
    expect(consignes).toMatch(/poids de la marmite cuite/);
    expect(consignes).toMatch(/évaporation/);
    expect(consignes).toMatch(/pas dans la marmite/);
  });

  it("l'IA factice : haute avec le poids cuit et la part pesée, moyenne sans poids cuit", async () => {
    expect((await iaFactice.analyserRepas(PART)).confiance.niveau).toBe("haute");
    const sansPoids = await iaFactice.analyserRepas({ ...PART, platCuisine: { ...MAFE, poids_cuit_g: null } });
    expect(sansPoids.confiance).toMatchObject({ niveau: "moyenne" });
    expect(sansPoids.confiance.a_preciser).toMatch(/poids de la marmite cuite/);
    expect((await iaFactice.analyserRepas(PART)).commentaire).toContain("Plat cuisiné : Mafé");
  });

  it("transmet le texte dicté de la marmite (ticket 37), seulement s'il y en a un", () => {
    expect(valeursAnalyse(PART).plat_cuisine).not.toContain("Description dictée");
    const dicte = valeursAnalyse({ ...PART, platCuisine: { ...MAFE, texte_dicte: "Mafé avec 3 louches d'huile, bien réduit" } });
    expect(dicte.plat_cuisine).toContain("Description dictée : « Mafé avec 3 louches d'huile, bien réduit »");
  });

  it("l'IA factice cite le texte dicté dans le Commentaire (pour les tests de bout en bout)", async () => {
    const analyse = await iaFactice.analyserRepas({ ...PART, platCuisine: { ...MAFE, texte_dicte: "Mafé bien réduit" } });
    expect(analyse.commentaire).toContain("Plat cuisiné : Mafé (dicté : « Mafé bien réduit »)");
  });
});

describe("Plat cuisiné dicté (ticket 37)", () => {
  const MARMITE = "J'ai fait un mafé avec 4 cuisses de poulet, 3 courgettes, 200 g de pâte d'arachide et 2 louches d'huile. La marmite cuite pèse 2,3 kg";

  it("transmet le texte tel que dicté au modèle", () => {
    const demande = remplirDemande(fichier("lecture-plat-cuisine").demande, valeursLecturePlatCuisine({ texte: MARMITE }));
    expect(demande).toContain(MARMITE);
    expect(demande).not.toContain("{{");
  });

  it("a sa consigne : lire sans convertir, quantités telles que dites, nom et poids cuit vides s'ils ne sont pas dits", () => {
    const { action, consignes, reponseAttendue } = fichier("lecture-plat-cuisine");
    expect(action).toMatch(/Plat cuisiné/);
    expect(consignes).toMatch(/telle que dite/);
    expect(consignes).toMatch(/ne convertis pas/i);
    expect(consignes).toMatch(/poids_cuit_g.*0/);
    expect(reponseAttendue).toContain("ingredients");
  });

  it("impose un schéma où chaque propriété est obligatoire, sans type « ou null » (mode strict)", () => {
    expect(SCHEMA_LECTURE_PLAT_CUISINE.required).toEqual(["nom", "ingredients", "poids_cuit_g"]);
    expect(SCHEMA_LECTURE_PLAT_CUISINE.properties.ingredients.items.required).toEqual(["nom", "quantite"]);
    expect(JSON.stringify(SCHEMA_LECTURE_PLAT_CUISINE)).not.toContain("null");
    expect(SCHEMA_LECTURE_PLAT_CUISINE.properties.poids_cuit_g.type).toBe("number");
  });

  it("l'IA factice découpe le texte sur les virgules et « et », lit le nom et le poids cuit", async () => {
    expect(await iaFactice.lirePlatCuisine({ texte: MARMITE })).toEqual({
      nom: "mafé",
      ingredients: [
        { nom: "poulet", quantite: "4 cuisses" },
        { nom: "courgettes", quantite: "3" },
        { nom: "pâte d'arachide", quantite: "200 g" },
        { nom: "huile", quantite: "2 louches" },
      ],
      poids_cuit_g: 2300,
    });
  });

  it("l'IA factice : sans nom ni poids dits, nom vide et poids inconnu ; sans quantité, quantité vide", async () => {
    expect(await iaFactice.lirePlatCuisine({ texte: "1,5 kg de riz et du sel" })).toEqual({
      nom: "",
      ingredients: [
        { nom: "riz", quantite: "1,5 kg" },
        { nom: "du sel", quantite: "" },
      ],
      poids_cuit_g: null,
    });
  });

  it("dit clairement que l'IA n'a reconnu aucun ingrédient", async () => {
    const echec = await iaFactice.lirePlatCuisine({ texte: "La marmite pèse 2 kg." }).catch((e) => e);
    expect(echec).toBeInstanceOf(EchecIA);
    expect(raisonPourLUtilisateur(echec)).toMatch(/aucun ingrédient/);
    expect(raisonPourLUtilisateur((() => {
      try {
        return lireLectureDeLIA({ nom: "", ingredients: [], poids_cuit_g: 0 });
      } catch (e) {
        return e;
      }
    })())).toMatch(/aucun ingrédient/);
  });

  it("une réponse mal formée a la raison habituelle d'une réponse inexploitable", () => {
    const echec = (() => {
      try {
        lireLectureDeLIA({ nom: "Mafé", ingredients: "poulet", poids_cuit_g: 0 });
      } catch (e) {
        return e;
      }
    })();
    expect(echec).toBeInstanceOf(EchecIA);
    expect(raisonPourLUtilisateur(echec)).toMatch(/pas exploitable/);
  });
});

describe("table FAO dans la consigne d'analyse (ticket 36b)", () => {
  it("dit au modèle de partir des valeurs de la table de référence, jointe à la fin des consignes", () => {
    const { consignes } = fichier("analyse-repas");
    expect(consignes).toMatch(/table de référence/i);
    expect(consignes).toMatch(/ramenées à la quantité/);
  });
});

describe("listes de modèles", () => {
  it("lisent une liste séparée par des virgules, ou prennent la liste par défaut", () => {
    expect(listeDeModeles(" a/b , c/d ,", [])).toEqual(["a/b", "c/d"]);
    expect(listeDeModeles(undefined, MODELES_PAR_DEFAUT.analyse)).toEqual(MODELES_PAR_DEFAUT.analyse);
    expect(listeDeModeles("", MODELES_PAR_DEFAUT.redaction)).toEqual(MODELES_PAR_DEFAUT.redaction);
  });

  it("restent dans la liste fermée des Modèles d'IA", () => {
    for (const id of [...MODELES_PAR_DEFAUT.analyse, ...MODELES_PAR_DEFAUT.redaction]) expect(estUnModeleDIA(id)).toBe(true);
  });

  // Ticket 35 : le choix de l'utilisateur d'abord, puis la liste par défaut (ou celle du secret) en secours.
  it("mettent le Modèle d'IA choisi en tête de chaque tâche, sans doublon", () => {
    const modeles = modelesParTache({}, { analyse: "google/gemini-4-hydrogen", redaction: "anthropic/claude-haiku-5.5" });
    expect(modeles.analyse).toEqual(["google/gemini-4-hydrogen", ...MODELES_PAR_DEFAUT.analyse]);
    expect(modeles.redaction).toEqual(["anthropic/claude-haiku-5.5", "openai/gpt-6.1-terra", "anthropic/claude-sonnet-5.5"]);
  });

  it("passent le choix de l'utilisateur avant la liste d'un secret", () => {
    const modeles = modelesParTache({ analyse: "x/secours-1, x/secours-2" }, { analyse: "openai/gpt-6-luna" });
    expect(modeles.analyse).toEqual(["openai/gpt-6-luna", "x/secours-1", "x/secours-2"]);
    expect(modeles.redaction).toEqual(MODELES_PAR_DEFAUT.redaction);
  });

  it("ignorent un identifiant hors de la liste fermée", () => {
    const modeles = modelesParTache({}, { analyse: "openai/gpt-6.2-astra", redaction: "n/importe-quoi" });
    expect(modeles).toEqual({ analyse: MODELES_PAR_DEFAUT.analyse, redaction: MODELES_PAR_DEFAUT.redaction });
    expect(modelesParTache({})).toEqual({ analyse: MODELES_PAR_DEFAUT.analyse, redaction: MODELES_PAR_DEFAUT.redaction });
  });
});

describe("OpenRouter", () => {
  const demande = {
    cle: "cle-de-test",
    modeles: ["m/premier", "m/secours"],
    consignes: "Tu es nutritionniste.",
    demande: "Description : riz",
    nomDuSchema: "analyse_repas",
    schema: { type: "object", properties: { a: { type: "object", properties: { b: { type: "number" } } } } },
    image: { typeMime: "image/jpeg", octets: new Uint8Array([0xff, 0xd8, 0xff]) },
    tokensMax: 4000,
    effortDeReflexion: "low" as const,
    delaiMs: 1000,
  };

  it("envoie la liste de modèles, les messages, la photo et le schéma strict, sans conservation des données", () => {
    const corps = corpsDeRequete(demande) as Record<string, unknown>;
    expect(corps.models).toEqual(["m/premier", "m/secours"]);
    expect(corps.messages).toEqual([
      { role: "system", content: "Tu es nutritionniste." },
      {
        role: "user",
        content: [
          { type: "text", text: "Description : riz" },
          { type: "image_url", image_url: { url: "data:image/jpeg;base64,/9j/" } },
        ],
      },
    ]);
    expect(corps.response_format).toEqual({
      type: "json_schema",
      json_schema: { name: "analyse_repas", strict: true, schema: schemaStrict(demande.schema) },
    });
    expect(corps.provider).toEqual({ require_parameters: true, data_collection: "deny" });
    expect(corps.max_tokens).toBe(4000);
    // La réflexion compte dans max_tokens (et se paie) : un effort faible laisse la place à la réponse.
    expect(corps.reasoning).toEqual({ effort: "low" });
  });

  it("n'active la recherche web que sur demande : une recherche Exa, 3 résultats au plus", () => {
    expect((corpsDeRequete(demande) as Record<string, unknown>).tools).toBeUndefined();
    const corps = corpsDeRequete({ ...demande, rechercheWeb: true }) as Record<string, unknown>;
    expect(corps.tools).toEqual([
      { type: "openrouter:web_search", parameters: { engine: "exa", max_results: 3, max_uses: 1 } },
    ]);
  });

  it("lit les sources citées par la recherche web (une fois chacune)", () => {
    const citation = (url: string, title: string) => ({ type: "url_citation", url_citation: { url, title, content: "…" } });
    const reponse = lireReponse({
      choices: [{
        message: {
          content: '{"ok":true}',
          annotations: [
            citation("https://www.danone.com/danette", "Danette | Danone"),
            citation("https://www.danone.com/danette", "Danette | Danone"),
            { type: "autre" },
            citation("https://fr.openfoodfacts.org/p/1", "Open Food Facts"),
          ],
        },
      }],
    });
    expect(reponse.sources).toEqual([
      { titre: "Danette | Danone", url: "https://www.danone.com/danette" },
      { titre: "Open Food Facts", url: "https://fr.openfoodfacts.org/p/1" },
    ]);
  });

  it("interdit les propriétés non déclarées à tous les niveaux du schéma (mode strict)", () => {
    expect(schemaStrict(demande.schema)).toEqual({
      type: "object",
      additionalProperties: false,
      properties: { a: { type: "object", additionalProperties: false, properties: { b: { type: "number" } } } },
    });
  });

  it("lit le JSON répondu et le modèle qui a réellement répondu", () => {
    expect(lireReponse({ model: "m/secours", choices: [{ message: { content: '{"ok":true}' } }], usage: { cost: 0.001 } })).toEqual({
      json: { ok: true },
      modele: "m/secours",
      usage: { cost: 0.001 },
      sources: [],
    });
  });

  it("refuse une réponse vide ou un refus du modèle", () => {
    expect(() => lireReponse({ choices: [{ message: { content: "" } }] })).toThrow(/vide/);
    expect(() => lireReponse({ choices: [{ message: { content: null, refusal: "non" } }] })).toThrow(/refus/);
  });

  it("assemble une réponse livrée en plusieurs morceaux de texte", () => {
    const corps = { choices: [{ message: { content: [{ type: "text", text: '{"a":' }, { type: "text", text: "1}" }] } }] };
    expect(lireReponse(corps).json).toEqual({ a: 1 });
  });

  it("signale clairement une réponse coupée par la limite de tokens ou qui n'est pas du JSON", () => {
    expect(() => lireReponse({ choices: [{ finish_reason: "length", message: { content: '{"a":' } }] })).toThrow(/limite/);
    expect(() => lireReponse({ choices: [{ message: { content: "Voici le repas…" } }] })).toThrow(/JSON/);
  });

  it("n'envoie pas les contraintes numériques du schéma (refusées par certains fournisseurs ; le noyau les vérifie)", () => {
    const schema = { type: "object", properties: { n: { type: "number", minimum: 0, exclusiveMinimum: 0 }, l: { type: "array", minItems: 1, items: { type: "string" } } } };
    expect(schemaStrict(schema)).toEqual({
      type: "object",
      additionalProperties: false,
      properties: { n: { type: "number" }, l: { type: "array", items: { type: "string" } } },
    });
  });

  it("appelle l'API avec la clé et signale l'échec de toute la liste", async () => {
    const appels: { url: string; init: RequestInit }[] = [];
    const repondre = (statut: number, corps: unknown) =>
      (async (url: string, init: RequestInit) => {
        appels.push({ url, init });
        return new Response(JSON.stringify(corps), { status: statut });
      }) as unknown as typeof fetch;

    const lu = await appelerOpenRouter(demande, repondre(200, { model: "m/premier", choices: [{ message: { content: "{}" } }] }));
    expect(lu.modele).toBe("m/premier");
    expect(appels[0]?.url).toBe(URL_OPENROUTER);
    expect((appels[0]?.init.headers as Record<string, string>).Authorization).toBe("Bearer cle-de-test");

    // Le message d'erreur reste court et sans texte du fournisseur : il est affiché dans la fiche du Repas.
    await expect(appelerOpenRouter(demande, repondre(503, { error: { message: "surcharge" } }))).rejects.toThrow(
      /^Aucun modèle n'a pu répondre \(503\)\.$/,
    );
  });

  it("dit en clair pourquoi l'appel a échoué, pour que l'app l'affiche", async () => {
    const repondre = (statut: number) => (async () => new Response("{}", { status: statut })) as unknown as typeof fetch;
    const echec = (statut: number) => appelerOpenRouter(demande, repondre(statut)).catch((e: unknown) => e);

    expect(await echec(402)).toBeInstanceOf(EchecIA);
    expect(raisonPourLUtilisateur(await echec(402))).toBe("crédit OpenRouter épuisé, recharge-le sur openrouter.ai");
    expect(raisonPourLUtilisateur(await echec(401))).toBe("clé OpenRouter refusée");
    expect(raisonPourLUtilisateur(await echec(429))).toBe("trop de demandes en peu de temps, réessaie dans une minute");
    expect(raisonPourLUtilisateur(await echec(503))).toBe("les modèles d'IA sont indisponibles pour le moment");
    expect(raisonPourLUtilisateur(new Error("détail interne de la base"))).toBeNull();
    expect(raisonPourLUtilisateur(new EchecIA("Le modèle a renvoyé une réponse vide."))).toBe(
      "le modèle a renvoyé une réponse vide",
    );
  });

  it("un délai dépassé pendant la lecture de la réponse est un échec de l'IA, pas une erreur interne", async () => {
    // OpenRouter envoie les en-têtes tout de suite puis fait attendre le corps : le délai tombe pendant sa lecture.
    const corpsTropLent = (async () => {
      const reponse = new Response("{}", { status: 200 });
      reponse.json = () => Promise.reject(new DOMException("Signal timed out.", "TimeoutError"));
      return reponse;
    }) as unknown as typeof fetch;

    const echec = await appelerOpenRouter(demande, corpsTropLent).catch((e: unknown) => e);
    expect(echec).toBeInstanceOf(EchecIA);
    expect((echec as Error).message).toMatch(/^Aucune réponse en \d+ s\.$/);
  });
});
