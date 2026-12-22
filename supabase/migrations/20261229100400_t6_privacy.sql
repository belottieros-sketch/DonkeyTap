-- T6: privacy, conservazione e segnalazioni (docs/PIANO-T6.md, P5–P7).
--
-- - Pulizia giornaliera con pg_cron: statistiche e numeri della web app oltre
--   24 mesi, segnalazioni chiuse oltre 90 giorni, tentativi vecchi.
-- - abuse_reports: "Segnala questa pagina", senza dati di chi segnala (P6).
-- - retired_qr_codes: il QR di una pagina cancellata apre "non più
--   disponibile", non un errore, e il suo codice non si riassegna (P7).
-- - delete_my_organization, delete_my_account ed export_my_data estesi.

-- ---------------------------------------------------------------------------
-- QR di pagine cancellate
-- ---------------------------------------------------------------------------

create table public.retired_qr_codes (
  code text primary key,
  retired_at timestamptz not null default now()
);
alter table public.retired_qr_codes enable row level security;
revoke all on public.retired_qr_codes from anon, authenticated;

create or replace function public.retire_qr_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.retired_qr_codes (code) values (old.code) on conflict (code) do nothing;
  return old;
end;
$$;
create trigger qr_codes_retire after delete on public.qr_codes
  for each row execute function public.retire_qr_code();

-- security definer: chi crea un QR non legge l'elenco dei codici ritirati.
create or replace function public.new_qr_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  bytes bytea;
  result text;
begin
  loop
    bytes := extensions.gen_random_bytes(8);
    result := '';
    for i in 0..7 loop
      result := result || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.qr_codes where code = result)
      and not exists (select 1 from public.retired_qr_codes where code = result);
  end loop;
  return result;
end;
$$;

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
    if exists (select 1 from public.retired_qr_codes where code = lower(p_code)) then
      return jsonb_build_object('status', 'retired');
    end if;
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

-- ---------------------------------------------------------------------------
-- Segnalazioni
-- ---------------------------------------------------------------------------

create table public.abuse_reports (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('impersonation', 'wrong_info', 'offensive', 'scam', 'other')),
  note text check (note is null or length(note) <= 500),
  -- Codice di rete che cambia ogni giorno (come per il PIN): serve solo a
  -- limitare i tentativi, non a riconoscere chi segnala.
  client text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index abuse_reports_open_idx on public.abuse_reports (status, created_at desc);
create index abuse_reports_client_idx on public.abuse_reports (client, created_at);

alter table public.abuse_reports enable row level security;
revoke all on public.abuse_reports from anon, authenticated;

create or replace function public.report_profile(p_slug text, p_reason text, p_note text default null, p_client text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof_id uuid;
  who text;
begin
  if p_reason is null or p_reason not in ('impersonation', 'wrong_info', 'offensive', 'scam', 'other') then
    return jsonb_build_object('status', 'invalid');
  end if;
  select id into prof_id from public.profiles where slug = lower(coalesce(p_slug, '')) and status = 'published';
  if prof_id is null then
    return jsonb_build_object('status', 'not_found');
  end if;
  select encode(extensions.digest(
    convert_to('report|' || coalesce(left(p_client, 100), '') || '|' || current_date::text, 'UTF8') || salt, 'sha256'), 'hex')
  into who from public.pin_salt;
  if (select count(*) from public.abuse_reports where client = who and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.abuse_reports where profile_id = prof_id and status = 'open') >= 50 then
    return jsonb_build_object('status', 'wait');
  end if;
  insert into public.abuse_reports (profile_id, reason, note, client)
  values (prof_id, p_reason, nullif(left(btrim(coalesce(p_note, '')), 500), ''), who);
  return jsonb_build_object('status', 'ok');
end;
$$;
revoke all on function public.report_profile(text, text, text, text) from public;
grant execute on function public.report_profile(text, text, text, text) to anon, authenticated;

create or replace function public.admin_list_reports(p_status text default 'open')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'profile_id', r.profile_id, 'slug', p.slug, 'name', p.name, 'default_language', p.default_language,
      'reason', r.reason, 'note', r.note, 'status', r.status, 'created_at', r.created_at
    ) order by r.created_at desc)
    from public.abuse_reports r join public.profiles p on p.id = r.profile_id
    where r.status = coalesce(p_status, 'open')
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_reports(text) from public, anon;
grant execute on function public.admin_list_reports(text) to authenticated;

