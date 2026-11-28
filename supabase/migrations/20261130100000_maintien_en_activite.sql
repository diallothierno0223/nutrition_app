-- Maintien en activité (ticket 25). Un projet Supabase gratuit est mis en pause après une semaine sans activité
-- sur sa base. Une tâche planifiée hors de Supabase (GitHub Actions) appelle ping() chaque jour avec la clé publique.
-- ping() fait une vraie écriture dans la base (réputée compter plus sûrement qu'une simple lecture) et ne renvoie
-- que l'heure de l'appel : rien de personnel, rien d'autre d'accessible sans compte.

-- Schéma technique : hors de l'API (PostgREST n'expose que public) et hors de l'Export (ce ne sont pas des données
-- de l'utilisateur).
create schema technique;

-- Une seule ligne, mise à jour à chaque appel.
create table technique.maintien_en_activite (
  id boolean primary key default true check (id),
  dernier_ping timestamptz not null
);

create function public.ping()
returns timestamptz
language sql
security definer
set search_path = ''
as $$
  insert into technique.maintien_en_activite (id, dernier_ping)
  values (true, now())
  on conflict (id) do update set dernier_ping = excluded.dernier_ping
  returning dernier_ping;
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
