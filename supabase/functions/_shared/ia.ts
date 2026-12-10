// Port IA : la seule porte vers le modèle de langage. Trois implémentations :
// - factice : réponses prédéfinies, pour les tests et le développement sans clé ;
// - openrouter : OpenRouter, une liste de modèles par tâche avec bascule automatique (ticket 27) ;
// - gemini : l'API Gemini en direct.
// Le texte envoyé au modèle vit dans `prompts/` (un fichier par action) ; les clés, dans les secrets des Edge Functions.
// Toute réponse passe par la lecture défensive du noyau métier avant d'être utilisée.
import {
  NUTRIMENTS,
  NUTRIMENTS_AVEC_OBJECTIF,
  libelleDeCategorie,
  libelleDuNutriment,
  libelleDuNiveauDActivite,
  libelleDuTypeDeRepas,
  plafondDeSucresLibres,
  uniteDuNutriment,
  IDEES_RAPIDES,
  NIVEAUX_DE_CONFIANCE,
  ajouterLesSources,
  type SourceWeb,
  lireAnalyseRepas,
  lireEstimationObjectifs,
  lirePlatCuisineDicte,
  lireRendezVous,
  modelesAEssayer,
  tableDeReferenceEnTexte,
  type TacheDIA,
  type ReglagesDuSamedi,
  type RendezVousGenere,
  type ValeursNutritionnelles,
  type AnalyseRepas,
  type Constituant,
  type EstimationObjectifs,
  type ObjectifsJournaliers,
  type ProfilCorporel,
  type RegleDuMedecin,
  type TypeDeRepas,
  type PlatCuisine,
  type PlatCuisineLu,
} from "../../../noyau/index.ts";
import { preparerMessages } from "./consignes.ts";
import { EchecIA, appelerOpenRouter, enBase64 } from "./openrouter.ts";

/** Une photo de l'assiette, relue dans le stockage côté serveur. */
export type PhotoDuRepas = { typeMime: string; octets: Uint8Array };

export type DemandeAnalyseRepas = {
  /** La description saisie, ou la note qui accompagne la photo (éventuellement vide). */
  description: string;
  photo: PhotoDuRepas | null;
  /** Une précision ajoutée après coup pour corriger l'analyse (« j'ai ajouté une cuillère d'huile »). */
  precision: string | null;
  /** Les Constituants actuels quand on relance un Repas déjà analysé (base à corriger) ; vide sinon. */
  constituantsActuels: Constituant[];
  typeDeRepas: TypeDeRepas;
  /** Ce qui reste dans les Objectifs du jour avant ce Repas ; null si aucun Objectif n'est défini. */
  objectifsRestants: ObjectifsJournaliers | null;
  /** Les Règles du médecin actives (jamais les archivées). Elles priment sur les repères par défaut. */
  reglesDuMedecin: RegleDuMedecin[];
  /**
   * « Vérifier sur le web » (ticket 30) : le modèle peut faire une recherche, et les pages citées sont ajoutées à la fin
   * du Commentaire. Seulement à la demande de l'utilisateur, jamais pour une analyse automatique.
   */
  verificationSurLeWeb: boolean;
  /**
   * Le Plat cuisiné dont vient la part (ticket 36c) : l'IA estime la part d'après la composition de la marmite et son
   * poids cuit. null pour un Repas ordinaire.
   */
  platCuisine: PlatCuisine | null;
};

/** La marmite telle que le modèle la reçoit : nom, date, ingrédients et poids cuit (ou « non pesé »). */
export function decrirePlatCuisine(plat: PlatCuisine | null): string {
  if (!plat) return "aucun";
  const poids = plat.poids_cuit_g === null
    ? "non pesé (estime l'évaporation)"
    : `${plat.poids_cuit_g} g`;
  return [
    `${plat.nom}, cuisiné le ${plat.cuisine_le}`,
    "Ingrédients mis dans la marmite :",
    ...plat.ingredients.map((i) => `- ${i.nom} : ${i.quantite}`),
    `Poids de la marmite cuite : ${poids}`,
    // Le texte dicté (ticket 37) peut dire ce que les lignes ne disent pas : cuisson, sauce réduite, huile ajoutée.
    ...(plat.texte_dicte ? [`Description dictée : « ${plat.texte_dicte} »`] : []),
  ].join("\n");
}

/** « Décris ta marmite » (ticket 37) : le texte libre (dicté au micro du clavier ou tapé) à lire. */
export type DemandeLecturePlatCuisine = { texte: string };

