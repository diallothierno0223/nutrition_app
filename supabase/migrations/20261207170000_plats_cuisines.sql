-- Plats cuisinés (ticket 36c, voir GLOSSARY.md) : ce qu'on a mis dans la marmite (ingrédients et quantités telles que
-- saisies, « 800 g », « 3 louches »), la date de cuisson et, si on a pu la peser, le poids de la marmite cuite. Pas de
-- nombre de parts.
-- Une part se décrit ensuite depuis le Plat cuisiné : le Repas porte plat_cuisine_id, et analyser-repas donne la
-- marmite à l'IA. À la première analyse réussie d'une part, le Repas devient un Plat (« Mafé du 7/12 : ma part ») qui
-- garde son Indice de confiance et le transmet aux Repas qui le réutilisent.
-- Rejouable sans dommage (if not exists, create or replace, drop … if exists) : aucune reprise de données.

-- 1. Les tables.
create table if not exists public.plats_cuisines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nom text not null check (length(btrim(nom)) > 0),
  cuisine_le date not null,
  -- Facultatif : on ne peut pas toujours peser le récipient. Sans lui, l'IA estime l'évaporation.
  poids_cuit_g numeric check (poids_cuit_g > 0),
  cree_le timestamptz not null default now()
);

create table if not exists public.ingredients_de_plat_cuisine (
  id uuid primary key default gen_random_uuid(),
  plat_cuisine_id uuid not null references public.plats_cuisines (id) on delete cascade,
  position integer not null,
  nom text not null check (length(btrim(nom)) > 0),
  -- La quantité telle que saisie : des grammes pesés surtout ; louches et cuillères, l'IA les convertit.
  quantite text not null check (length(btrim(quantite)) > 0),
  unique (plat_cuisine_id, position)
);

create index if not exists plats_cuisines_par_utilisateur on public.plats_cuisines (user_id, cuisine_le);

alter table public.plats_cuisines enable row level security;
alter table public.ingredients_de_plat_cuisine enable row level security;

drop policy if exists "Chacun gère ses propres Plats cuisinés" on public.plats_cuisines;
create policy "Chacun gère ses propres Plats cuisinés"
  on public.plats_cuisines for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Chacun gère les ingrédients de ses Plats cuisinés" on public.ingredients_de_plat_cuisine;
create policy "Chacun gère les ingrédients de ses Plats cuisinés"
  on public.ingredients_de_plat_cuisine for all
  to authenticated
  using (exists (select 1 from public.plats_cuisines p where p.id = plat_cuisine_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.plats_cuisines p where p.id = plat_cuisine_id and p.user_id = (select auth.uid())));

-- 2. Les liens. Supprimer un Plat cuisiné garde ses Repas et son Plat (ce sont des copies).
alter table public.repas
  add column if not exists plat_cuisine_id uuid references public.plats_cuisines (id) on delete set null;

-- Sur le Plat d'une part : son Plat cuisiné, le Repas dont il est issu, et l'Indice de confiance de ce Repas (null pour
-- les autres Plats).
alter table public.plats
  add column if not exists plat_cuisine_id uuid references public.plats_cuisines (id) on delete set null,
  add column if not exists repas_origine_id uuid references public.repas (id) on delete set null,
  add column if not exists confiance text check (confiance in ('haute', 'moyenne', 'basse')),
  add column if not exists confiance_raison text;

-- Seul le nom d'un Plat se saisit directement (ticket 14, rendez_vous_id reste interdit) ; enregistrer_analyse, qui
-- tourne avec la session de l'utilisateur, doit pouvoir écrire ces nouvelles colonnes.
grant insert (plat_cuisine_id, repas_origine_id, confiance, confiance_raison) on public.plats to authenticated;
grant update (confiance, confiance_raison) on public.plats to authenticated;

-- Un seul Plat par Plat cuisiné : celui de la première part.
create unique index if not exists un_plat_par_plat_cuisine on public.plats (plat_cuisine_id) where plat_cuisine_id is not null;