create or replace function public.admin_close_report(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.abuse_reports set status = 'closed', closed_at = now() where id = p_id and status = 'open';
  perform public.admin_log('report.close', 'abuse_report', p_id::text);
end;
$$;
revoke all on function public.admin_close_report(bigint) from public, anon;
grant execute on function public.admin_close_report(bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- Conservazione (P5)
-- ---------------------------------------------------------------------------

create or replace function public.run_retention()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  events_gone integer;
  stats_gone integer;
  reports_gone integer;
begin
  events_gone := public.purge_old_events();
  with gone as (
    delete from public.app_stats where day < (current_date - interval '24 months')::date returning 1
  ) select count(*) into stats_gone from gone;
  with gone as (
    delete from public.abuse_reports where status = 'closed' and closed_at < now() - interval '90 days' returning 1
  ) select count(*) into reports_gone from gone;
  delete from public.invite_attempts where attempted_at < now() - interval '1 day';
  delete from public.pin_attempts where window_start < now() - interval '1 hour';
  return jsonb_build_object('events', events_gone, 'app_stats', stats_gone, 'reports', reports_gone);
end;
$$;
revoke all on function public.run_retention() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.schedule('donkeytap-retention', '17 3 * * *', 'select public.run_retention()');

-- ---------------------------------------------------------------------------
-- Cancellazione ed esportazione
-- ---------------------------------------------------------------------------

-- Il titolare elimina la sua organizzazione con tutte le pagine (P7). I file
-- nello Storage li toglie prima il server; i QR aprono "non più disponibile".
create or replace function public.delete_my_organization(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_org_owner(p_org) then
    return jsonb_build_object('status', 'forbidden');
  end if;
  delete from public.organizations where id = p_org;
  return jsonb_build_object('status', 'ok');
end;
$$;
revoke all on function public.delete_my_organization(uuid) from public, anon;
grant execute on function public.delete_my_organization(uuid) to authenticated;

-- Cancellazione dell'account. Chi è l'unico titolare di un'organizzazione
-- deve prima eliminarla (P7); chi è collaboratore, o titolare insieme ad
-- altri, esce dalle organizzazioni e l'account si cancella.
create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return jsonb_build_object('status', 'unauthenticated');
  end if;
  if exists (
    select 1 from public.organization_members m
    where m.user_id = uid and m.role = 'owner'
      and not exists (
        select 1 from public.organization_members o
        where o.organization_id = m.organization_id and o.role = 'owner' and o.user_id <> uid
      )
  ) then
    return jsonb_build_object('status', 'has_organizations');
  end if;
  delete from public.organization_members where user_id = uid;
  delete from auth.users where id = uid;
  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'account', (
      select jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'providers', u.raw_app_meta_data -> 'providers')
      from auth.users u where u.id = auth.uid()
    ),
    'address_book', coalesce((
      select jsonb_agg(jsonb_build_object('page', p.slug, 'name', p.name, 'saved_at', s.created_at) order by s.created_at)
      from public.saved_profiles s join public.profiles p on p.id = s.profile_id
      where s.user_id = auth.uid()
    ), '[]'::jsonb),
    'organizations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', o.name, 'role', m.role, 'country', o.country, 'timezone', o.timezone, 'currency', o.currency,
        'pages', coalesce((
          select jsonb_agg(jsonb_build_object('slug', p.slug, 'name', p.name, 'status', p.status,
            'created_at', p.created_at) order by p.created_at)
          from public.profiles p where p.organization_id = o.id
        ), '[]'::jsonb)
      ))
      from public.organization_members m join public.organizations o on o.id = m.organization_id
      where m.user_id = auth.uid()
    ), '[]'::jsonb),
    'partner', (
      select jsonb_build_object('kind', p.kind, 'code', p.code, 'active', p.active, 'created_at', p.created_at,
        'clients', (select count(*) from public.referrals r where r.partner_id = p.id))
      from public.partners p where p.user_id = auth.uid()
    ),
    'gift_drafts', coalesce((
      select jsonb_agg(jsonb_build_object('organization', o.name, 'created_at', g.created_at,
        'redeemed_at', g.redeemed_at) order by g.created_at)
      from public.gift_drafts g join public.organizations o on o.id = g.organization_id
      where g.created_by = auth.uid()
    ), '[]'::jsonb),
    'consents', coalesce((
      select jsonb_agg(to_jsonb(c) - 'user_id') from public.consents c where c.user_id = auth.uid()
    ), '[]'::jsonb)
  );
$$;
