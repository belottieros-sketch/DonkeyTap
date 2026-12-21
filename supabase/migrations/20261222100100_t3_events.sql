-- T3 / R5: conteggio di scansioni e tocchi, per giorno (piano in docs/PIANO-T3.md).
--
-- Privacy (CLAUDE.md, "Sicurezza e privacy"): solo contatori aggregati, mai
-- singole visite. Nessun IP, nessun cookie, nessun dato di chi guarda. Il
-- giorno è quello del fuso orario dell'organizzazione. La dashboard arriva
-- con il T6; i conteggi più vecchi di 24 mesi si cancellano (purge_old_events).

create table public.events (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  qr_id uuid references public.qr_codes (id) on delete cascade,
  -- Senza vincolo: il conteggio resta anche se l'icona viene tolta.
  tile_id uuid,
  kind text not null check (kind in ('scan', 'panel', 'call', 'whatsapp', 'email', 'map', 'link', 'save', 'share')),
  day date not null,
  count integer not null default 0 check (count >= 0),
  constraint events_one_row_per_day unique nulls not distinct (profile_id, qr_id, tile_id, kind, day)
);

create index events_profile_day_idx on public.events (profile_id, day);

comment on table public.events is
  'Statistiche R5: contatori per giorno, senza dati identificativi. Si scrive solo con scan_qr e record_event.';

alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select on public.events to authenticated;
create policy "membri leggono le statistiche" on public.events
  for select to authenticated using (public.can_edit_profile(profile_id));

-- Aggiunge 1 al contatore del giorno (fuso dell'organizzazione).
create or replace function public.bump_event(p_profile uuid, p_kind text, p_qr uuid, p_tile uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date;
begin
  select (now() at time zone o.timezone)::date into today
  from public.profiles p join public.organizations o on o.id = p.organization_id
  where p.id = p_profile;
  if today is null then
    return;
  end if;
  insert into public.events as e (profile_id, qr_id, tile_id, kind, day, count)
  values (p_profile, p_qr, p_tile, p_kind, today, 1)
  on conflict on constraint events_one_row_per_day do update set count = e.count + 1;
end;
$$;

revoke all on function public.bump_event(uuid, text, uuid, uuid) from public, anon, authenticated;

-- Indirizzo /q/{codice}: dove porta il QR adesso e, se `p_count`, conta la
-- scansione (non per i robot, lo decide chi chiama). Il QR di campagna spento
-- apre la pagina e conta come scansione senza QR.
create or replace function public.scan_qr(p_code text, p_count boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  qr public.qr_codes;
  prof public.profiles;
begin
  if p_code is null or lower(p_code) !~ '^[a-hjkmnp-z2-9]{8}$' then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into qr from public.qr_codes where code = lower(p_code);
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into prof from public.profiles where id = qr.profile_id;

  if p_count and prof.status = 'published' then
    perform public.bump_event(prof.id, 'scan', case when qr.active then qr.id end, null);
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'slug', prof.slug,
    'tile', case when qr.active then qr.tile_id end
  );
end;
$$;

revoke all on function public.scan_qr(text, boolean) from public;
grant execute on function public.scan_qr(text, boolean) to anon, authenticated;

-- Tocchi sulla schermata pubblica (/api/e): solo pagine pubblicate e icone
-- di quella pagina. Chiunque può chiamarla, come chiunque può toccare un'icona:
-- non dà accesso a nessun dato.
create or replace function public.record_event(p_slug text, p_kind text, p_tile uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof_id uuid;
begin
  if p_kind is null or p_kind not in ('panel', 'call', 'whatsapp', 'email', 'map', 'link', 'save', 'share') then
    return;
  end if;
  select id into prof_id from public.profiles
  where slug = lower(p_slug) and status = 'published';
  if prof_id is null then
    return;
  end if;
  if p_tile is not null and not exists (
    select 1 from public.tiles t join public.screens s on s.id = t.screen_id
    where t.id = p_tile and s.profile_id = prof_id
  ) then
    return;
  end if;
  perform public.bump_event(prof_id, p_kind, null, p_tile);
end;
$$;

revoke all on function public.record_event(text, text, uuid) from public;
grant execute on function public.record_event(text, text, uuid) to anon, authenticated;

-- Conservazione: 24 mesi (CLAUDE.md). Da pianificare con il T6.
create or replace function public.purge_old_events()
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from public.events where day < (current_date - interval '24 months')::date returning 1
  )
  select count(*)::integer from gone;
$$;

revoke all on function public.purge_old_events() from public, anon, authenticated;
