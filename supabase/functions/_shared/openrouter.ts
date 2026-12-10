// Appel à OpenRouter (API compatible OpenAI) : une liste de modèles essayés dans l'ordre (bascule automatique sur
// toute erreur), une réponse JSON imposée par un schéma, et seulement des fournisseurs qui respectent ce schéma et ne
// conservent pas les données. Documentation lue le 27 novembre 2026 :
// https://openrouter.ai/docs/guides/routing/model-fallbacks, https://openrouter.ai/docs/features/structured-outputs

import type { SourceWeb } from "../../../noyau/index.ts";

export const URL_OPENROUTER = "https://openrouter.ai/api/v1/chat/completions";

export type ImageJointe = { typeMime: string; octets: Uint8Array };

export type DemandeOpenRouter = {
  cle: string;
  modeles: string[];
  consignes: string;
  demande: string;
  /** Nom court du schéma (lettres, chiffres, _), exigé par l'API. */
  nomDuSchema: string;
  schema: unknown;
  image?: ImageJointe | null;
  /** Plafond de tokens de la réponse : borne le coût d'un appel. */
  tokensMax: number;
  /**
   * Effort de réflexion du modèle. Ses tokens comptent dans `tokensMax` et se paient comme la réponse ; certains
   * modèles (Sonnet 5.5) réfléchissent toujours et ignorent un plafond en tokens, d'où un effort plutôt qu'un plafond.
   */
  effortDeReflexion: "low" | "medium" | "high";
  delaiMs: number;
  /** Recherche web (ticket 30), seulement quand l'utilisateur la demande : elle se paie à chaque appel. */
  rechercheWeb?: boolean;
};

export type ReponseOpenRouter = {
  /** Le JSON brut de la réponse, à faire valider par le noyau métier. */
  json: unknown;
  /** Le modèle qui a réellement répondu (après bascule éventuelle). */
  modele: string;
  usage: { prompt_tokens?: number; completion_tokens?: number; cost?: number } | null;
  /** Les pages citées par la recherche web, chacune une fois ; vide sans recherche. */
  sources: SourceWeb[];
};

/** Les octets en base64, par morceaux pour ne pas dépasser la pile avec une photo de plusieurs centaines de Ko. */
export function enBase64(octets: Uint8Array): string {
  let binaire = "";
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(binaire);
}


