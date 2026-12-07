import { router } from "expo-router";
import { useState } from "react";

import { Bouton } from "@/components/bouton";
import { Carte } from "@/components/carte";
import { LigneDeListe } from "@/components/ligne-de-liste";
import type { PlatCuisineResume } from "@/donnees/plats-cuisines";
import { classerPlatsCuisines, libelleCourtDeJournee } from "@noyau";

function Ligne({ plat }: { plat: PlatCuisineResume }) {
  return (
    <LigneDeListe
      titre={plat.nom}
      detail={`Cuisiné le ${libelleCourtDeJournee(plat.cuisine_le)}`}
      onPress={() => router.push({ pathname: "/plat-cuisine/[id]", params: { id: plat.id } })}
    />
  );
}

/**
 * « Mes plats cuisinés » (ticket 36c) : le bouton « J'ai cuisiné », les plats cuisinés ces 14 derniers jours, puis
 * l'historique complet, replié derrière « Plus ancien ». Un appui ouvre le plat pour enregistrer une part.
 */
export function MesPlatsCuisines({ plats, aujourdhui }: { plats: readonly PlatCuisineResume[]; aujourdhui: string }) {
  const [historique, setHistorique] = useState(false);
  const { recents, plusAnciens } = classerPlatsCuisines(plats, aujourdhui);

  return (
    <Carte
      titre="Mes plats cuisinés"
      detail="Note ce que tu as mis dans la marmite ; touche un plat pour enregistrer ta part, calculée d'après la marmite.">
      <Bouton libelle="J'ai cuisiné" variante="secondaire" onPress={() => router.push("/plat-cuisine/saisie")} />
      {recents.map((plat) => (
        <Ligne key={plat.id} plat={plat} />
      ))}
      {plusAnciens.length > 0 && (
        <Bouton
          libelle={historique ? "Masquer les plus anciens" : `Plus ancien (${plusAnciens.length})`}
          variante="discret"
          onPress={() => setHistorique(!historique)}
        />
      )}
      {historique && plusAnciens.map((plat) => <Ligne key={plat.id} plat={plat} />)}
    </Carte>
  );
}
