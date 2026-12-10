import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet } from "react-native";

import { AjoutConstituant } from "@/components/ajout-constituant";
import { Bouton } from "@/components/bouton";
import { useBulle } from "@/components/bulle";
import { Carte } from "@/components/carte";
import { CarteConstituant } from "@/components/carte-constituant";
import { Champ } from "@/components/champ";
import { Ecran } from "@/components/ecran";
import { EnregistrerCommePlat } from "@/components/enregistrer-comme-plat";
import { LigneDeListe } from "@/components/ligne-de-liste";
import { MomentDuRepas } from "@/components/moment-du-repas";
import { TexteAvecLiens } from "@/components/texte-avec-liens";
import { ThemedText } from "@/components/themed-text";
import { ValeursNutritionnelles } from "@/components/valeurs-nutritionnelles";
import { Rayons } from "@/constants/theme";
import { adresseDePhoto } from "@/donnees/photos";
import {
  chargerRepas,
  corrigerConstituant,
  etatDeLAnalyseDuRepas,
  relancerAvecPrecision,
  supprimerConstituant,
  supprimerRepas,
  type RepasDetaille,
} from "@/donnees/repas";
import { rafraichirNotifications } from "@/notifications/programmation";
import { surRejeu } from "@/synchro/synchro";
import { libelleDHeure, libelleDeConfiance, libelleDuTypeDeRepas, totauxDuRepas, versHeure } from "@noyau";

/** Rechargement de la fiche tant que l'analyse est en cours sur le serveur. */
const SUIVI_DE_L_ANALYSE_MS = 3_000;

