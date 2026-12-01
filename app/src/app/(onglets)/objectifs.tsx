import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Bouton } from "@/components/bouton";
import { useBulle } from "@/components/bulle";
import { Carte } from "@/components/carte";
import { Champ } from "@/components/champ";
import { Ecran } from "@/components/ecran";
import { LigneDeListe } from "@/components/ligne-de-liste";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { chargerObjectifEau } from "@/donnees/hydratation";
import { chargerObjectifs, enregistrerObjectifs } from "@/donnees/objectifs";
import { datesDeModification, estimerObjectifs, type ResultatEstimation } from "@/donnees/profil";
import { lireNombre, versTexte } from "@/lib/saisie";
import { messageDEchec } from "@/synchro/reseau";
import {
  NUTRIMENTS_AVEC_OBJECTIF,
  PART_MAX_SUCRES_LIBRES_POURCENT,
  SEUIL_ECART_GARDE_FOU,
  explicationDuNutriment,
  formaterNombre,
  plafondDeSucresLibres,
  libelleDuNutriment,
  libelleDuSens,
  reestimationAProposer,
  sensDuNutriment,
  uniteDuNutriment,
  type NutrimentAvecObjectif,
  type ObjectifsJournaliers,
} from "@noyau";

type Saisie = Record<NutrimentAvecObjectif, string>;

const versSaisie = (o: ObjectifsJournaliers): Saisie =>
  Object.fromEntries(NUTRIMENTS_AVEC_OBJECTIF.map((n) => [n, versTexte(o[n])])) as Saisie;

/** Champ vide : pas d'Objectif. Renvoie undefined si une valeur est invalide. */
function depuisSaisie(saisie: Saisie): ObjectifsJournaliers | undefined {
  const objectifs = {} as ObjectifsJournaliers;
  for (const n of NUTRIMENTS_AVEC_OBJECTIF) {
    const valeur = lireNombre(saisie[n]);
    if (valeur === undefined || (valeur !== null && valeur <= 0)) return undefined;
    objectifs[n] = valeur;
  }
  return objectifs;
}

/** Le repère de l'OMS pour les sucres libres (10 % des calories saisies), quand les calories sont lisibles. */
function reperesOms(calories: string) {
  const valeur = lireNombre(calories);
  if (!valeur || valeur <= 0) return null;
  return (
    <ThemedText type="small" themeColor="textSecondary">
      Repère OMS : {formaterNombre(plafondDeSucresLibres(valeur), 0)} g ({PART_MAX_SUCRES_LIBRES_POURCENT} % des calories)
    </ThemedText>
  );
}

type Etat = {
  /** Les Objectifs enregistrés, affichés à côté d'une proposition. */
  actuels: Saisie;
  /** Ce qui sera appliqué : les Objectifs actuels, ou la proposition de l'IA modifiée à la main. */
  saisie: Saisie;
  /** Objectif d'eau saisi en litres (fixé à la main, l'IA ne l'estime pas). */
  eauLitres: string;
  aReestimer: boolean;
  sansObjectifs: boolean;
};

