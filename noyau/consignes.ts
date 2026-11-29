// Consignes de l'IA : un fichier texte par action, dans `prompts/` à la racine du dépôt, lisible et modifiable par
// l'utilisateur. Format :
//
//   ACTION : <nom de l'action>
//   … (en-tête libre : quand l'action est appelée, modèles utilisés…)
//   === CONSIGNES ===        message système envoyé tel quel au modèle
//   === DEMANDE ===          message de l'utilisateur, avec des emplacements {{nom}} remplis par l'app
//   === RÉPONSE ATTENDUE === pour information : le format exact est imposé par le schéma JSON du code

export type FichierDeConsignes = {
  action: string;
  consignes: string;
  demande: string;
  reponseAttendue: string;
};

const SECTIONS = ["CONSIGNES", "DEMANDE", "RÉPONSE ATTENDUE"] as const;

export function lireFichierDeConsignes(texte: string): FichierDeConsignes {
  const lignes = texte.replaceAll("\r\n", "\n").split("\n");
  const contenu: Partial<Record<(typeof SECTIONS)[number], string[]>> = {};
  let courante: string[] | null = null;
  const entete: string[] = [];
  for (const ligne of lignes) {
    const titre = /^=== (.+) ===\s*$/.exec(ligne)?.[1];
    if (titre && (SECTIONS as readonly string[]).includes(titre)) {
      courante = contenu[titre as (typeof SECTIONS)[number]] = [];
    } else {
      (courante ?? entete).push(ligne);
    }
  }
  const section = (nom: (typeof SECTIONS)[number]) => {
    const texteSection = contenu[nom]?.join("\n").trim();
    if (!texteSection) throw new Error(`Fichier de consignes : section « === ${nom} === » absente ou vide`);
    return texteSection;
  };
  const action = entete.map((l) => /^ACTION\s*:\s*(.+)$/.exec(l)?.[1]?.trim()).find(Boolean);
  if (!action) throw new Error("Fichier de consignes : ligne « ACTION : … » absente");
  return { action, consignes: section("CONSIGNES"), demande: section("DEMANDE"), reponseAttendue: section("RÉPONSE ATTENDUE") };
}

const EMPLACEMENT = /\{\{\s*([a-z0-9_]+)\s*\}\}/g;

/** Les emplacements {{nom}} d'un modèle de demande, dans l'ordre, sans doublon. */
export function emplacementsDe(modele: string): string[] {
  return [...new Set([...modele.matchAll(EMPLACEMENT)].map((m) => m[1] as string))];
}

/**
 * Remplit le modèle de demande. Toute valeur manquante ou en trop est une erreur : elle signale que le fichier de
 * consignes et le code ne parlent plus des mêmes emplacements.
 */
export function remplirDemande(modele: string, valeurs: Record<string, string>): string {
  const attendus = emplacementsDe(modele);
  const manquants = attendus.filter((nom) => !(nom in valeurs));
  if (manquants.length > 0) throw new Error(`Consignes : emplacement(s) sans valeur : ${manquants.join(", ")}`);
  const enTrop = Object.keys(valeurs).filter((nom) => !attendus.includes(nom));
  if (enTrop.length > 0) throw new Error(`Consignes : valeur(s) sans emplacement : ${enTrop.join(", ")}`);
  return modele.replace(EMPLACEMENT, (_, nom: string) => valeurs[nom] as string);
}
