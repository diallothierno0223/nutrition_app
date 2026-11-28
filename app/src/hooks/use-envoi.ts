import { useState } from "react";

import { useBulle } from "@/components/bulle";
import { messageDEchec } from "@/synchro/reseau";

/**
 * Une action envoyée au serveur depuis un formulaire : indicateur d'envoi, et bulle d'erreur en cas d'échec (la
 * raison précise quand elle est connue : hors ligne, message d'une Edge Function). `envoyer` renvoie true si
 * l'action a réussi.
 */
export function useEnvoi(messageDErreur = "Modification impossible. Vérifie ta connexion.") {
  const [envoi, setEnvoi] = useState(false);
  const { signalerErreur } = useBulle();

  async function envoyer(action: () => Promise<unknown>): Promise<boolean> {
    setEnvoi(true);
    try {
      await action();
      return true;
    } catch (e) {
      signalerErreur(messageDEchec(e, messageDErreur));
      return false;
    } finally {
      setEnvoi(false);
    }
  }

  return { envoi, envoyer };
}
