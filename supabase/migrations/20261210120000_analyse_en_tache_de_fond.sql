-- L'analyse d'un Repas tourne en tâche de fond (EdgeRuntime.waitUntil) : la fonction répond tout de suite et
-- l'app lit l'état sur le Repas. Ce moment, posé au lancement et effacé à la fin, dit qu'une analyse est en cours
-- (noyau/etat-de-l-analyse.ts). Ajout seul : les Repas existants gardent null (aucune analyse en cours).
alter table public.repas add column analyse_lancee_le timestamptz;
