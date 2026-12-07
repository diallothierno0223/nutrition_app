// Réglages des notifications (heure et activation de chacune) et Modèles d'IA choisis, dans la ligne Réglages du compte.
import {
  lireChoixDesModeles,
  lireReglagesDesNotifications,
  type ChoixDesModeles,
  type ReglagesDesNotifications,
} from "@noyau";

import { supabase } from "@/lib/supabase";
import { lectureEnCache } from "@/synchro/synchro";

export async function chargerReglagesDesNotifications(): Promise<ReglagesDesNotifications> {
  return lectureEnCache("reglages-notifications", async () => {
    const { data, error } = await supabase.from("reglages").select("notifications").single();
    if (error) throw error;
    return lireReglagesDesNotifications(data.notifications);
  });
}

export async function enregistrerReglagesDesNotifications(reglages: ReglagesDesNotifications): Promise<void> {
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) throw new Error("Session requise");
  const { error } = await supabase.from("reglages").update({ notifications: reglages }).eq("user_id", userId);
  if (error) throw error;
}

/** Les Modèles d'IA choisis (ticket 35) ; rien de choisi ou hors de la liste : le modèle par défaut. */
export async function chargerChoixDesModeles(): Promise<ChoixDesModeles> {
  return lectureEnCache("reglages-modeles", async () => {
    const { data, error } = await supabase.from("reglages").select("modele_analyse, modele_redaction").single();
    if (error) throw error;
    return lireChoixDesModeles(data);
  });
}

export async function enregistrerChoixDesModeles(choix: ChoixDesModeles): Promise<void> {
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) throw new Error("Session requise");
  const { error } = await supabase
    .from("reglages")
    .update({ modele_analyse: choix.analyse, modele_redaction: choix.redaction })
    .eq("user_id", userId);
  if (error) throw error;
}
