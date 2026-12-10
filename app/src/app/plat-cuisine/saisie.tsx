import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { Bouton } from "@/components/bouton";
import { useBulle } from "@/components/bulle";
import { Carte } from "@/components/carte";
import { Champ } from "@/components/champ";
import { ChampDate } from "@/components/champ-date-heure";
import { Ecran } from "@/components/ecran";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { chargerPlatCuisine, enregistrerPlatCuisine, lirePlatCuisineParLIA } from "@/donnees/plats-cuisines";
import { fuseauDuTelephone } from "@/donnees/repas";
import { chargerRendezVous } from "@/donnees/samedi";
import { useEnvoi } from "@/hooks/use-envoi";
import { versTexte } from "@/lib/saisie";
import { messageDEchec } from "@/synchro/reseau";
import {
  TEXTE_DICTE_MAX,
  formulaireDejaRempli,
  ingredientsDeLaRecette,
  journeeDe,
  lirePlatCuisineSaisi,
  remplirAvecLaLecture,
  type IngredientDePlatCuisine,
} from "@noyau";

const LIGNE_VIDE: IngredientDePlatCuisine = { nom: "", quantite: "" };

/**
 * « J'ai cuisiné » : en haut, « Décris ta marmite » (texte libre, dicté au micro du clavier) et « Remplir avec l'IA »
 * (ticket 37), puis nom, date de cuisson, ingrédients mis dans la marmite, poids de la marmite cuite (facultatif).
 * L'IA remplit le formulaire sans l'enregistrer : on relit, on corrige, on enregistre (le texte dicté avec).
 * Paramètres : `id` pour modifier un Plat cuisiné ; `rendezVous` et `recette` pour partir d'une Recette du samedi
 * (« Je l'ai cuisinée »), ingrédients préremplis pour toutes ses portions.
 */
