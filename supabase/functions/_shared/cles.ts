// Clés du projet pour les Edge Functions. Supabase remplace les clés classiques (JWT `anon` et `service_role`,
// retirées début 2027) par des clés `sb_publishable_…` et `sb_secret_…`, fournies dans SUPABASE_PUBLISHABLE_KEYS et
// SUPABASE_SECRET_KEYS (JSON : { "<nom>": "<clé>" }, la clé créée avec le projet s'appelle « default »).
// La nouvelle clé est préférée ; la clé classique sert de repli tant qu'elle existe (base locale, tests).

function nouvellesCles(variable: string): string[] {
  try {
    const parNom = JSON.parse(Deno.env.get(variable) ?? "{}") as Record<string, unknown>;
    const parDefaut = typeof parNom.default === "string" ? [parNom.default] : [];
    const autres = Object.values(parNom).filter((c): c is string => typeof c === "string" && !parDefaut.includes(c));
    return [...parDefaut, ...autres];
  } catch {
    return [];
  }
}

function cles(nouvelles: string, classique: string): string[] {
  const ancienne = Deno.env.get(classique);
  return [...nouvellesCles(nouvelles), ...(ancienne ? [ancienne] : [])];
}

function premiere(liste: string[], quoi: string): string {
  const cle = liste[0];
  if (!cle) throw new Error(`Aucune clé ${quoi} dans l'environnement de la fonction`);
  return cle;
}

/** La clé publique (droits d'un visiteur, RLS appliquée) : pour un client qui agit avec la session de l'utilisateur. */
export function clePublique(): string {
  return premiere(cles("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), "publique");
}

/** La clé secrète (contourne la RLS) : réservée aux traitements serveur. */
export function cleSecrete(): string {
  return premiere(cles("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), "secrète");
}

/** Toutes les clés secrètes valides, pour reconnaître un appel du traitement automatique (nouvelle ou classique). */
export function clesSecretes(): string[] {
  return cles("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
}
