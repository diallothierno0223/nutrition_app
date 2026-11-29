import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Rayons, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

/**
 * Bulle : message temporaire en haut de l'écran, par-dessus tout le reste. Rouge pour une erreur (ce qui n'a pas
 * marché et pourquoi), neutre pour une confirmation. Elle disparaît seule après quelques secondes ; un toucher la
 * ferme plus tôt. Une nouvelle bulle remplace la précédente.
 */
type Genre = "erreur" | "info";
type Bulle = { id: number; genre: Genre; texte: string };
type Signaler = { signalerErreur: (texte: string) => void; signalerInfo: (texte: string) => void };

const ContexteBulle = createContext<Signaler | null>(null);

/** 3 s pour un message court, jusqu'à 6 s pour un long : le temps de le lire. */
const dureeDAffichage = (texte: string) => Math.min(6000, Math.max(3000, texte.length * 60));
const FONDU_MS = 200;

export function FournisseurDeBulle({ children }: PropsWithChildren) {
  const [bulle, setBulle] = useState<Bulle | null>(null);
  const suivant = useRef(0);

  const montrer = useCallback((genre: Genre, texte: string) => {
    suivant.current += 1;
    setBulle({ id: suivant.current, genre, texte });
  }, []);
  const signaler = useMemo<Signaler>(
    () => ({ signalerErreur: (t) => montrer("erreur", t), signalerInfo: (t) => montrer("info", t) }),
    [montrer],
  );
  // Ne retire que la bulle qui a fini : une plus récente reste affichée.
  const retirer = useCallback((id: number) => setBulle((b) => (b?.id === id ? null : b)), []);

  return (
    <ContexteBulle.Provider value={signaler}>
      <View style={styles.racine}>
        {children}
        {bulle && <AffichageDeBulle key={bulle.id} bulle={bulle} onFin={retirer} />}
      </View>
    </ContexteBulle.Provider>
  );
}

export function useBulle(): Signaler {
  const signaler = useContext(ContexteBulle);
  if (!signaler) throw new Error("useBulle doit être utilisé sous FournisseurDeBulle.");
  return signaler;
}

function AffichageDeBulle({ bulle, onFin }: { bulle: Bulle; onFin: (id: number) => void }) {
  const theme = useTheme();
  const marges = useSafeAreaInsets();
  const opacite = useRef(new Animated.Value(0)).current;

  const fermer = useCallback(() => {
    Animated.timing(opacite, { toValue: 0, duration: FONDU_MS, useNativeDriver: true }).start(() => onFin(bulle.id));
  }, [opacite, onFin, bulle.id]);

  useEffect(() => {
    Animated.timing(opacite, { toValue: 1, duration: FONDU_MS, useNativeDriver: true }).start();
    const minuteur = setTimeout(fermer, dureeDAffichage(bulle.texte));
    return () => clearTimeout(minuteur);
  }, [bulle.texte, opacite, fermer]);

  const erreur = bulle.genre === "erreur";
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.position, { top: marges.top + Spacing.two, opacity: opacite }]}>
      <Pressable
        onPress={fermer}
        // La zone « assertive » fait lire le message par TalkBack dès son apparition.
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        accessibilityHint="Touche pour fermer"
        style={[styles.bulle, { backgroundColor: erreur ? theme.erreur : theme.text }]}>
        <ThemedText style={{ color: erreur ? theme.surErreur : theme.background }}>{bulle.texte}</ThemedText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1 },
  position: { position: "absolute", left: Spacing.three, right: Spacing.three, zIndex: 1000, elevation: 1000 },
  bulle: {
    borderRadius: Rayons.moyen,
    paddingVertical: Spacing.three - 4,
    paddingHorizontal: Spacing.three,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
});
