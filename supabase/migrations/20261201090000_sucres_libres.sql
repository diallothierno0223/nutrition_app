-- Sucres libres (définition OMS : sucre ajouté, miel, sirops, jus de fruits), 9e nutriment suivi, en Plafond
-- (ticket 33, docs/sucres.md). Les sucres totaux (« sucres ») restent enregistrés pour information, sans Objectif.
-- Aucune reprise : les lignes existantes reçoivent 0 g (la base sera purgée avant l'usage réel).

-- 1. Une colonne sucres_libres partout où vivent des nutriments : toujours comprise dans les sucres totaux.
alter table public.constituants
  add column sucres_libres numeric not null default 0
  check (sucres_libres >= 0 and sucres_libres <= sucres);
alter table public.constituants_de_plat
  add column sucres_libres numeric not null default 0
  check (sucres_libres >= 0 and sucres_libres <= sucres);
alter table public.ingredients_de_recette
  add column sucres_libres numeric not null default 0
  check (sucres_libres >= 0 and sucres_libres <= sucres);
-- Le défaut ne sert qu'au remplissage des lignes existantes : une nouvelle ligne doit fournir ses sucres libres.
alter table public.constituants alter column sucres_libres drop default;
alter table public.constituants_de_plat alter column sucres_libres drop default;
alter table public.ingredients_de_recette alter column sucres_libres drop default;

-- 2. Objectifs : le plafond porte sur les sucres libres ; les sucres totaux n'ont plus d'Objectif.
alter table public.objectifs_journaliers add column sucres_libres numeric check (sucres_libres > 0);
alter table public.objectifs_journaliers drop column sucres;

-- 3. Totaux : nouvelle colonne en fin de vue (create or replace view n'accepte que des colonnes ajoutées à la fin).
create or replace view public.totaux_du_jour
with (security_invoker = true)
as
select r.user_id,
       r.journee,
       sum(c.calories) as calories,
       sum(c.proteines) as proteines,
       sum(c.glucides) as glucides,
       sum(c.lipides) as lipides,
       sum(c.ags) as ags,
       sum(c.fibres) as fibres,
       sum(c.sel) as sel,
       sum(c.sucres) as sucres,
       sum(c.sucres_libres) as sucres_libres
from public.repas r
join public.constituants c on c.repas_id = r.id
where r.statut = 'analyse'
group by r.user_id, r.journee;

create or replace view public.totaux_de_la_semaine
with (security_invoker = true)
as
select t.user_id,
       date_trunc('week', t.journee)::date as lundi,
       count(*) as journees_renseignees,
       sum(t.calories) as calories,
       sum(t.proteines) as proteines,
       sum(t.glucides) as glucides,
       sum(t.sucres) as sucres,
       sum(t.lipides) as lipides,
       sum(t.ags) as ags,
       sum(t.fibres) as fibres,
       sum(t.sel) as sel,
       sum(t.sucres_libres) as sucres_libres
from public.totaux_du_jour t
group by t.user_id, date_trunc('week', t.journee);

-- 4. Les fonctions qui écrivent des nutriments lisent aussi les sucres libres. Mêmes signatures : les fonctions sont
--    remplacées, leurs droits conservés.
create or replace function public.enregistrer_analyse(p_repas_id uuid, p_constituants jsonb, p_commentaire text)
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

  update public.repas
     set statut = 'analyse', commentaire = p_commentaire, erreur_analyse = null
   where id = p_repas_id;
end;
$$;

create or replace function public.creer_plat(p_nom text, p_constituants jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plat_id uuid;
begin
  if jsonb_array_length(p_constituants) = 0 then
    raise exception 'Un Plat a au moins un Constituant' using errcode = '23514';
  end if;

  insert into public.plats (nom) values (btrim(p_nom)) returning id into v_plat_id;

  insert into public.constituants_de_plat
    (plat_id, position, nom, quantite, unite, equivalent_cuisine,
     calories, proteines, glucides, sucres, sucres_libres, lipides, ags, fibres, sel)
  select v_plat_id, e.rang::integer, e.c ->> 'nom', (e.c ->> 'quantite')::numeric, e.c ->> 'unite', e.c ->> 'equivalent_cuisine',
         (e.c ->> 'calories')::numeric, (e.c ->> 'proteines')::numeric, (e.c ->> 'glucides')::numeric,
         (e.c ->> 'sucres')::numeric, (e.c ->> 'sucres_libres')::numeric, (e.c ->> 'lipides')::numeric,
         (e.c ->> 'ags')::numeric, (e.c ->> 'fibres')::numeric, (e.c ->> 'sel')::numeric
  from jsonb_array_elements(p_constituants) with ordinality as e(c, rang);

  return v_plat_id;
end;
$$;

create or replace function public.enregistrer_repas_depuis_plat(
  p_id uuid,
  p_description text,
  p_mange_le timestamptz,
  p_journee date,
  p_type_repas public.type_de_repas,
  p_constituants jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.repas where id = p_id) then
    return p_id;
  end if;

  insert into public.repas (id, description, mange_le, journee, type_repas, statut)
  values (p_id, p_description, p_mange_le, p_journee, p_type_repas, 'analyse');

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

create or replace function public.ecrire_rendez_vous(
  p_user_id uuid,
  p_samedi date,
  p_bilan text,
  p_recettes jsonb,
  p_mode text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_recette record;
  v_recette_id uuid;
  v_plat_id uuid;
  v_a_refaire text[];
begin
  if p_mode not in ('automatique', 'demande', 'force') then
    raise exception 'Mode de génération inconnu : %', p_mode using errcode = '22023';
  end if;

  select id into v_id from public.rendez_vous where user_id = p_user_id and samedi = p_samedi for update;

  if found and p_mode <> 'force' then
    return v_id;
  elsif found then
    select coalesce(array_agg(lower(btrim(nom))), '{}') into v_a_refaire
    from public.recettes where rendez_vous_id = v_id and a_refaire;
    update public.rendez_vous set bilan = p_bilan, genere_le = now(), automatique = false where id = v_id;
    delete from public.recettes where rendez_vous_id = v_id;
  else
    v_a_refaire := '{}';
    insert into public.rendez_vous (user_id, samedi, bilan, automatique)
    values (p_user_id, p_samedi, p_bilan, p_mode = 'automatique')
    returning id into v_id;
  end if;

  -- Les Plats de la semaine ne concernent que le dernier Rendez-vous.
  delete from public.plats where user_id = p_user_id and rendez_vous_id is not null;

  for v_recette in select e.r, e.rang from jsonb_array_elements(p_recettes) with ordinality as e(r, rang) loop
    insert into public.recettes
      (rendez_vous_id, position, nom, categorie, portions, etapes, conservation, ordre_conseille, a_refaire)
    values (
      v_id, v_recette.rang, v_recette.r ->> 'nom', (v_recette.r ->> 'categorie')::public.categorie_de_recette,
      (v_recette.r ->> 'portions')::integer,
      array(select jsonb_array_elements_text(v_recette.r -> 'etapes')),
      v_recette.r ->> 'conservation', v_recette.r ->> 'ordre_conseille',
      lower(btrim(v_recette.r ->> 'nom')) = any (v_a_refaire)
    )
    returning id into v_recette_id;

    insert into public.ingredients_de_recette
      (recette_id, position, nom, quantite, unite, equivalent_cuisine,
       calories, proteines, glucides, sucres, sucres_libres, lipides, ags, fibres, sel)
    select v_recette_id, i.rang::integer, i.c ->> 'nom', (i.c ->> 'quantite')::numeric, i.c ->> 'unite', i.c ->> 'equivalent_cuisine',
           (i.c ->> 'calories')::numeric, (i.c ->> 'proteines')::numeric, (i.c ->> 'glucides')::numeric,
           (i.c ->> 'sucres')::numeric, (i.c ->> 'sucres_libres')::numeric, (i.c ->> 'lipides')::numeric,
           (i.c ->> 'ags')::numeric, (i.c ->> 'fibres')::numeric, (i.c ->> 'sel')::numeric
    from jsonb_array_elements(v_recette.r -> 'ingredients') with ordinality as i(c, rang);

    if jsonb_array_length(coalesce(v_recette.r -> 'plat', '[]'::jsonb)) > 0 then
      insert into public.plats (user_id, nom, rendez_vous_id)
      values (p_user_id, v_recette.r ->> 'nom', v_id)
      returning id into v_plat_id;

      insert into public.constituants_de_plat
        (plat_id, position, nom, quantite, unite, equivalent_cuisine,
         calories, proteines, glucides, sucres, sucres_libres, lipides, ags, fibres, sel)
      select v_plat_id, c.rang::integer, c.c ->> 'nom', (c.c ->> 'quantite')::numeric, c.c ->> 'unite', c.c ->> 'equivalent_cuisine',
             (c.c ->> 'calories')::numeric, (c.c ->> 'proteines')::numeric, (c.c ->> 'glucides')::numeric,
             (c.c ->> 'sucres')::numeric, (c.c ->> 'sucres_libres')::numeric, (c.c ->> 'lipides')::numeric,
             (c.c ->> 'ags')::numeric, (c.c ->> 'fibres')::numeric, (c.c ->> 'sel')::numeric
      from jsonb_array_elements(v_recette.r -> 'plat') with ordinality as c(c, rang);
    end if;
  end loop;

  return v_id;
end;
$$;