/** « À éviter : Huile de palme », une ligne par Règle active. */
export function decrireRegles(regles: RegleDuMedecin[]): string {
  if (regles.length === 0) return "Aucune Règle du médecin enregistrée.";
  return regles.map((r) => `${libelleDeCategorie(r.categorie)} : ${r.texte}`).join("\n");
}

/** « Calories : reste 1985 kcal », une ligne par nutriment qui a un Objectif. */
export function decrireObjectifsRestants(restants: ObjectifsJournaliers | null): string {
  if (!restants) return "Aucun Objectif journalier défini.";
  return NUTRIMENTS_AVEC_OBJECTIF.flatMap((n) => {
    const reste = restants[n];
    if (reste === null) return [];
    // Tournure sans accord : « Sucres libres : reste 45.9 g ».
    return [`${libelleDuNutriment(n)} : reste ${reste} ${uniteDuNutriment(n)}`];
  }).join("\n");
}

export type DemandeEstimationObjectifs = {
  profil: ProfilCorporel;
  poidsKg: number;
  age: number;
  objectifsPersonnels: string;
  objectifDePoids: { variationKg: number; echeance: string } | null;
  /** Les calories de la formule garde-fou (Mifflin-St Jeor × activité). */
  caloriesGardeFou: number;
  reglesDuMedecin: RegleDuMedecin[];
};

export type DemandeRendezVous = {
  samedi: string;
  /** Les totaux des Journées renseignées de la Période d'analyse (les Journées sans Repas n'y sont pas). */
  periode: { journee: string; totaux: ValeursNutritionnelles }[];
  objectifs: ObjectifsJournaliers | null;
  reglesDuMedecin: RegleDuMedecin[];
  /** Recettes à ne pas reproposer (règle de variété). */
  interdites: string[];
  /** Recettes marquées « à refaire » : elles peuvent revenir. */
  aRefaire: string[];
  reglages: ReglagesDuSamedi;
};

export interface IA {
  analyserRepas(demande: DemandeAnalyseRepas): Promise<AnalyseRepas>;
  estimerObjectifs(demande: DemandeEstimationObjectifs): Promise<EstimationObjectifs>;
  /** Le Rendez-vous du samedi, déjà validé par le noyau (nombres des Réglages, règle de variété). */
  genererRendezVous(demande: DemandeRendezVous): Promise<RendezVousGenere>;
  /**
   * Lit un Plat cuisiné décrit en une phrase (ticket 37) : nom, ingrédients avec leur quantité telle que dite, poids
   * cuit. Ni conversion ni nutriments. Validé par le noyau ; aucun ingrédient reconnu est un échec à la raison claire.
   */
  lirePlatCuisine(demande: DemandeLecturePlatCuisine): Promise<PlatCuisineLu>;
}

/**
 * `choix` : les Modèles d'IA choisis par l'utilisateur dans ses Réglages (ticket 35), tels que lus en base ; un
 * identifiant hors de la liste fermée du noyau est ignoré. Seul le mode `openrouter` en tient compte.
 */
export function iaDepuisEnvironnement(choix: ChoixBrutDesModeles = {}): IA {
  const mode = Deno.env.get("IA_MODE");
  if (mode === "factice") return iaFactice;
  if (mode === "openrouter") {
    const cle = Deno.env.get("OPENROUTER_API_KEY");
    if (!cle) throw new EchecIA("OPENROUTER_API_KEY manquante", "l'IA n'est pas configurée sur le serveur (clé OpenRouter manquante)");
    const secrets = {
      analyse: Deno.env.get("OPENROUTER_MODELES_ANALYSE"),
      redaction: Deno.env.get("OPENROUTER_MODELES_REDACTION"),
    };
    return iaOpenRouter(cle, modelesParTache(secrets, choix));
  }
  if (mode === "gemini") {
    const cle = Deno.env.get("GEMINI_API_KEY");
    if (!cle) throw new Error("GEMINI_API_KEY manquante");
    return iaGemini(cle, Deno.env.get("GEMINI_MODELE") || "gemini-3.8-flash");
  }
  throw new Error("IA_MODE doit valoir « factice », « openrouter » ou « gemini »");
}

