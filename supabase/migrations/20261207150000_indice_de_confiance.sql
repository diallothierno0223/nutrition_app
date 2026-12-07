-- Indice de confiance d'un Repas analysé (ticket 36a) : niveau (haute, moyenne, basse), raison courte et ce qu'il faut
-- préciser pour l'améliorer (null sous haute). Écrit par enregistrer_analyse, réécrit à chaque relance.
-- Null pour un Repas en attente (jamais analysé) et pour un Repas tiré d'un Plat (pas d'analyse ; à reprendre au
-- ticket 36c, où un Plat cuisiné donnera une confiance haute).
-- Rejouable sans dommage (if not exists, drop if exists) : aucune reprise, la base sera purgée avant l'usage réel.

-- 1. Les colonnes, sur le Repas.
alter table public.repas
  add column if not exists confiance text check (confiance in ('haute', 'moyenne', 'basse')),
  add column if not exists confiance_raison text,
  add column if not exists confiance_a_preciser text;

-- Une raison ou une chose à préciser n'existe pas sans niveau ; rien à préciser sous haute.
alter table public.repas drop constraint if exists repas_confiance_coherente;
alter table public.repas add constraint repas_confiance_coherente check (
  (confiance is not null or (confiance_raison is null and confiance_a_preciser is null))
  and (confiance is distinct from 'haute' or confiance_a_preciser is null)
);

-- 2. enregistrer_analyse reçoit l'Indice de confiance ({ niveau, raison, a_preciser }). Le nouveau paramètre a une
--    valeur par défaut (null) : l'ancienne version (trois paramètres) est retirée, sinon un appel à trois paramètres
--    serait ambigu ; une Edge Function pas encore redéployée continue de fonctionner, sans Indice de confiance.
drop function if exists public.enregistrer_analyse(uuid, jsonb, text);

create or replace function public.enregistrer_analyse(
  p_repas_id uuid,
  p_constituants jsonb,
  p_commentaire text,
  p_confiance jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.repas where id = p_repas_id for update;
  if not found then
    raise exception 'Repas introuvable' using errcode = 'P0002';
  end if;

  delete from public.constituants where repas_id = p_repas_id;

  insert into public.constituants
    (repas_id, position, nom, quantite, unite, equivalent_cuisine,
     calories, proteines, glucides, sucres, sucres_libres, lipides, ags, fibres, sel)
  select p_repas_id, e.rang::integer, e.c ->> 'nom', (e.c ->> 'quantite')::numeric, e.c ->> 'unite', e.c ->> 'equivalent_cuisine',
         (e.c ->> 'calories')::numeric, (e.c ->> 'proteines')::numeric, (e.c ->> 'glucides')::numeric,
         (e.c ->> 'sucres')::numeric, (e.c ->> 'sucres_libres')::numeric, (e.c ->> 'lipides')::numeric,
         (e.c ->> 'ags')::numeric, (e.c ->> 'fibres')::numeric, (e.c ->> 'sel')::numeric
  from jsonb_array_elements(p_constituants) with ordinality as e(c, rang);

  -- Le noyau métier a déjà validé le niveau et vidé « à préciser » sous haute ; nullif garde la base cohérente.
  update public.repas
     set statut = 'analyse', commentaire = p_commentaire, erreur_analyse = null,
         confiance = p_confiance ->> 'niveau',
         confiance_raison = case when p_confiance ->> 'niveau' is null then null else nullif(btrim(p_confiance ->> 'raison'), '') end,
         confiance_a_preciser = case when p_confiance ->> 'niveau' in ('moyenne', 'basse')
                                     then nullif(btrim(p_confiance ->> 'a_preciser'), '') end
   where id = p_repas_id;
end;
$$;

revoke execute on function public.enregistrer_analyse(uuid, jsonb, text, jsonb) from public, anon;
grant execute on function public.enregistrer_analyse(uuid, jsonb, text, jsonb) to authenticated;