-- 3. « J'ai cuisiné » : crée le Plat cuisiné, ou le remplace s'il existe (modification). L'identifiant est choisi par
--    le téléphone ; un Plat cuisiné d'un autre compte est refusé par la RLS.
create or replace function public.enregistrer_plat_cuisine(
  p_id uuid,
  p_nom text,
  p_cuisine_le date,
  p_poids_cuit_g numeric,
  p_ingredients jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_array_length(coalesce(p_ingredients, '[]'::jsonb)) = 0 then
    raise exception 'Un Plat cuisiné a au moins un ingrédient' using errcode = '23514';
  end if;

  insert into public.plats_cuisines (id, nom, cuisine_le, poids_cuit_g)
  values (p_id, btrim(p_nom), p_cuisine_le, p_poids_cuit_g)
  on conflict (id) do update
    set nom = excluded.nom, cuisine_le = excluded.cuisine_le, poids_cuit_g = excluded.poids_cuit_g;

  delete from public.ingredients_de_plat_cuisine where plat_cuisine_id = p_id;
  insert into public.ingredients_de_plat_cuisine (plat_cuisine_id, position, nom, quantite)
  select p_id, e.rang::integer, btrim(e.i ->> 'nom'), btrim(e.i ->> 'quantite')
  from jsonb_array_elements(p_ingredients) with ordinality as e(i, rang);

  return p_id;
end;
$$;

revoke execute on function public.enregistrer_plat_cuisine(uuid, text, date, numeric, jsonb) from public, anon;
grant execute on function public.enregistrer_plat_cuisine(uuid, text, date, numeric, jsonb) to authenticated;

-- 4. enregistrer_analyse (même signature que le ticket 36a) : pour une part de Plat cuisiné, la première analyse
--    réussie crée aussi le Plat « <nom> du <j/m> : ma part », une seule fois par Plat cuisiné ; chaque relance de
--    l'analyse de ce Repas met ensuite le Plat à jour (Constituants et Indice de confiance). Un Plat supprimé n'est
--    jamais recréé.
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
declare
  v_statut_avant public.statut_repas;
  v_plat_cuisine_id uuid;
  v_plat_id uuid;
begin
  select statut, plat_cuisine_id into v_statut_avant, v_plat_cuisine_id
    from public.repas where id = p_repas_id for update;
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

  if v_plat_cuisine_id is null then
    return;
  end if;

  select id into v_plat_id from public.plats where repas_origine_id = p_repas_id;
  if v_plat_id is null and v_statut_avant = 'en_attente' then
    insert into public.plats (nom, plat_cuisine_id, repas_origine_id)
    select btrim(pc.nom) || ' du ' || to_char(pc.cuisine_le, 'FMDD/FMMM') || ' : ma part', pc.id, p_repas_id
      from public.plats_cuisines pc
     where pc.id = v_plat_cuisine_id
    on conflict (plat_cuisine_id) where plat_cuisine_id is not null do nothing
    returning id into v_plat_id;
  end if;
  if v_plat_id is null then
    return;
  end if;

  update public.plats p
     set confiance = r.confiance, confiance_raison = r.confiance_raison
    from public.repas r
   where r.id = p_repas_id and p.id = v_plat_id;

  delete from public.constituants_de_plat where plat_id = v_plat_id;
  insert into public.constituants_de_plat
    (plat_id, position, nom, quantite, unite, equivalent_cuisine,
     calories, proteines, glucides, sucres, sucres_libres, lipides, ags, fibres, sel)
  select v_plat_id, position, nom, quantite, unite, equivalent_cuisine,
         calories, proteines, glucides, sucres, sucres_libres, lipides, ags, fibres, sel
    from public.constituants
   where repas_id = p_repas_id;
end;
$$;

revoke execute on function public.enregistrer_analyse(uuid, jsonb, text, jsonb) from public, anon;
grant execute on function public.enregistrer_analyse(uuid, jsonb, text, jsonb) to authenticated;

-- 5. Un Repas tiré d'un Plat reçoit l'Indice de confiance du Plat ({ niveau, raison }, envoyé par l'app avec les
--    Constituants copiés ; null pour un Plat sans Indice). Nouveau paramètre avec valeur par défaut : l'ancienne version
--    est retirée pour éviter l'ambiguïté ; une app pas encore mise à jour continue de fonctionner (sans Indice).
drop function if exists public.enregistrer_repas_depuis_plat(uuid, text, timestamptz, date, public.type_de_repas, jsonb);

create or replace function public.enregistrer_repas_depuis_plat(
  p_id uuid,
  p_description text,
  p_mange_le timestamptz,
  p_journee date,
  p_type_repas public.type_de_repas,
  p_constituants jsonb,
  p_confiance jsonb default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_niveau text := p_confiance ->> 'niveau';
begin
  if exists (select 1 from public.repas where id = p_id) then
    return p_id;
  end if;

  insert into public.repas (id, description, mange_le, journee, type_repas, statut, confiance, confiance_raison)
  values (p_id, p_description, p_mange_le, p_journee, p_type_repas, 'analyse',
          v_niveau, case when v_niveau is null then null else nullif(btrim(p_confiance ->> 'raison'), '') end);

  insert into public.constituants
    (repas_id, position, nom, quantite, unite, equivalent_cuisine,
     calories, proteines, glucides, sucres, sucres_libres, lipides, ags, fibres, sel)
  select p_id, e.rang::integer, e.c ->> 'nom', (e.c ->> 'quantite')::numeric, e.c ->> 'unite', e.c ->> 'equivalent_cuisine',
         (e.c ->> 'calories')::numeric, (e.c ->> 'proteines')::numeric, (e.c ->> 'glucides')::numeric,
         (e.c ->> 'sucres')::numeric, (e.c ->> 'sucres_libres')::numeric, (e.c ->> 'lipides')::numeric,
         (e.c ->> 'ags')::numeric, (e.c ->> 'fibres')::numeric, (e.c ->> 'sel')::numeric
  from jsonb_array_elements(p_constituants) with ordinality as e(c, rang);

  return p_id;
end;
$$;

revoke execute on function public.enregistrer_repas_depuis_plat(uuid, text, timestamptz, date, public.type_de_repas, jsonb, jsonb)
  from public, anon;
grant execute on function public.enregistrer_repas_depuis_plat(uuid, text, timestamptz, date, public.type_de_repas, jsonb, jsonb)
  to authenticated;