export const iaFactice: IA = {
  // Avec une vérification sur le web : une source fictive à la fin du Commentaire.
  async analyserRepas({ description, photo, precision, constituantsActuels, objectifsRestants, reglesDuMedecin, verificationSurLeWeb, platCuisine }) {
    const recue = photo ? `\nPhoto reçue (${photo.octets.length} octets).` : "";
    const dicte = platCuisine?.texte_dicte ? ` (dicté : « ${platCuisine.texte_dicte} »)` : "";
    const marmite = platCuisine ? `\nPlat cuisiné : ${platCuisine.nom}${dicte}` : "";
    const precisee = precision ? `\nPrécision : ${precision}` : "";
    const base = constituantsActuels.length > 0 ? `\nBase : ${constituantsActuels.map((c) => c.nom).join(", ")}` : "";
    const restants = objectifsRestants ? `\n${decrireObjectifsRestants(objectifsRestants)}` : "";
    const regles = reglesDuMedecin.length > 0 ? `\n${decrireRegles(reglesDuMedecin)}` : "";
    const analyse = lireAnalyseRepas({
      constituants: [
        { nom: "Riz blanc cuit", quantite: 150, unite: "g", equivalent_cuisine: "1 bol",
          calories: 195, proteines: 4, glucides: 42, sucres: 0.1, sucres_libres: 0, lipides: 0.5, ags: 0.1, fibres: 0.6, sel: 0 },
        { nom: "Sauce arachide", quantite: 200, unite: "ml", equivalent_cuisine: "1 louche",
          calories: 320, proteines: 12, glucides: 10, sucres: 4, sucres_libres: 1, lipides: 26, ags: 6.5, fibres: 3, sel: 1.8 },
      ],
      commentaire: `Analyse factice de « ${description} ».\nPoint fort : des glucides pour l'énergie.\nPoint faible : sauce riche en AGS.\nAmélioration : moins de pâte d'arachide.${recue}${marmite}${precisee}${base}${restants}${regles}`,
      confiance: confianceFactice(description, photo !== null, precision, platCuisine),
    });
    const sources = verificationSurLeWeb ? [{ titre: "Source factice", url: "https://exemple.org/mafe" }] : [];
    return { ...analyse, commentaire: ajouterLesSources(analyse.commentaire, sources) };
  },

  // Calories = formule garde-fou + 100 kcal ; sucres libres = 10 % de ces calories (OMS) ; le reste est fixe.
  async estimerObjectifs({ caloriesGardeFou, objectifsPersonnels, reglesDuMedecin }) {
    const calories = caloriesGardeFou + 100;
    const valeurs = {
      calories, proteines: 90, glucides: 330, sucres_libres: plafondDeSucresLibres(calories), lipides: 85, ags: 18, fibres: 30, sel: 5,
    };
    const contexte = `Objectifs personnels : ${objectifsPersonnels || "aucun"}. Règles du médecin : ${reglesDuMedecin.length}.`;
    return lireEstimationObjectifs({
      objectifs: Object.fromEntries(
        NUTRIMENTS_AVEC_OBJECTIF.map((n) => [n, { valeur: valeurs[n], justification: `Estimation factice. ${contexte}` }]),
      ),
    });
  },

  // Les Recettes « à refaire » passent en premier, puis celles d'une réserve, en sautant les interdites ; toutes
  // contiennent de l'oignon (ingrédient commun de la Liste de courses).
  async genererRendezVous({ periode, reglesDuMedecin, interdites, aRefaire, reglages }) {
    const interditesNormalisees = new Set(interdites.map((n) => n.toLocaleLowerCase("fr-FR")));
    const disponibles = [...new Set([...aRefaire, ...RESERVE_FACTICE])].filter(
      (n) => !interditesNormalisees.has(n.toLocaleLowerCase("fr-FR")),
    );
    const choisies = disponibles.slice(0, reglages.recettes);
    const base = Math.floor(reglages.portions / reglages.recettes);
    const recettes = [
      ...choisies.map((nom, i) => recetteFactice(nom, "repas", base + (i < reglages.portions % reglages.recettes ? 1 : 0))),
      recetteFactice("Galettes de mil", "petit_dejeuner_nomade", reglages.portionsNomade),
      recetteFactice("Yaourt nature et banane", "petit_dejeuner_rapide", Math.max(1, Math.ceil(reglages.matinsRapides / 2))),
      recetteFactice("Pain complet et avocat", "petit_dejeuner_rapide", Math.max(1, Math.floor(reglages.matinsRapides / 2))),
    ];
    return lireRendezVous(
      {
        bilan: `Bilan factice : ${periode.length} Journée(s) renseignée(s). Règles du médecin : ${reglesDuMedecin.length}.`,
        recettes,
      },
      reglages,
      interdites,
    );
  },

  async lirePlatCuisine({ texte }) {
    return lireLectureDeLIA(lectureFactice(texte));
  },
};

