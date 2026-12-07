import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Bouton } from "@/components/bouton";
import { useBulle } from "@/components/bulle";
import { Carte } from "@/components/carte";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { chargerChoixDesModeles, enregistrerChoixDesModeles } from "@/donnees/reglages";
import { useEnvoi } from "@/hooks/use-envoi";
import { useTheme } from "@/hooks/use-theme";
import {
  DATE_DES_PRIX,
  MODELES_D_IA,
  MODELE_PAR_DEFAUT,
  libelleDuPrix,
  type ChoixDesModeles,
  type ModeleDIA,
  type TacheDIA,
} from "@noyau";

const TACHES: { tache: TacheDIA; titre: string; detail: string }[] = [
  { tache: "analyse", titre: "Analyse des Repas", detail: "Texte et photo de chaque Repas" },
  { tache: "redaction", titre: "Rédaction", detail: "Estimation des Objectifs, Rendez-vous du samedi" },
];

/** « 30/11/2026 » */
const dateDesPrix = DATE_DES_PRIX.split("-").reverse().join("/");

/** Une option de la liste : un rond plein de la couleur principale quand elle est choisie. */
function OptionDeModele({ modele, choisi, onPress }: { modele: ModeleDIA; choisi: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: choisi }}
      accessibilityLabel={modele.nom}
      style={({ pressed }) => [styles.option, pressed && styles.appuyee]}>
      <View style={[styles.rond, { borderColor: choisi ? theme.accent : theme.textSecondary }]}>
        {choisi && <View style={[styles.point, { backgroundColor: theme.accent }]} />}
      </View>
      <View style={styles.textes}>
        <ThemedText type={choisi ? "smallBold" : "small"}>
          {modele.nom}
          {modele.id === MODELE_PAR_DEFAUT ? " (recommandé)" : ""}
          {modele.photos ? "" : " · sans photo"}
        </ThemedText>
        <ThemedText type="detail">{libelleDuPrix(modele)}</ThemedText>
        {modele.remarque && <ThemedText type="detail">{modele.remarque}</ThemedText>}
      </View>
    </Pressable>
  );
}

/**
 * Le Modèle d'IA de chaque tâche, choisi dans la liste fermée du noyau (du moins cher au plus cher). Si le modèle
 * choisi ne répond pas, les modèles par défaut prennent le relais.
 */
export function ChoixDuModele() {
  const [choix, setChoix] = useState<ChoixDesModeles | null>(null);
  const [chargementEchoue, setChargementEchoue] = useState(false);
  const { envoi, envoyer } = useEnvoi();
  const { signalerInfo } = useBulle();

  useEffect(() => {
    chargerChoixDesModeles().then(setChoix, () => setChargementEchoue(true));
  }, []);

  if (!choix) return chargementEchoue ? <ThemedText themeColor="textSecondary">La base ne répond pas.</ThemedText> : null;

  async function enregistrer() {
    if (choix && (await envoyer(() => enregistrerChoixDesModeles(choix)))) {
      signalerInfo("Modèles enregistrés : ils serviront dès le prochain appel à l'IA.");
    }
  }

  return (
    <>
      {TACHES.map(({ tache, titre, detail }) => (
        <Carte key={tache} titre={titre} detail={detail}>
          <View accessibilityRole="radiogroup" style={styles.liste}>
            {MODELES_D_IA.map((modele) => (
              <OptionDeModele
                key={modele.id}
                modele={modele}
                choisi={choix[tache] === modele.id}
                onPress={() => setChoix({ ...choix, [tache]: modele.id })}
              />
            ))}
          </View>
        </Carte>
      ))}
      <Carte>
        <ThemedText type="detail">
          Prix indicatifs relevés le {dateDesPrix} (entrée / sortie). Si le modèle choisi ne répond pas, un modèle de
          secours prend le relais.
        </ThemedText>
        <Bouton libelle="Enregistrer" onPress={enregistrer} enCours={envoi} />
      </Carte>
    </>
  );
}

const styles = StyleSheet.create({
  liste: { gap: Spacing.two },
  option: { minHeight: 44, flexDirection: "row", alignItems: "flex-start", gap: Spacing.three - 4 },
  rond: { width: 22, height: 22, marginTop: 2, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  point: { width: 10, height: 10, borderRadius: 5 },
  textes: { flex: 1, gap: Spacing.half },
  appuyee: { opacity: 0.7 },
});
