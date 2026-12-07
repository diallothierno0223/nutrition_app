-- Plat cuisiné dicté (ticket 37, voir GLOSSARY.md) : l'utilisateur décrit sa marmite en une phrase (« Décris ta
-- marmite », dictée au micro du clavier), l'IA remplit le formulaire (Edge Function lire-plat-cuisine) et le texte est
-- gardé avec le Plat cuisiné : analyser-repas le transmet à l'IA avec la marmite, et il se relit dans la fiche.
-- Rejouable sans dommage (if not exists, create or replace, drop … if exists) : aucune reprise de données.

-- 1. Le texte dicté, facultatif (null : saisi ligne par ligne). Même plafond que le noyau (TEXTE_DICTE_MAX).
alter table public.plats_cuisines
  add column if not exists texte_dicte text check (char_length(texte_dicte) <= 2000);

-- 2. enregistrer_plat_cuisine reçoit p_texte_dicte (par défaut null). L'ancienne version à 5 paramètres est retirée
--    pour éviter l'ambiguïté ; une app pas encore mise à jour continue de fonctionner, et comme elle n'envoie pas le
--    texte (null), une modification depuis cette app garde le texte déjà enregistré. Un texte vide l'efface.
drop function if exists public.enregistrer_plat_cuisine(uuid, text, date, numeric, jsonb);

create or replace function public.enregistrer_plat_cuisine(
  p_id uuid,
  p_nom text,
  p_cuisine_le date,
  p_poids_cuit_g numeric,
  p_ingredients jsonb,
  p_texte_dicte text default null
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

  insert into public.plats_cuisines (id, nom, cuisine_le, poids_cuit_g, texte_dicte)
  values (p_id, btrim(p_nom), p_cuisine_le, p_poids_cuit_g, nullif(btrim(p_texte_dicte), ''))
  on conflict (id) do update
    set nom = excluded.nom, cuisine_le = excluded.cuisine_le, poids_cuit_g = excluded.poids_cuit_g,
        texte_dicte = case when p_texte_dicte is null then public.plats_cuisines.texte_dicte
                           else excluded.texte_dicte end;

  delete from public.ingredients_de_plat_cuisine where plat_cuisine_id = p_id;
  insert into public.ingredients_de_plat_cuisine (plat_cuisine_id, position, nom, quantite)
  select p_id, e.rang::integer, btrim(e.i ->> 'nom'), btrim(e.i ->> 'quantite')
  from jsonb_array_elements(p_ingredients) with ordinality as e(i, rang);

  return p_id;
end;
$$;

revoke execute on function public.enregistrer_plat_cuisine(uuid, text, date, numeric, jsonb, text) from public, anon;
grant execute on function public.enregistrer_plat_cuisine(uuid, text, date, numeric, jsonb, text) to authenticated;