/** « … la marmite cuite pèse 2,3 kg » : le poids cuit dit dans une phrase. */
const POIDS_CUIT_DIT = /(?:marmite|p[eè]se|poids)[^\d]*?(\d+(?:[.,]\d+)?)\s*(kg|g)(?![a-zà-ÿ])/i;
/** « J'ai fait un mafé avec … » : le nom du plat, avant « avec ». */
const NOM_DIT = /^\s*(?:j['’]ai\s+(?:fait|cuisiné|préparé)\s+)?(?:(?:un|une|des|du|le|la)\s+|l['’])?(.+?)\s+avec\s+(.*)$/is;
/** « 4 cuisses de poulet », « 200 g de pâte d'arachide », « 3 courgettes » : quantité, unité éventuelle, nom. */
const INGREDIENT_DIT =
  /^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|louches?|cuill[eè]res?(?: à (?:soupe|café))?|cuisses?|verres?|bols?|morceaux?|pincées?)?(?![a-zà-ÿ])\s*(?:(?:de|d['’])\s*)?(.*)$/i;

/**
 * La lecture de l'IA factice, déterministe : le poids cuit (phrase qui parle de la marmite ou de son poids, retirée),
 * le nom avant « avec », puis un ingrédient par morceau séparé par une virgule (pas celle d'un nombre), « et » ou un
 * point-virgule. Un morceau sans nombre devient un ingrédient sans quantité.
 */
function lectureFactice(texte: string): { nom: string; ingredients: { nom: string; quantite: string }[]; poids_cuit_g: number } {
  let poids = 0;
  const phrases = texte.split(/\.(?:\s+|$)|\n/).filter((phrase) => {
    const dit = POIDS_CUIT_DIT.exec(phrase);
    if (!dit) return true;
    poids = Number(dit[1]!.replace(",", ".")) * (dit[2]!.toLowerCase() === "kg" ? 1000 : 1);
    return false;
  });
  const reste = phrases.join(", ");
  const avecNom = NOM_DIT.exec(reste);
  const morceaux = (avecNom ? avecNom[2]! : reste).split(/,(?!\d)|\s+et\s+|;/).map((m) => m.trim()).filter(Boolean);
  const ingredients = morceaux.map((morceau) => {
    const dit = INGREDIENT_DIT.exec(morceau);
    if (!dit) return { nom: morceau, quantite: "" };
    return { nom: dit[3]!.trim(), quantite: dit[2] ? `${dit[1]} ${dit[2]}` : dit[1]! };
  });
  return { nom: avecNom ? avecNom[1]!.trim() : "", ingredients, poids_cuit_g: Math.round(poids) };
}

/** « 200 g », « 1 c. à soupe », « 2 louches » : une quantité donnée par l'utilisateur. */
const QUANTITE_DONNEE = /\d+\s*(?:(?:g|kg|ml|cl|l)(?![a-z])|c\.|cuill|louche|bol|verre)/i;

/**
 * L'Indice de confiance de l'IA factice, d'après la consigne : haute quand des quantités sont données (description ou
 * précision), basse pour une photo sans note, moyenne sinon. Pour une part de Plat cuisiné : moyenne sans le poids de
 * la marmite cuite.
 */
function confianceFactice(description: string, avecPhoto: boolean, precision: string | null, platCuisine: PlatCuisine | null) {
  if (platCuisine && platCuisine.poids_cuit_g === null) {
    return { niveau: "moyenne", raison: "Évaporation estimée.", a_preciser: "Le poids de la marmite cuite." };
  }
  if (QUANTITE_DONNEE.test(`${description} ${precision ?? ""}`)) {
    return { niveau: "haute", raison: "Quantités données.", a_preciser: "" };
  }
  if (avecPhoto && !description.trim() && !precision) {
    return { niveau: "basse", raison: "Photo seule, sans quantités.", a_preciser: "La quantité d'huile et le poids de la part." };
  }
  return { niveau: "moyenne", raison: "Quantités estimées.", a_preciser: "La quantité d'huile de la sauce." };
}

const RESERVE_FACTICE = [
  "Mafé de poisson",
  "Fonio aux légumes",
  "Soupe kandia",
  "Yassa de poulet",
  "Attiéké poisson braisé",
  "Thiéboudienne légère",
  "Riz gras aux légumes",
  "Sauce feuilles de manioc",
  "Kédjénou de poulet",
  "Ndolé allégé",
];

function recetteFactice(nom: string, categorie: string, portions: number) {
  const ingredient = (nomIngredient: string, quantite: number, calories: number, ags: number, sucresLibres: number) => ({
    nom: nomIngredient, quantite, unite: "g", equivalent_cuisine: "",
    calories, proteines: calories / 20, glucides: calories / 10, sucres: 2, sucres_libres: sucresLibres, lipides: calories / 40,
    ags, fibres: 3, sel: 0.5,
  });
  return {
    nom,
    categorie,
    portions,
    // L'oignon n'a que des sucres naturels ; la base, 1 g de sucre ajouté.
    ingredients: [
      ingredient("Oignon", 150, 60, 0, 0),
      ingredient(`Base : ${nom}`, 200 * portions, 400 * portions, portions, 1),
    ],
    etapes: ["Préparer les ingrédients", "Cuire à feu doux"],
    conservation: "Réfrigérateur 3 jours, congélateur 2 mois",
    ordre_conseille: "Dans l'ordre de la liste",
  };
}

const SCHEMA_CONSTITUANT = {
  type: "object",
  properties: {
    nom: { type: "string" },
    quantite: { type: "number", minimum: 0 },
    unite: { type: "string", enum: ["g", "ml"] },
    equivalent_cuisine: { type: "string" },
    ...Object.fromEntries(NUTRIMENTS.map((n) => [n, { type: "number", minimum: 0 }])),
  },
  required: ["nom", "quantite", "unite", "equivalent_cuisine", ...NUTRIMENTS],
};

export const SCHEMA_ANALYSE = {
  type: "object",
  properties: {
    constituants: { type: "array", minItems: 1, items: SCHEMA_CONSTITUANT },
    commentaire: { type: "string" },
    // Indice de confiance (ticket 36a). « à préciser » est un texte, vide quand la confiance est haute : le mode strict
    // exige chaque propriété, et un type « texte ou null » n'est pas accepté par tous les fournisseurs.
    confiance: {
      type: "object",
      properties: {
        niveau: { type: "string", enum: [...NIVEAUX_DE_CONFIANCE] },
        raison: { type: "string" },
        a_preciser: { type: "string" },
      },
      required: ["niveau", "raison", "a_preciser"],
    },
  },
  required: ["constituants", "commentaire", "confiance"],
};

export const SCHEMA_ESTIMATION = {
  type: "object",
  properties: {
    objectifs: {
      type: "object",
      // Les Sucres totaux n'ont pas d'Objectif (ticket 33) : seuls les sucres libres ont un plafond.
      properties: Object.fromEntries(
        NUTRIMENTS_AVEC_OBJECTIF.map((n) => [
          n,
          {
            type: "object",
            properties: { valeur: { type: "number", exclusiveMinimum: 0 }, justification: { type: "string" } },
            required: ["valeur", "justification"],
          },
        ]),
      ),
      required: [...NUTRIMENTS_AVEC_OBJECTIF],
    },
  },
  required: ["objectifs"],
};

export const SCHEMA_RENDEZ_VOUS = {
  type: "object",
  properties: {
    bilan: { type: "string" },
    recettes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          nom: { type: "string" },
          categorie: { type: "string", enum: ["repas", "petit_dejeuner_nomade", "petit_dejeuner_rapide"] },
          portions: { type: "integer", minimum: 1 },
          ingredients: { type: "array", minItems: 1, items: SCHEMA_CONSTITUANT },
          etapes: { type: "array", minItems: 1, items: { type: "string" } },
          conservation: { type: "string" },
          ordre_conseille: { type: "string" },
        },
        required: ["nom", "categorie", "portions", "ingredients", "etapes", "conservation", "ordre_conseille"],
      },
    },
  },
  required: ["bilan", "recettes"],
};