export default function DetailRepas() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [repas, setRepas] = useState<RepasDetaille | null | undefined>(undefined);
  const [precision, setPrecision] = useState("");
  const [relance, setRelance] = useState<"analyse" | "web" | null>(null);
  const { signalerErreur } = useBulle();
  const [adressePhoto, setAdressePhoto] = useState<string | null>(null);

  // Un échec de rechargement (réseau) garde le Repas affiché au lieu de le dire introuvable.
  // Chaque rechargement suit une correction (ou l'arrivée sur l'écran) : la notification du soir est remise à jour.
  const charger = useCallback(
    () =>
      chargerRepas(id).then(
        (lu) => {
          setRepas(lu);
          rafraichirNotifications();
        },
        () => {
          setRepas((actuel) => actuel ?? null);
          signalerErreur("Impossible de recharger le Repas. Vérifie ta connexion.");
        },
      ),
    [id, signalerErreur],
  );
  useEffect(() => {
    charger();
  }, [charger]);
  // Un Repas encore en file (hors ligne) devient le vrai Repas du serveur dès que la file est envoyée.
  useEffect(() => surRejeu(charger), [charger]);

  // Analyse en cours sur le serveur : la fiche se recharge seule jusqu'à son résultat (ou son échec).
  const enCours = !!repas && !repas.enFile && etatDeLAnalyseDuRepas(repas).etat === "en_cours";
  useEffect(() => {
    if (!enCours) return;
    // Sans bulle d'erreur : une lecture ratée (réseau) est simplement refaite au tour suivant.
    const suivre = () =>
      chargerRepas(id).then(
        (lu) => {
          setRepas(lu);
          rafraichirNotifications();
        },
        () => undefined,
      );
    const minuterie = setInterval(suivre, SUIVI_DE_L_ANALYSE_MS);
    return () => clearInterval(minuterie);
  }, [enCours, id]);

  // La précision déjà enregistrée sert de point de départ ; on la reprend quand le Repas change.
  const precisionEnregistree = repas?.precision ?? "";
  useEffect(() => setPrecision(precisionEnregistree), [precisionEnregistree]);

  const photoChemin = repas?.photo_chemin;
  useEffect(() => {
    setAdressePhoto(null);
    if (photoChemin) adresseDePhoto(photoChemin).then(setAdressePhoto, () => setAdressePhoto(null));
  }, [photoChemin]);

  async function relancer(verifierSurLeWeb: boolean) {
    setRelance(verifierSurLeWeb ? "web" : "analyse");
    try {
      const { reussie, enCours, horsLigne, erreur } = await relancerAvecPrecision(id, precision, { verifierSurLeWeb });
      if (horsLigne) signalerErreur("Pas de réseau : relance l'analyse une fois connecté.");
      else if (!reussie && !enCours) signalerErreur(erreur ?? "L'analyse a échoué, réessaie plus tard.");
      await charger();
    } catch {
      signalerErreur("Relance impossible. Vérifie ta connexion.");
    } finally {
      setRelance(null);
    }
  }

  function confirmerSuppression(aSupprimer: RepasDetaille) {
    Alert.alert("Supprimer ce Repas ?", "Il sera retiré de tes jauges et de ton historique.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: () =>
          supprimerRepas(aSupprimer).then(
            () => router.back(),
            () => signalerErreur("Suppression impossible. Vérifie ta connexion."),
          ),
      },
    ]);
  }

  if (repas === undefined) return <Ecran />;
  if (repas === null) {
    return (
      <Ecran>
        <ThemedText>Ce Repas est introuvable.</ThemedText>
      </Ecran>
    );
  }

  const heure = libelleDHeure(versHeure(new Date(repas.mange_le)));
  const etat = etatDeLAnalyseDuRepas(repas);

  // Encore dans la file d'envoi (hors ligne) : rien n'est modifiable avant qu'il soit parti.
  if (repas.enFile) {
    return (
      <Ecran>
        <Stack.Screen options={{ title: `${libelleDuTypeDeRepas(repas.type_repas)} · ${heure}` }} />
        {repas.photoLocale && <Image source={{ uri: repas.photoLocale }} style={styles.photo} contentFit="cover" />}
        {repas.description !== "" && <ThemedText>{repas.description}</ThemedText>}
        <ThemedText themeColor="textSecondary">
          {repas.statut === "en_attente"
            ? "Repas en attente : il sera envoyé et analysé automatiquement au retour du réseau. Il n'est pas encore compté dans les jauges."
            : "Enregistré sur le téléphone, compté dans les jauges : il sera envoyé au retour du réseau. Les corrections seront possibles ensuite."}
        </ThemedText>
        {repas.statut === "analyse" && <ValeursNutritionnelles valeurs={totauxDuRepas(repas.constituants)} />}
      </Ecran>
    );
  }

  return (
    <Ecran>
      <Stack.Screen options={{ title: `${libelleDuTypeDeRepas(repas.type_repas)} · ${heure}` }} />
      {adressePhoto && <Image source={{ uri: adressePhoto }} style={styles.photo} contentFit="cover" />}
      {repas.description !== "" && <ThemedText>{repas.description}</ThemedText>}
      {repas.plat_cuisine_id && (
        <LigneDeListe
          titre="Part d'un plat cuisiné"
          detail="Voir ce qu'il y a dans la marmite"
          onPress={() => router.push({ pathname: "/plat-cuisine/[id]", params: { id: repas.plat_cuisine_id ?? "" } })}
        />
      )}

      {enCours && (
        <Carte titre="Analyse en cours sur le serveur">
          <ThemedText themeColor="textSecondary">
            L&apos;IA analyse ce Repas, ça peut prendre une à deux minutes. Tu peux quitter cet écran : le résultat
            s&apos;enregistrera tout seul.
          </ThemedText>
        </Carte>
      )}
      {!enCours && repas.statut === "analyse" && etat.etat === "echouee" && (
        <ThemedText themeColor="textSecondary">
          La dernière analyse a échoué : {etat.raison}. Les valeurs ci-dessous sont celles d&apos;avant.
        </ThemedText>
      )}

      {repas.statut === "en_attente" ? (
        !enCours && (
          <Carte titre="Analyse en attente">
            <ThemedText themeColor="textSecondary">
              {etat.etat === "echouee" ? `L'analyse a échoué : ${etat.raison}.` : "L'analyse n'est pas encore faite."} Ce
              Repas n'est pas compté dans les jauges.
            </ThemedText>
          </Carte>
        )
      ) : (
        <>
          <Carte titre="Total">
            <ValeursNutritionnelles valeurs={totauxDuRepas(repas.constituants)} />
          </Carte>

          <Carte titre="Constituants" detail="Corrige une quantité, un nom ou une valeur ; les jauges suivent.">
            {repas.constituants.map((c) => (
              <CarteConstituant
                key={c.id}
                constituant={c}
                corriger={(corrige) => corrigerConstituant(c.id, corrige)}
                supprimer={() => supprimerConstituant(c.id)}
                onChange={charger}
              />
            ))}
            <AjoutConstituant repasId={repas.id} onChange={charger} />
            <EnregistrerCommePlat
              nomPropose={repas.description || repas.constituants.map((c) => c.nom).join(", ")}
              constituants={repas.constituants}
            />
          </Carte>

          {repas.commentaire && (
            <Carte titre="Commentaire du repas">
              <TexteAvecLiens texte={repas.commentaire} />
            </Carte>
          )}
        </>
      )}

      <Carte
        titre="Précision"
        detail="Relancer l'analyse remplace les Constituants (y compris tes corrections à la main) et le Commentaire.">
        {/* Indice de confiance (ticket 36a) : ce qu'il faut préciser, juste au-dessus du champ de précision. */}
        {repas.statut === "analyse" && repas.confiance && (
          <>
            <ThemedText type="smallBold">
              {libelleDeConfiance(repas.confiance)}
              {repas.confiance_raison ? ` : ${repas.confiance_raison}` : ""}
            </ThemedText>
            {repas.confiance_a_preciser && (
              <ThemedText themeColor="textSecondary">À préciser : {repas.confiance_a_preciser}</ThemedText>
            )}
          </>
        )}
        <Champ
          libelle="Ce qu'il faut savoir"
          multiline
          placeholder="Ex. : j'ai ajouté une cuillère d'huile, la sauce était à part"
          value={precision}
          onChangeText={setPrecision}
        />
        <Bouton
          libelle={precision.trim() ? "Relancer l'analyse avec cette précision" : "Relancer l'analyse"}
          onPress={() => relancer(false)}
          enCours={relance === "analyse"}
          desactive={relance === "web" || enCours}
        />
        {(repas.statut === "analyse" || repas.erreur_analyse) && (
          <>
            <ThemedText type="detail">
              Pour un produit de marque ou un plat peu connu : l&apos;IA s&apos;aide d&apos;une recherche web (environ
              1,5 centime, 10 par jour au plus) et cite ses sources à la fin du Commentaire.
            </ThemedText>
            <Bouton
              libelle="Vérifier sur le web"
              variante="secondaire"
              onPress={() => relancer(true)}
              enCours={relance === "web"}
              desactive={relance === "analyse" || enCours}
            />
          </>
        )}
      </Carte>

      <Carte titre="Moment du Repas">
        <MomentDuRepas key={repas.mange_le + repas.type_repas} repas={repas} onChange={charger} />
      </Carte>

      <Bouton libelle="Supprimer ce Repas" variante="discret" onPress={() => confirmerSuppression(repas)} />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: Rayons.carte },
});
