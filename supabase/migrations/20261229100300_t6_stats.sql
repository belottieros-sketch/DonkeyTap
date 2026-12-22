-- T6: statistiche per il titolare (R5, docs/PIANO-T6.md).
--
-- Legge solo i contatori giornalieri di events (T3) e il numero di
-- salvataggi in rubrica: nessun dato di chi guarda. Il giorno è quello del
-- fuso orario dell'organizzazione.

-- Calcolo comune: totali per tipo, serie per giorno (scansioni e tocchi),
-- icone più toccate. Non controlla i permessi: la chiamano solo le funzioni sotto.
create or replace function public.stats_payload(p_profiles uuid[], p_days integer, p_timezone text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select (now() at time zone p_timezone)::date as last_day,
           (now() at time zone p_timezone)::date - (p_days - 1) as first_day
  ),
  rows as (
    select e.* from public.events e, bounds b
    where e.profile_id = any (p_profiles) and e.day between b.first_day and b.last_day
  ),
  kinds as (
    select k from unnest(array['scan', 'panel', 'call', 'whatsapp', 'email', 'map', 'link', 'save', 'share', 'save_account']) k
  )
  select jsonb_build_object(
    'days', p_days,
    'from', (select first_day from bounds),
    'to', (select last_day from bounds),
    'totals', (
      select jsonb_object_agg(k, coalesce((select sum(count) from rows where kind = k), 0)) from kinds
    ),
    'series', (
      select jsonb_agg(jsonb_build_object(
        'day', d::date,
        'scan', coalesce((select sum(count) from rows where day = d::date and kind = 'scan'), 0),
        'taps', coalesce((select sum(count) from rows where day = d::date and kind not in ('scan', 'save_account')), 0)
      ) order by d)
      from bounds b, generate_series(b.first_day, b.last_day, interval '1 day') d
    ),
    'top_tiles', coalesce((
      select jsonb_agg(jsonb_build_object('tile', t.tile_id, 'count', t.total, 'type', tl.type, 'label', tl.label,
        'profile', tl_profile.profile_id) order by t.total desc)
      from (
        select tile_id, sum(count) as total from rows
        where tile_id is not null and kind <> 'scan'
        group by tile_id order by sum(count) desc limit 10
      ) t
      left join public.tiles tl on tl.id = t.tile_id
      left join lateral (select s.profile_id from public.screens s where s.id = tl.screen_id) tl_profile on true
    ), '[]'::jsonb),
    'saved_now', (select count(*) from public.saved_profiles where profile_id = any (p_profiles))
  )
$$;
revoke all on function public.stats_payload(uuid[], integer, text) from public, anon, authenticated;

-- Statistiche di una pagina: membri dell'organizzazione o admin.
create or replace function public.get_profile_stats(p_profile uuid, p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz text;
begin
  if not (public.can_edit_profile(p_profile) or public.is_platform_admin()) then
    raise exception 'Statistiche non disponibili' using errcode = 'insufficient_privilege';
  end if;
  select o.timezone into tz from public.profiles p join public.organizations o on o.id = p.organization_id
  where p.id = p_profile;
  return public.stats_payload(array[p_profile], least(greatest(coalesce(p_days, 30), 1), 400), tz);
end;
$$;
revoke all on function public.get_profile_stats(uuid, integer) from public, anon;
grant execute on function public.get_profile_stats(uuid, integer) to authenticated;

-- Totale di tutte le sedi, più una riga per pagina.
create or replace function public.get_organization_stats(p_org uuid, p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz text;
  days integer := least(greatest(coalesce(p_days, 30), 1), 400);
  ids uuid[];
  first_day date;
begin
  if not (public.is_org_member(p_org) or public.is_platform_admin()) then
    raise exception 'Statistiche non disponibili' using errcode = 'insufficient_privilege';
  end if;
  select timezone into tz from public.organizations where id = p_org;
  select coalesce(array_agg(id), '{}') into ids from public.profiles where organization_id = p_org;
  first_day := (now() at time zone tz)::date - (days - 1);
  return public.stats_payload(ids, days, tz) || jsonb_build_object(
    'profiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'slug', p.slug, 'name', p.name, 'status', p.status, 'default_language', p.default_language,
        'scan', coalesce((select sum(e.count) from public.events e
          where e.profile_id = p.id and e.day >= first_day and e.kind = 'scan'), 0),
        'taps', coalesce((select sum(e.count) from public.events e
          where e.profile_id = p.id and e.day >= first_day and e.kind not in ('scan', 'save_account')), 0)
      ) order by p.created_at)
      from public.profiles p where p.organization_id = p_org
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_organization_stats(uuid, integer) from public, anon;
grant execute on function public.get_organization_stats(uuid, integer) to authenticated;