// Plat cuisiné dicté (ticket 37). En mode strict chaque propriété est obligatoire, et un type « ou null » n'est pas
// accepté par tous les fournisseurs : un nom non dit est un texte vide, un poids cuit non dit vaut 0.
export const SCHEMA_LECTURE_PLAT_CUISINE = {
  type: "object",
  properties: {
    nom: { type: "string" },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        properties: { nom: { type: "string" }, quantite: { type: "string" } },
        required: ["nom", "quantite"],
      },
    },
    poids_cuit_g: { type: "number", minimum: 0 },
  },
  required: ["nom", "ingredients", "poids_cuit_g"],
};

// Les valeurs des emplacements {{…}} de chaque fichier de `prompts/` : le texte, lui, ne vit que dans ces fichiers.

export function valeursLecturePlatCuisine({ texte }: DemandeLecturePlatCuisine): Record<string, string> {
  return { texte: texte.trim() };
}

export function valeursAnalyse(demande: DemandeAnalyseRepas): Record<string, string> {
  const { description, photo, precision, constituantsActuels, typeDeRepas, objectifsRestants, reglesDuMedecin, verificationSurLeWeb, platCuisine } =
    demande;
  return {
    type_de_repas: libelleDuTypeDeRepas(typeDeRepas),
    repas: photo ? `Photo du repas jointe. Note : ${description || "aucune"}` : `Description : ${description}`,
    plat_cuisine: decrirePlatCuisine(platCuisine),
    constituants_actuels: constituantsActuels.length > 0 ? `\n${JSON.stringify(constituantsActuels)}` : "aucun",
    precision: precision || "aucune",
    objectifs_restants: decrireObjectifsRestants(objectifsRestants),
    regles: decrireRegles(reglesDuMedecin),
    verification_web: verificationSurLeWeb ? "oui" : "non",
  };
}