/** Contraintes de valeur que certains fournisseurs refusent en mode strict ; le noyau métier les vérifie après coup. */
const CONTRAINTES_RETIREES = new Set(["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "minItems", "maxItems"]);

/**
 * Le schéma tel qu'envoyé en mode strict : chaque objet n'accepte que ses propriétés déclarées, et les contraintes de
 * valeur sont retirées (sinon un fournisseur qui les refuse ferait échouer l'appel). Les schémas du code restent
 * complets et lisibles ; la validation complète est celle du noyau.
 */
export function schemaStrict(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(schemaStrict);
  if (typeof schema !== "object" || schema === null) return schema;
  const copie: Record<string, unknown> = Object.fromEntries(
    Object.entries(schema as Record<string, unknown>)
      .filter(([cle]) => !CONTRAINTES_RETIREES.has(cle))
      .map(([cle, valeur]) => [cle, cle === "properties" ? proprietesStrictes(valeur) : schemaStrict(valeur)]),
  );
  if (copie.type === "object") copie.additionalProperties = false;
  return copie;
}

/** Les propriétés d'un objet : leurs noms ne sont pas des mots-clés de schéma (un champ pourrait s'appeler « minimum »). */
function proprietesStrictes(proprietes: unknown): unknown {
  if (typeof proprietes !== "object" || proprietes === null) return proprietes;
  return Object.fromEntries(Object.entries(proprietes as Record<string, unknown>).map(([nom, s]) => [nom, schemaStrict(s)]));
}

export function corpsDeRequete(d: DemandeOpenRouter): unknown {
  const contenu: unknown[] = [{ type: "text", text: d.demande }];
  if (d.image) contenu.push({ type: "image_url", image_url: { url: `data:${d.image.typeMime};base64,${enBase64(d.image.octets)}` } });
  return {
    models: d.modeles,
    messages: [
      { role: "system", content: d.consignes },
      { role: "user", content: contenu },
    ],
    response_format: { type: "json_schema", json_schema: { name: d.nomDuSchema, strict: true, schema: schemaStrict(d.schema) } },
    // Seulement des fournisseurs qui appliquent le schéma, et aucun qui conserve ou réutilise les données.
    provider: { require_parameters: true, data_collection: "deny" },
    max_tokens: d.tokensMax,
    // Par défaut, la réflexion peut consommer la limite et couper la réponse JSON (Rendez-vous du samedi, novembre 2026).
    reasoning: { effort: d.effortDeReflexion },
    // Outil de recherche côté serveur (le plugin « web » est déprécié). Sonde du 1er décembre 2026
    // (scripts/sonde-recherche-web.ts) : compatible avec le schéma strict ; environ 0,014 $ par appel avec Terra.
    ...(d.rechercheWeb && {
      tools: [{ type: "openrouter:web_search", parameters: { engine: "exa", max_results: 3, max_uses: 1 } }],
    }),
  };
}

type Annotation = { type?: string; url_citation?: { url?: string; title?: string } };

/** Les pages citées (annotations `url_citation`), chacune une fois. */
function lireSources(annotations: Annotation[] | undefined): SourceWeb[] {
  const sources = new Map<string, SourceWeb>();
  for (const a of annotations ?? []) {
    const url = a.type === "url_citation" ? a.url_citation?.url : undefined;
    if (url && !sources.has(url)) sources.set(url, { titre: a.url_citation?.title ?? "", url });
  }
  return [...sources.values()];
}

/**
 * Échec de l'IA. `message` : le détail, enregistré sur le Repas et dans les journaux. `raison` : la cause en clair,
 * sans texte du fournisseur, que les Edge Functions renvoient à l'app pour l'afficher.
 */
export class EchecIA extends Error {
  readonly raison: string;
  constructor(message: string, raison?: string) {
    super(message);
    this.name = "EchecIA";
    this.raison = raison ?? message.charAt(0).toLowerCase() + message.slice(1).replace(/\.$/, "");
  }
}

/** La cause d'un refus d'OpenRouter, d'après son statut HTTP. */
function raisonDuStatut(statut: number): string {
  if (statut === 402) return "crédit OpenRouter épuisé, recharge-le sur openrouter.ai";
  if (statut === 401 || statut === 403) return "clé OpenRouter refusée";
  if (statut === 429) return "trop de demandes en peu de temps, réessaie dans une minute";
  if (statut === 408 || statut >= 500) return "les modèles d'IA sont indisponibles pour le moment";
  return `les modèles d'IA ont refusé la demande (${statut})`;
}

/** La raison à montrer à l'utilisateur, ou null pour une erreur interne (base, code) dont le détail ne le concerne pas. */
export function raisonPourLUtilisateur(e: unknown): string | null {
  return e instanceof EchecIA ? e.raison : null;
}

/** Le message d'échec renvoyé à l'app : « L'analyse a échoué : crédit OpenRouter épuisé… ». */
export function messageDEchecIA(action: string, e: unknown): string {
  const raison = raisonPourLUtilisateur(e);
  return raison ? `${action} a échoué : ${raison}.` : `${action} a échoué, réessaie plus tard.`;
}

type Choix = {
  finish_reason?: string;
  message?: {
    content?: string | { type?: string; text?: string }[] | null;
    refusal?: string | null;
    annotations?: Annotation[];
  };
};

/**
 * Lit la réponse. Les échecs (refus, réponse vide, coupée ou qui n'est pas du JSON) deviennent des erreurs au message
 * court : il est enregistré sur le Repas et affiché dans sa fiche.
 */
export function lireReponse(corps: unknown): ReponseOpenRouter {
  const c = corps as { model?: string; usage?: ReponseOpenRouter["usage"]; choices?: Choix[] };
  const choix = c.choices?.[0];
  const message = choix?.message;
  if (message?.refusal) throw new EchecIA(`Le modèle a refusé de répondre (${message.refusal}).`, "le modèle a refusé de répondre");
  const contenu = message?.content;
  const texte = Array.isArray(contenu) ? contenu.map((p) => p.text ?? "").join("") : contenu;
  if (!texte) throw new EchecIA("Le modèle a renvoyé une réponse vide.");
  if (choix?.finish_reason === "length") throw new EchecIA("Réponse coupée par la limite de longueur.");
  let json: unknown;
  try {
    json = JSON.parse(texte);
  } catch {
    throw new EchecIA("Le modèle n'a pas répondu en JSON.");
  }
  return { json, modele: c.model ?? "inconnu", usage: c.usage ?? null, sources: lireSources(message?.annotations) };
}

export async function appelerOpenRouter(d: DemandeOpenRouter, envoyer: typeof fetch = fetch): Promise<ReponseOpenRouter> {
  const delaiDepasse = (e: unknown) => {
    if (e instanceof Error && e.name === "TimeoutError") throw new EchecIA(`Aucune réponse en ${d.delaiMs / 1000} s.`);
    throw e;
  };
  let reponse: Response;
  try {
    reponse = await envoyer(URL_OPENROUTER, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${d.cle}`,
        // Nom de l'app dans le tableau de bord OpenRouter (les deux noms d'en-tête existent selon les pages de la doc).
        "X-Title": "Suivi nutritionnel",
        "X-OpenRouter-Title": "Suivi nutritionnel",
      },
      body: JSON.stringify(corpsDeRequete(d)),
      signal: AbortSignal.timeout(d.delaiMs),
    });
  } catch (e) {
    return delaiDepasse(e);
  }
  if (!reponse.ok) {
    // Toute la liste de modèles a échoué : OpenRouter renvoie l'erreur du dernier. Le détail va dans les journaux.
    console.error(`OpenRouter ${reponse.status} :`, (await reponse.text()).slice(0, 1000));
    throw new EchecIA(`Aucun modèle n'a pu répondre (${reponse.status}).`, raisonDuStatut(reponse.status));
  }
  // Modèle et consommation journalisés avant la lecture : une réponse coupée ou invalide garde aussi sa trace.
  // OpenRouter envoie les en-têtes tout de suite et fait attendre le corps : le délai peut tomber pendant sa lecture.
  const corps = (await reponse.json().catch(delaiDepasse)) as { model?: string; usage?: unknown };
  console.info(`OpenRouter : ${d.nomDuSchema} par ${corps.model ?? "inconnu"}`, JSON.stringify(corps.usage ?? null));
  return lireReponse(corps);
}
