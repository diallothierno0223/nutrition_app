import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import {
  NUTRIMENTS,
  formaterQuantite,
  libelleDuNutriment,
  type ValeursNutritionnelles,
} from "@noyau";

/**
 * Les nutriments d'un Repas, d'un Constituant ou d'une Journée, en grille compacte. Les sucres libres s'affichent
 * sous les sucres totaux (« dont libres »), dont ils font partie (ticket 33).
 */
export function ValeursNutritionnelles({ valeurs }: { valeurs: ValeursNutritionnelles }) {
  return (
    <View style={styles.grille}>
      {NUTRIMENTS.filter((n) => n !== "sucres_libres").map((n) => (
        <View key={n} style={styles.cellule}>
          <ThemedText type="small" themeColor="textSecondary">
            {libelleDuNutriment(n)}
          </ThemedText>
          <ThemedText type="smallBold">{formaterQuantite(n, valeurs[n])}</ThemedText>
          {n === "sucres" && (
            <ThemedText type="small" themeColor="textSecondary">
              dont libres {formaterQuantite("sucres_libres", valeurs.sucres_libres)}
            </ThemedText>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grille: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.three },
  cellule: { minWidth: 88 },
});