export function valeursEstimation(demande: DemandeEstimationObjectifs): Record<string, string> {
  const { profil, poidsKg, age, objectifsPersonnels, objectifDePoids, caloriesGardeFou, reglesDuMedecin } = demande;
  const variation = objectifDePoids
    ? `${objectifDePoids.variationKg > 0 ? "+" : ""}${objectifDePoids.variationKg} kg d'ici le ${objectifDePoids.echeance}`
    : "aucun";
  return {
    profil: `${profil.sexe}, ${age} ans, ${profil.taille_cm} cm, ${poidsKg} kg, ${libelleDuNiveauDActivite(profil.niveau_activite)}.`,
    formule: String(caloriesGardeFou),
    objectif_de_poids: variation,
    objectifs_personnels: objectifsPersonnels || "aucun",
    regles: decrireRegles(reglesDuMedecin),
  };
}

export function valeursRendezVous(demande: DemandeRendezVous): Record<string, string> {
  const { samedi, periode, objectifs, reglesDuMedecin, interdites, aRefaire, reglages } = demande;
  const jours = periode.length === 0
    ? "Aucun Repas enregistré."
    : periode
      .map(({ journee, totaux }) =>
        `${journee} : ${NUTRIMENTS.map((n) => `${libelleDuNutriment(n)} ${totaux[n]} ${uniteDuNutriment(n)}`).join(", ")}`
      )
      .join("\n");
  const cibles = objectifs
    ? NUTRIMENTS_AVEC_OBJECTIF.flatMap((n) => (objectifs[n] === null ? [] : [`${libelleDuNutriment(n)} ${objectifs[n]} ${uniteDuNutriment(n)}`])).join(", ")
    : "aucun";
  return {
    samedi,
    totaux_des_jours: jours,
    objectifs: cibles,
    regles: decrireRegles(reglesDuMedecin),
    recettes: String(reglages.recettes),
    portions: String(reglages.portions),
    portions_nomade: String(reglages.portionsNomade),
    idees_rapides: String(IDEES_RAPIDES),
    matins_rapides: String(reglages.matinsRapides),
    interdites: interdites.join(", ") || "aucune",
    a_refaire: aRefaire.join(", ") || "aucune",
  };
}

/**
 * Un modèle de langage qui reçoit consignes, demande, schéma (et une photo, une recherche web éventuelles) et renvoie
 * un JSON brut, avec les pages citées par la recherche.
 */
type AppelModele = (
  tache: "analyse" | "redaction",
  messages: { consignes: string; demande: string },
  nomDuSchema: string,
  schema: unknown,
  options?: { photo?: PhotoDuRepas | null; rechercheWeb?: boolean },
) => Promise<{ json: unknown; sources: SourceWeb[] }>;