export default function SaisiePlatCuisine() {
  const { id, rendezVous, recette } = useLocalSearchParams<{ id?: string; rendezVous?: string; recette?: string }>();
  const aujourdhui = journeeDe(new Date(), fuseauDuTelephone());
  const [texteDicte, setTexteDicte] = useState("");
  const [nom, setNom] = useState("");
  const [cuisineLe, setCuisineLe] = useState(aujourdhui);
  const [poidsCuit, setPoidsCuit] = useState("");
  const [ingredients, setIngredients] = useState<IngredientDePlatCuisine[]>([LIGNE_VIDE]);
  const [pret, setPret] = useState(!id && !recette);
  const [lecture, setLecture] = useState(false);
  const { signalerErreur, signalerInfo } = useBulle();
  const enregistrement = useEnvoi("Le plat cuisiné n'a pas pu être enregistré. Vérifie ta connexion.");

  // Préremplissage : le Plat cuisiné à modifier, ou la Recette cuisinée.
  useEffect(() => {
    if (id) {
      chargerPlatCuisine(id).then(
        (plat) => {
          if (plat) {
            setNom(plat.nom);
            setCuisineLe(plat.cuisine_le);
            setPoidsCuit(versTexte(plat.poids_cuit_g));
            setIngredients(plat.ingredients.length > 0 ? plat.ingredients : [LIGNE_VIDE]);
            setTexteDicte(plat.texte_dicte ?? "");
          }
          setPret(true);
        },
        () => setPret(true),
      );
    } else if (rendezVous && recette) {
      chargerRendezVous(rendezVous).then(
        (lu) => {
          const cuisinee = lu?.recettes.find((r) => r.id === recette);
          if (cuisinee) {
            setNom(cuisinee.nom);
            setIngredients(ingredientsDeLaRecette(cuisinee));
          }
          setPret(true);
        },
        () => setPret(true),
      );
    }
  }, [id, rendezVous, recette]);

  function changerIngredient(index: number, changement: Partial<IngredientDePlatCuisine>) {
    setIngredients((actuels) => actuels.map((i, n) => (n === index ? { ...i, ...changement } : i)));
  }

  // « Remplir avec l'IA » : ce qui est déjà saisi n'est remplacé qu'après confirmation.
  function remplirAvecLIA() {
    if (lecture || !texteDicte.trim()) return;
    if (!formulaireDejaRempli({ nom, poidsCuit, ingredients })) {
      lireLeTexte();
      return;
    }
    Alert.alert(
      "Remplacer ce qui est déjà saisi ?",
      "L'IA remplace les ingrédients, ainsi que le nom et le poids de la marmite cuite s'ils sont dits dans ta description.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Remplacer", onPress: lireLeTexte },
      ],
    );
  }

  async function lireLeTexte() {
    setLecture(true);
    try {
      const lu = await lirePlatCuisineParLIA(texteDicte.trim());
      const rempli = remplirAvecLaLecture({ nom, poidsCuit, ingredients }, lu);
      setNom(rempli.nom);
      setPoidsCuit(rempli.poidsCuit);
      setIngredients(rempli.ingredients);
      signalerInfo("Formulaire rempli : relis, corrige si besoin, puis enregistre.");
    } catch (e) {
      signalerErreur(messageDEchec(e, "La lecture de ta marmite a échoué. Réessaie, ou remplis les ingrédients à la main."));
    } finally {
      setLecture(false);
    }
  }

  async function enregistrer() {
    let plat;
    try {
      plat = lirePlatCuisineSaisi({ nom, cuisineLe, poidsCuit, ingredients, texteDicte });
    } catch (e) {
      signalerErreur(e instanceof Error ? e.message : String(e));
      return;
    }
    let platId = "";
    if (await enregistrement.envoyer(async () => (platId = await enregistrerPlatCuisine(plat, id)))) {
      if (id) router.back();
      else router.replace({ pathname: "/plat-cuisine/[id]", params: { id: platId } });
    }
  }

  if (!pret) return <Ecran />;

  return (
    <Ecran>
      <Stack.Screen options={{ title: id ? "Modifier le plat cuisiné" : "J'ai cuisiné" }} />

      <Carte
        titre="Décris ta marmite"
        detail="Appuie sur le micro du clavier et raconte : ce que tu as mis, avec les quantités, et le poids de la marmite cuite si tu l'as pesée. L'IA remplit le formulaire ; tu relis avant d'enregistrer.">
        <Champ
          style={styles.texteDicte}
          placeholder="Ex. : J'ai fait un mafé avec 4 cuisses de poulet, 3 courgettes, 200 g de pâte d'arachide, 2 louches d'huile. La marmite cuite pèse 2,3 kg."
          accessibilityLabel="Décris ta marmite"
          multiline
          maxLength={TEXTE_DICTE_MAX}
          value={texteDicte}
          onChangeText={setTexteDicte}
        />
        <Bouton
          libelle={lecture ? "L'IA lit ta marmite…" : "Remplir avec l'IA"}
          variante="secondaire"
          onPress={remplirAvecLIA}
          desactive={!texteDicte.trim()}
          enCours={lecture}
        />
      </Carte>

      <Carte titre="Le plat">
        <Champ libelle="Nom" placeholder="Ex. : Mafé de poulet" value={nom} onChangeText={setNom} />
        <ChampDate libelle="Cuisiné le" placeholder="Choisir la date" valeur={cuisineLe} onChange={setCuisineLe} max={aujourdhui} />
      </Carte>

      <Carte
        titre="Dans la marmite"
        detail="Tout ce que tu as mis, avec la quantité : pèse en grammes si tu peux ; louches et cuillères, l'IA les convertit.">
        {ingredients.map((ingredient, index) => (
          <View key={index} style={styles.ligne}>
            <Champ
              style={styles.nom}
              placeholder="Ingrédient"
              accessibilityLabel={`Ingrédient ${index + 1}`}
              value={ingredient.nom}
              onChangeText={(texte) => changerIngredient(index, { nom: texte })}
            />
            <Champ
              style={styles.quantite}
              placeholder="500 g"
              accessibilityLabel={`Quantité de l'ingrédient ${index + 1}`}
              value={ingredient.quantite}
              onChangeText={(texte) => changerIngredient(index, { quantite: texte })}
            />
            {ingredients.length > 1 && (
              <Bouton
                libelle="Retirer"
                variante="discret"
                onPress={() => setIngredients((actuels) => actuels.filter((_, n) => n !== index))}
              />
            )}
          </View>
        ))}
        <Bouton
          libelle="Ajouter un ingrédient"
          variante="secondaire"
          onPress={() => setIngredients((actuels) => [...actuels, LIGNE_VIDE])}
        />
      </Carte>

      <Carte
        titre="Marmite cuite"
        detail="Pèse la marmite pleine, puis retire le poids de la marmite vide. Sans ce poids, l'IA estime l'évaporation : la confiance sera moyenne.">
        <Champ
          libelle="Poids de la marmite cuite, en g (facultatif)"
          placeholder="Ex. : 2400"
          keyboardType="numeric"
          value={poidsCuit}
          onChangeText={setPoidsCuit}
        />
        <ThemedText type="detail">Pas de nombre de parts : tu pèseras ta part au moment de la manger.</ThemedText>
      </Carte>

      <Bouton
        libelle={id ? "Enregistrer les modifications" : "Enregistrer le plat cuisiné"}
        onPress={enregistrer}
        enCours={enregistrement.envoi}
      />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  texteDicte: { minHeight: 140 },
  ligne: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: Spacing.two },
  nom: { flexGrow: 2, flexBasis: 160 },
  quantite: { flexGrow: 1, flexBasis: 100 },
});
