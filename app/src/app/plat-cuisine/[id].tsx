import { Stack, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { Bouton } from "@/components/bouton";
import { useBulle } from "@/components/bulle";
import { Carte } from "@/components/carte";
import { Champ } from "@/components/champ";
import { Ecran } from "@/components/ecran";
import { LigneDeListe } from "@/components/ligne-de-liste";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import {
  chargerPlatCuisine,
  mangerUnePart,
  supprimerPlatCuisine,
  type PlatCuisineDetaille,
} from "@/donnees/plats-cuisines";
import { useEnvoi } from "@/hooks/use-envoi";
import { rafraichirNotifications } from "@/notifications/programmation";
import { formaterNombre, libelleDeJournee } from "@noyau";

/**
 * Un Plat cuisiné : ce qu'il y a dans la marmite, et la saisie d'une part (« 300 g de sauce »), que l'IA calcule
 * d'après la marmite. La première part analysée devient un Plat, à réutiliser ensuite avec le Coefficient de portion.
 */
export default function DetailPlatCuisine() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [plat, setPlat] = useState<PlatCuisineDetaille | null | undefined>(undefined);
  const [part, setPart] = useState("");
  const [enPlus, setEnPlus] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const { signalerErreur } = useBulle();
  const gestion = useEnvoi("Suppression impossible. Vérifie ta connexion.");

  // Rechargé à chaque retour sur l'écran : après une modification, ou quand la première part est devenue un Plat.
  useFocusEffect(
    useCallback(() => {
      chargerPlatCuisine(id).then(setPlat, () => setPlat((actuel) => actuel ?? null));
    }, [id]),
  );

  if (plat === undefined) return <Ecran />;
  if (plat === null) {
    return (
      <Ecran>
        <ThemedText>Ce plat cuisiné est introuvable.</ThemedText>
      </Ecran>
    );
  }
  const courant = plat;

  async function enregistrerLaPart() {
    setEnvoi(true);
    try {
      const { id: repasId, erreurDAnalyse } = await mangerUnePart(courant, part, enPlus);
      setPart("");
      setEnPlus("");
      rafraichirNotifications();
      router.push({ pathname: "/repas/[id]", params: { id: repasId } });
      if (erreurDAnalyse) signalerErreur(erreurDAnalyse);
    } catch {
      signalerErreur("Le Repas n'a pas pu être enregistré. Vérifie ta connexion.");
    } finally {
      setEnvoi(false);
    }
  }

  function confirmerSuppression() {
    Alert.alert(
      "Supprimer ce plat cuisiné ?",
      "Les Repas déjà enregistrés et le Plat de ta part ne changent pas.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: async () => {
            if (await gestion.envoyer(() => supprimerPlatCuisine(courant.id))) router.back();
          },
        },
      ],
    );
  }

  return (
    <Ecran>
      <Stack.Screen options={{ title: plat.nom }} />

      {plat.plat && (
        <Carte
          titre="Ta part, à réutiliser"
          detail="Ta première part est enregistrée comme Plat : reprends-la avec ×0,5, ×1 ou ×1,5, sans nouvelle analyse.">
          <LigneDeListe
            titre={plat.plat.nom}
            onPress={() => router.push({ pathname: "/plat/[id]", params: { id: courant.plat?.id ?? "" } })}
          />
        </Carte>
      )}

      <Carte
        titre={plat.plat ? "Une autre part" : "Manger une part"}
        detail="Pèse ta part si tu peux : l'IA la calcule d'après la marmite.">
        <Champ
          libelle="Ma part"
          placeholder="Ex. : 300 g de sauce avec 2 morceaux de poulet"
          multiline
          value={part}
          onChangeText={setPart}
        />
        <Champ
          libelle="En plus, hors de la marmite (facultatif)"
          placeholder="Ex. : 150 g de riz cuit à part, une banane"
          multiline
          value={enPlus}
          onChangeText={setEnPlus}
        />
        <Bouton libelle="Analyser et enregistrer" onPress={enregistrerLaPart} desactive={!part.trim()} enCours={envoi} />
      </Carte>

      <Carte titre="Dans la marmite" detail={`Cuisiné le ${libelleDeJournee(plat.cuisine_le)}`}>
        {plat.ingredients.map((i, index) => (
          <ThemedText key={index} type="small">
            • {i.nom} : {i.quantite}
          </ThemedText>
        ))}
        <ThemedText themeColor="textSecondary">
          {plat.poids_cuit_g === null
            ? "Marmite cuite non pesée : l'IA estime l'évaporation (confiance moyenne)."
            : `Marmite cuite : ${formaterNombre(plat.poids_cuit_g)} g.`}
        </ThemedText>
        {plat.texte_dicte && (
          <ThemedText type="detail">Ta description : « {plat.texte_dicte} »</ThemedText>
        )}
      </Carte>

      <Carte titre="Gérer le plat cuisiné">
        <View style={styles.actions}>
          <Bouton
            libelle="Modifier"
            variante="secondaire"
            onPress={() => router.push({ pathname: "/plat-cuisine/saisie", params: { id: courant.id } })}
          />
          <Bouton libelle="Supprimer" variante="discret" onPress={confirmerSuppression} enCours={gestion.envoi} />
        </View>
      </Carte>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two },
});