/** Une réponse que le noyau refuse (format, nombres demandés, variété) devient un échec de l'IA, à la raison claire. */
function reponseLue<T>(lire: () => T): T {
  try {
    return lire();
  } catch (e) {
    throw new EchecIA(e instanceof Error ? e.message : String(e), "la réponse de l'IA n'était pas exploitable, réessaie");
  }
}

/**
 * Lit l'analyse d'un Repas. Une liste de Constituants vide (description trop vague, photo sans repas) a sa propre
 * raison : l'utilisateur sait quoi corriger.
 */
export function lireAnalyseDeLIA(brut: unknown) {
  const constituants = (brut as { constituants?: unknown } | null)?.constituants;
  if (Array.isArray(constituants) && constituants.length === 0) {
    throw new EchecIA(
      "Aucun Constituant reconnu.",
      "l'IA n'a reconnu aucun aliment : précise ce que tu as mangé (plat, quantités), puis relance",
    );
  }
  return reponseLue(() => lireAnalyseRepas(brut));
}

/**
 * Lit un Plat cuisiné dicté (ticket 37). Aucun ingrédient reconnu (texte vide de sens, autre sujet) a sa propre
 * raison : l'utilisateur sait quoi redire.
 */
export function lireLectureDeLIA(brut: unknown): PlatCuisineLu {
  const lu = reponseLue(() => lirePlatCuisineDicte(brut));
  if (lu.ingredients.length === 0) {
    throw new EchecIA(
      "Aucun ingrédient reconnu.",
      "l'IA n'a reconnu aucun ingrédient : dis ce que tu as mis dans la marmite, avec les quantités, puis relance",
    );
  }
  return lu;
}

/** Les trois opérations, quel que soit le fournisseur : consignes de `prompts/`, puis lecture défensive du noyau. */
function iaAvec(appeler: AppelModele): IA {
  return {
    async analyserRepas(demande) {
      const { consignes, demande: texte } = await preparerMessages("analyse-repas", valeursAnalyse(demande));
      // La table de référence FAO à la fin des consignes (ticket 36b) : partie fixe, mise en cache par le fournisseur.
      const messages = { consignes: `${consignes}\n\n${tableDeReferenceEnTexte()}`, demande: texte };
      const { json, sources } = await appeler("analyse", messages, "analyse_repas", SCHEMA_ANALYSE, {
        photo: demande.photo,
        rechercheWeb: demande.verificationSurLeWeb,
      });
      const analyse = lireAnalyseDeLIA(json);
      // Les sources s'ajoutent après la lecture du noyau, qui coupe le Commentaire à 10 lignes.
      return { ...analyse, commentaire: ajouterLesSources(analyse.commentaire, sources) };
    },
    // Jamais de recherche web pour les Objectifs ni le Rendez-vous du samedi.
    async estimerObjectifs(demande) {
      const messages = await preparerMessages("estimation-objectifs", valeursEstimation(demande));
      const { json } = await appeler("redaction", messages, "estimation_objectifs", SCHEMA_ESTIMATION);
      return reponseLue(() => lireEstimationObjectifs(json));
    },
    async genererRendezVous(demande) {
      const messages = await preparerMessages("rendez-vous-du-samedi", valeursRendezVous(demande));
      const { json } = await appeler("redaction", messages, "rendez_vous", SCHEMA_RENDEZ_VOUS);
      return reponseLue(() => lireRendezVous(json, demande.reglages, demande.interdites));
    },
    // Même liste de modèles que l'analyse des Repas (avec le choix de l'utilisateur, ticket 35) : une lecture courte.
    async lirePlatCuisine(demande) {
      const messages = await preparerMessages("lecture-plat-cuisine", valeursLecturePlatCuisine(demande));
      const { json } = await appeler("analyse", messages, "lecture_plat_cuisine", SCHEMA_LECTURE_PLAT_CUISINE);
      return lireLectureDeLIA(json);
    },
  };
}

/** Listes par défaut (prix OpenRouter du 27 novembre 2026, ticket 27). */
export const MODELES_PAR_DEFAUT = {
  // Banc d'essai du 30/11/2026 (docs/banc-d-essai-modeles.md) : Terra le plus juste ; Haiku puis Luna en secours,
  // aussi justes que Gemini pour bien moins cher (Luna moins fiable sur photo, d'où la dernière place).
  analyse: ["openai/gpt-6.1-terra", "anthropic/claude-haiku-5.5", "openai/gpt-6-luna"],
  // Rédaction : Sonnet en dernier secours, sa réflexion obligatoire coûtait environ 0,15 $ par Rendez-vous (28/11/2026).
  redaction: ["openai/gpt-6.1-terra", "anthropic/claude-haiku-5.5", "anthropic/claude-sonnet-5.5"],
};

