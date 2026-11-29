import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, View } from "react-native";

import { Bouton } from "@/components/bouton";
import { useBulle } from "@/components/bulle";
import { Carte } from "@/components/carte";
import { ContenuRendezVous } from "@/components/contenu-rendez-vous";
import { Ecran } from "@/components/ecran";
import { LigneDeListe } from "@/components/ligne-de-liste";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { fuseauDuTelephone } from "@/donnees/repas";
import { dernierRendezVous, genererRendezVous, type RendezVous } from "@/donnees/samedi";
import { messageDEchec } from "@/synchro/reseau";
import { rendezVousManquant, samediDeReference } from "@noyau";

export default function Samedi() {
  const [rendezVous, setRendezVous] = useState<RendezVous | null | undefined>(undefined);
  const [generation, setGeneration] = useState(false);
  const [chargementEchoue, setChargementEchoue] = useState(false);
  const { signalerErreur } = useBulle();

  const charger = useCallback(async () => {
    try {
      const dernier = await dernierRendezVous();
      setRendezVous(dernier);
      setChargementEchoue(false);
      return dernier;
    } catch {
      setChargementEchoue(true);
      return undefined;
    }
  }, []);

  // Si le samedi est passé 6 h et que rien n'est prêt (traitement automatique en échec), on génère tout de suite,
  // une seule fois par samedi tant que l'écran vit : après un échec, c'est le bouton qui relance.
  const samediTente = useRef<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      charger().then((dernier) => {
        const maintenant = new Date();
        const fuseau = fuseauDuTelephone();
        const samedi = samediDeReference(maintenant, fuseau);
        if (
          dernier !== undefined &&
          !enCours.current &&
          samediTente.current !== samedi &&
          rendezVousManquant(maintenant, fuseau, dernier?.samedi ?? null)
        ) {
          samediTente.current = samedi;
          generer(false);
        }
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [charger]),
  );

  const enCours = useRef(false);
  async function generer(force: boolean) {
    if (enCours.current) return;
    enCours.current = true;
    setGeneration(true);
    try {
      await genererRendezVous(force);
      await charger();
    } catch (e) {
      signalerErreur(messageDEchec(e, "La génération a échoué. Vérifie ta connexion et réessaie."));
    } finally {
      enCours.current = false;
      setGeneration(false);
    }
  }

  function confirmerNouvelleGeneration() {
    Alert.alert(
      "Nouvelle génération ?",
      "Les Recettes de la semaine seront remplacées : les cases cochées et le choix des Recettes de la Liste de courses repartent de zéro. Tes ajouts manuels et les marques « à refaire » sont gardés.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Regénérer", onPress: () => generer(true) },
      ],
    );
  }

  return (
    <Ecran titre="Rendez-vous du samedi">
      {(generation || chargementEchoue) && (
        <Carte>
          {generation && (
            <View style={styles.progression}>
              <ActivityIndicator />
              <ThemedText themeColor="textSecondary" style={styles.texteProgression}>
                Préparation de ton Rendez-vous… (jusqu'à une minute)
              </ThemedText>
            </View>
          )}
          {chargementEchoue && <ThemedText themeColor="textSecondary">La base ne répond pas.</ThemedText>}
        </Carte>
      )}

      {rendezVous === null && !generation && (
        <Carte
          titre="Pas encore de Rendez-vous"
          detail="Il est préparé chaque samedi à partir de 6 h ; tu peux aussi le lancer maintenant.">
          <Bouton libelle="Préparer mon Rendez-vous" onPress={() => generer(false)} />
        </Carte>
      )}

      {rendezVous && (
        <ContenuRendezVous
          rendezVous={rendezVous}
          sousLeBilan={
            <LigneDeListe
              titre="Liste de courses"
              detail="Ingrédients des Recettes choisies, à cocher au marché"
              onPress={() => router.push({ pathname: "/courses/[id]", params: { id: rendezVous.id } })}
            />
          }
        />
      )}

      <Carte titre="Historique et réglages">
        {rendezVous && (
          <Bouton
            libelle="Nouvelle génération"
            variante="secondaire"
            onPress={confirmerNouvelleGeneration}
            desactive={generation}
          />
        )}
        <LigneDeListe titre="Rendez-vous passés" onPress={() => router.push("/rendez-vous")} />
        <LigneDeListe titre="Réglages du samedi" onPress={() => router.push("/reglages/samedi")} />
      </Carte>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  progression: { flexDirection: "row", alignItems: "center", gap: Spacing.two },
  texteProgression: { flex: 1 },
});
