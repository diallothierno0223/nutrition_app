import { Linking } from "react-native";

import { useBulle } from "@/components/bulle";
import { ThemedText } from "@/components/themed-text";
import { decouperLesLiens } from "@noyau";

/**
 * Un texte dont les adresses web s'ouvrent d'un appui (ticket 30 : sources du Commentaire après une vérification sur
 * le web). Un appui long laisse copier le texte, adresses comprises.
 */
export function TexteAvecLiens({ texte }: { texte: string }) {
  const { signalerErreur } = useBulle();
  return (
    <ThemedText selectable>
      {decouperLesLiens(texte).map(({ texte: morceau, url }, i) =>
        url ? (
          <ThemedText
            key={i}
            type="linkPrimary"
            style={{ textDecorationLine: "underline" }}
            accessibilityRole="link"
            onPress={() => Linking.openURL(url).catch(() => signalerErreur("Impossible d'ouvrir ce lien."))}>
            {morceau}
          </ThemedText>
        ) : (
          morceau
        ),
      )}
    </ThemedText>
  );
}
