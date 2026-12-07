import { ChoixDuModele } from "@/components/choix-du-modele";
import { Ecran } from "@/components/ecran";

/** Réglages › Modèle d'IA : celui qui analyse les Repas, celui qui rédige (ticket 35). */
export default function ReglagesModele() {
  return (
    <Ecran>
      <ChoixDuModele />
    </Ecran>
  );
}
