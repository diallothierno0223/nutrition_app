// Sources d'une vérification sur le web (ticket 30) : le serveur les ajoute à la fin du Commentaire du repas, sous
// « Sources : », une par ligne avec son lien ; l'app rend les liens du Commentaire cliquables.

/** Une page consultée par l'IA pendant la recherche web. */
export type SourceWeb = { titre: string; url: string };

const LIEN_WEB = /^https?:\/\/\S+$/i;

/** Le nom du site d'une adresse (« fr.openfoodfacts.org »), pour une source sans titre. */
function nomDuSite(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/** Le Commentaire suivi du bloc « Sources : » (liens web seulement, chaque adresse une fois) ; inchangé sans source. */
export function ajouterLesSources(commentaire: string, sources: readonly SourceWeb[]): string {
  const vues = new Set<string>();
  const lignes = sources.flatMap(({ titre, url }) => {
    const adresse = url.trim();
    if (!LIEN_WEB.test(adresse) || vues.has(adresse)) return [];
    vues.add(adresse);
    // Un titre sur plusieurs lignes casserait le format « une source par ligne ».
    return [`- ${titre.replace(/\s+/g, " ").trim() || nomDuSite(adresse)} : ${adresse}`];
  });
  return lignes.length === 0 ? commentaire : `${commentaire}\n\nSources :\n${lignes.join("\n")}`;
}

/** Un morceau de texte, ou un lien à ouvrir quand `url` est présent. */
export type MorceauDeTexte = { texte: string; url?: string };

// Une adresse web s'arrête à l'espace ; la ponctuation qui la termine (« . », « ) »…) reste dans le texte.
const LIENS = /https?:\/\/[^\s]*[^\s.,;:!?)\]'"»]/gi;

/** Découpe un texte (le Commentaire) en morceaux de texte et en liens web. */
export function decouperLesLiens(texte: string): MorceauDeTexte[] {
  const morceaux: MorceauDeTexte[] = [];
  let debut = 0;
  for (const trouve of texte.matchAll(LIENS)) {
    const index = trouve.index ?? 0;
    if (index > debut) morceaux.push({ texte: texte.slice(debut, index) });
    morceaux.push({ texte: trouve[0], url: trouve[0] });
    debut = index + trouve[0].length;
  }
  if (debut < texte.length || morceaux.length === 0) morceaux.push({ texte: texte.slice(debut) });
  return morceaux;
}