/** « a, b , c » → ["a", "b", "c"] ; vide → la liste par défaut. */
export function listeDeModeles(texte: string | undefined, parDefaut: string[]): string[] {
  const liste = (texte ?? "").split(",").map((m) => m.trim()).filter(Boolean);
  return liste.length > 0 ? liste : parDefaut;
}

/** Le choix de l'utilisateur pour chaque tâche, non vérifié (null ou absent : rien de choisi). */
export type ChoixBrutDesModeles = Partial<Record<TacheDIA, string | null>>;

/**
 * La liste envoyée à OpenRouter pour chaque tâche : le Modèle d'IA choisi par l'utilisateur (s'il est dans la liste
 * fermée), puis la liste du secret `OPENROUTER_MODELES_*` ou, à défaut, `MODELES_PAR_DEFAUT`, sans doublon.
 */
export function modelesParTache(
  secrets: Partial<Record<TacheDIA, string | undefined>>,
  choix: ChoixBrutDesModeles = {},
): Record<TacheDIA, string[]> {
  return {
    analyse: modelesAEssayer(choix.analyse, listeDeModeles(secrets.analyse, MODELES_PAR_DEFAUT.analyse)),
    redaction: modelesAEssayer(choix.redaction, listeDeModeles(secrets.redaction, MODELES_PAR_DEFAUT.redaction)),
  };
}

/** Plafond de tokens de réponse (borne le coût d'un appel) et délai, par tâche. */
const LIMITES = {
  // Une Edge Function a 150 s au plus : le délai laisse le temps de lire et d'enregistrer avant. La réflexion est
  // réduite : par défaut, le Rendez-vous du samedi était coupé par la limite de tokens. L'analyse (avec la table FAO,
  // ~17 000 tokens lus) a pris jusqu'à 47 s en usage réel et dépassé 50 s deux fois sur cinq le 10/12. Elle tourne
  // en tâche de fond (l'app ne l'attend pas) : 130 s, le plus possible sous les 150 s d'une Edge Function.
  analyse: { tokensMax: 4_000, effortDeReflexion: "low", delaiMs: 130_000 },
  redaction: { tokensMax: 16_000, effortDeReflexion: "low", delaiMs: 110_000 },
};

function iaOpenRouter(cle: string, modeles: { analyse: string[]; redaction: string[] }): IA {
  return iaAvec(async (tache, { consignes, demande }, nomDuSchema, schema, { photo, rechercheWeb } = {}) => {
    const { json, sources } = await appelerOpenRouter({
      cle,
      modeles: modeles[tache],
      consignes,
      demande,
      nomDuSchema,
      schema,
      image: photo,
      rechercheWeb,
      ...LIMITES[tache],
    });
    return { json, sources };
  });
}

/** Appelle Gemini avec une sortie JSON à schéma imposé et renvoie le JSON brut (à valider par le noyau). */
async function appelerGemini(cle: string, modele: string, consignes: string, demande: string, schema: unknown, photo: PhotoDuRepas | null) {
  const parties: unknown[] = [{ text: demande }];
  if (photo) parties.push({ inlineData: { mimeType: photo.typeMime, data: enBase64(photo.octets) } });
  const reponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: consignes }] },
      contents: [{ role: "user", parts: parties }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
    }),
  });
  if (!reponse.ok) {
    console.error("Gemini :", reponse.status, await reponse.text());
    throw new Error(`Gemini a répondu ${reponse.status}`);
  }

  // Les parties « thought » (raisonnement du modèle) ne font pas partie de la réponse JSON.
  const corps = await reponse.json();
  const texte = (corps?.candidates?.[0]?.content?.parts ?? [])
    .filter((p: { thought?: boolean }) => !p.thought)
    .map((p: { text?: string }) => p.text ?? "")
    .join("");
  return JSON.parse(texte) as unknown;
}

function iaGemini(cle: string, modele: string): IA {
  // Pas de recherche web avec Gemini en direct (mode de développement) : aucune source.
  return iaAvec(async (_tache, { consignes, demande }, _nom, schema, { photo } = {}) => ({
    json: await appelerGemini(cle, modele, consignes, demande, schema, photo ?? null),
    sources: [],
  }));
}