export default function Objectifs() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [proposition, setProposition] = useState<ResultatEstimation | null>(null);
  const [chargementEchoue, setChargementEchoue] = useState(false);
  const { signalerErreur, signalerInfo } = useBulle();
  const [estimationEnCours, setEstimationEnCours] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  // Recharger écarte toute proposition ouverte : on n'applique jamais autre chose que ce qui est affiché.
  const charger = useCallback(() => {
    Promise.all([chargerObjectifs(), chargerObjectifEau(), datesDeModification()]).then(
      ([objectifs, eauMl, dates]) => {
        setProposition(null);
        setChargementEchoue(false);
        setEtat({
          actuels: versSaisie(objectifs),
          saisie: versSaisie(objectifs),
          eauLitres: eauMl === null ? "" : versTexte(eauMl / 1000),
          aReestimer: reestimationAProposer(dates.objectifs, dates.sources),
          sansObjectifs: dates.objectifs === null,
        });
      },
      () => setChargementEchoue(true),
    );
  }, []);
  useFocusEffect(charger);

  async function estimer() {
    setEstimationEnCours(true);
    const resultat = await estimerObjectifs();
    setEstimationEnCours(false);
    if ("erreur" in resultat) return signalerErreur(resultat.erreur);
    setProposition(resultat);
    const proposee = Object.fromEntries(NUTRIMENTS_AVEC_OBJECTIF.map((n) => [n, versTexte(resultat.estimation[n].valeur)])) as Saisie;
    setEtat((e) => e && { ...e, saisie: proposee });
  }

  async function appliquer() {
    if (!etat) return;
    const objectifs = depuisSaisie(etat.saisie);
    if (!objectifs) return signalerErreur("Chaque Objectif doit être un nombre positif, ou rester vide.");
    const eauLitres = lireNombre(etat.eauLitres);
    if (eauLitres === undefined || (eauLitres !== null && (eauLitres <= 0 || eauLitres > 10))) {
      return signalerErreur("L'objectif d'eau doit être entre 0 et 10 litres, ou rester vide.");
    }
    setEnvoi(true);
    try {
      await enregistrerObjectifs(objectifs, eauLitres === null ? null : Math.round(eauLitres * 1000));
      signalerInfo("Objectifs appliqués.");
      charger();
    } catch (e) {
      signalerErreur(messageDEchec(e, "Enregistrement impossible. Vérifie ta connexion."));
    } finally {
      setEnvoi(false);
    }
  }

  if (!etat) {
    return (
      <Ecran titre="Objectifs">
        {chargementEchoue && (
          <ThemedText themeColor="textSecondary">Impossible de charger tes données. Vérifie ta connexion.</ThemedText>
        )}
      </Ecran>
    );
  }

  const gardeFou = proposition?.garde_fou;

  return (
    <Ecran titre="Objectifs">
      <Carte titre="Estimation par l'IA" detail="À partir de ton Profil, de tes Pesées et des Règles du médecin">
        {etat.sansObjectifs && !proposition && (
          <ThemedText themeColor="textSecondary">
            Complète ton Profil et ajoute une Pesée, puis demande une estimation à l'IA.
          </ThemedText>
        )}
        {etat.aReestimer && !proposition && (
          <ThemedText themeColor="textSecondary">
            Ton Profil, tes Objectifs personnels ou les Règles du médecin ont changé depuis tes Objectifs : demande une
            nouvelle estimation.
          </ThemedText>
        )}
        <LigneDeListe titre="Mon Profil et mes Pesées" onPress={() => router.push("/reglages/profil")} />
        <Bouton
          libelle={etat.sansObjectifs ? "Estimer mes Objectifs avec l'IA" : "Réestimer avec l'IA"}
          variante="secondaire"
          onPress={estimer}
          enCours={estimationEnCours}
        />
        {gardeFou && (
          <ThemedText type="small" themeColor="textSecondary">
            Repère de la formule : {formaterNombre(gardeFou.calories, 0)} kcal. Écart de la proposition :{" "}
            {formaterNombre(gardeFou.ecart_pourcentage)} %
            {gardeFou.alerte && ` — plus de ${SEUIL_ECART_GARDE_FOU} %, vérifie la justification avant d'appliquer`}.
          </ThemedText>
        )}
      </Carte>

      <Carte
        titre="Objectifs journaliers"
        detail={proposition ? "Proposition de l'IA : vérifie, modifie si besoin, puis applique." : undefined}>
        {NUTRIMENTS_AVEC_OBJECTIF.map((n) => (
          <View key={n} style={styles.objectif}>
            <View style={styles.ligne}>
              <View style={styles.libelle}>
                <ThemedText>{libelleDuNutriment(n)}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {uniteDuNutriment(n)}, {libelleDuSens(sensDuNutriment(n))}
                  {explicationDuNutriment(n) && ` (${explicationDuNutriment(n)})`}
                </ThemedText>
                {n === "sucres_libres" && reperesOms(etat.saisie.calories)}
              </View>
              <Champ
                style={styles.valeur}
                keyboardType="decimal-pad"
                placeholder="—"
                value={etat.saisie[n]}
                onChangeText={(texte) => {
                  setEtat({ ...etat, saisie: { ...etat.saisie, [n]: texte } });
                }}
              />
            </View>
            {proposition && (
              <ThemedText type="small" themeColor="textSecondary">
                Actuel : {etat.actuels[n] || "—"} · {proposition.estimation[n].justification}
              </ThemedText>
            )}
          </View>
        ))}

        <View style={styles.ligne}>
          <View style={styles.libelle}>
            <ThemedText>Eau</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              litres, {libelleDuSens("cible")}
            </ThemedText>
          </View>
          <Champ
            style={styles.valeur}
            keyboardType="decimal-pad"
            placeholder="—"
            value={etat.eauLitres}
            onChangeText={(eauLitres) => {
              setEtat({ ...etat, eauLitres });
            }}
          />
        </View>

        <Bouton libelle={proposition ? "Appliquer la proposition" : "Appliquer"} onPress={appliquer} enCours={envoi} />
        {proposition && <Bouton libelle="Écarter la proposition" variante="discret" onPress={charger} />}
      </Carte>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  objectif: { gap: Spacing.one },
  ligne: { flexDirection: "row", alignItems: "center", gap: Spacing.three },
  libelle: { flex: 1 },
  valeur: { width: 110, textAlign: "right" },
});
