-- « Vérifier sur le web » (ticket 30). Chaque vérification fait une recherche web payante (environ 1,5 centime avec
-- gpt-6.1-terra) : au plus 10 par utilisateur sur 24 heures glissantes, comptées côté serveur.

-- Schéma technique : hors de l'API et de l'Export (ce ne sont pas des données de suivi de l'utilisateur).
create table technique.verifications_web (
  id bigint generated always as identity primary key,
  utilisateur uuid not null references auth.users (id) on delete cascade,
  faite_le timestamptz not null default now()
);

create index verifications_web_par_utilisateur on technique.verifications_web (utilisateur, faite_le);

-- Réserve une vérification pour l'utilisateur connecté : vrai si elle est accordée (et alors comptée), faux si les
-- 10 des dernières 24 heures sont déjà prises. Le verrou par utilisateur évite que deux appuis simultanés passent
-- tous deux la limite. Les entrées de plus d'un jour sont effacées au passage.
create function public.reserver_verification_web()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi uuid := auth.uid();
begin
  if moi is null then
    raise exception 'Session requise' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('verifications_web:' || moi::text));
  delete from technique.verifications_web where utilisateur = moi and faite_le < now() - interval '24 hours';
  if (select count(*) from technique.verifications_web where utilisateur = moi) >= 10 then
    return false;
  end if;
  insert into technique.verifications_web (utilisateur) values (moi);
  return true;
end;
$$;

revoke all on function public.reserver_verification_web() from public, anon;
grant execute on function public.reserver_verification_web() to authenticated;
