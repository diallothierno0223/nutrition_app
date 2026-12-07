-- Choix du Modèle d'IA (ticket 35) : un pour l'analyse des Repas, un pour la rédaction (Objectifs, Rendez-vous du
-- samedi). Null : rien de choisi, la liste par défaut de la tâche s'applique. La liste fermée des identifiants vit
-- dans le noyau métier (noyau/modeles.ts) : les Edge Functions ignorent un identifiant qui n'y est pas, la base ne
-- borne que la forme (la liste peut changer sans migration).
alter table public.reglages
  add column modele_analyse text check (modele_analyse ~ '^[a-z0-9._-]+/[a-z0-9._:-]+$' and char_length(modele_analyse) <= 100),
  add column modele_redaction text check (modele_redaction ~ '^[a-z0-9._-]+/[a-z0-9._:-]+$' and char_length(modele_redaction) <= 100);
