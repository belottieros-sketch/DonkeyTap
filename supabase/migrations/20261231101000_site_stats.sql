-- Fase 5 del sito (docs/PIANO-SITO.md, schema approvato da Eros il 2026-12-25):
-- visite e risultati del sito contati da noi, senza cookie e senza dati della
-- persona; modulo di contatto con Admin → Messaggi.
--
-- - site_visits: contatori giornalieri per pagina, lingua, provenienza, campagna
-- - site_conversions: contatori giornalieri di registrazioni, prime
--   pubblicazioni, richieste di licenza e messaggi, per provenienza e campagna
-- - organizations.came_from/campaign, license_requests.came_from/campaign,
--   profiles.first_published_at
-- - contact_messages e contact_attempts (limiti come le licenze)
-- - conservazione: statistiche 24 mesi, messaggi chiusi 90 giorni

-- ---------------------------------------------------------------------------
-- Provenienze e campagne
-- ---------------------------------------------------------------------------

create or replace function public.site_source(p_source text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_source in ('direct', 'google', 'search', 'instagram', 'facebook', 'whatsapp', 'tiktok', 'qr', 'other')
    then p_source else 'direct' end;
$$;

create or replace function public.site_campaign(p_campaign text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_campaign ~ '^[a-z0-9_-]{1,40}$' then p_campaign else '' end;
$$;

-- ---------------------------------------------------------------------------
-- Visite
-- ---------------------------------------------------------------------------

create table public.site_visits (
  day date not null default current_date,
  page text not null check (page ~ '^[a-z]{1,20}$'),
  language text not null check (language in ('es', 'en', 'it', 'de', 'ru')),
  source text not null check (source = public.site_source(source)),
  campaign text not null default '' check (campaign = public.site_campaign(campaign)),
  count integer not null default 0 check (count >= 0),
  primary key (day, page, language, source, campaign)
);
alter table public.site_visits enable row level security;
revoke all on public.site_visits from public, anon, authenticated;

-- Il server ha già scartato i robot e controllato la pagina; qui solo +1.
create or replace function public.record_site_visit(p_page text, p_language text, p_source text, p_campaign text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_page !~ '^[a-z]{1,20}$' or p_language not in ('es', 'en', 'it', 'de', 'ru') then
    return;
  end if;
  insert into public.site_visits (page, language, source, campaign, count)
  values (p_page, p_language, public.site_source(p_source), public.site_campaign(p_campaign), 1)
  on conflict (day, page, language, source, campaign) do update set count = public.site_visits.count + 1;
end;
$$;
revoke all on function public.record_site_visit(text, text, text, text) from public;
grant execute on function public.record_site_visit(text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Risultati (conversioni)
-- ---------------------------------------------------------------------------

create table public.site_conversions (
  day date not null default current_date,
  kind text not null check (kind in ('signup', 'published', 'licence', 'contact')),
  source text not null check (source = public.site_source(source)),
  campaign text not null default '' check (campaign = public.site_campaign(campaign)),
  count integer not null default 0 check (count >= 0),
  primary key (day, kind, source, campaign)
);
alter table public.site_conversions enable row level security;
revoke all on public.site_conversions from public, anon, authenticated;

-- Solo per le funzioni del database: nessun client la chiama.
create or replace function public.count_site_conversion(p_kind text, p_source text, p_campaign text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.site_conversions (kind, source, campaign, count)
  values (p_kind, public.site_source(p_source), public.site_campaign(p_campaign), 1)
  on conflict (day, kind, source, campaign) do update set count = public.site_conversions.count + 1;
$$;
revoke all on function public.count_site_conversion(text, text, text) from public, anon, authenticated;

-- Provenienza della registrazione: sull'organizzazione, per attribuire anche
-- la prima pubblicazione.
alter table public.organizations
  add column came_from text check (came_from is null or came_from = public.site_source(came_from)),
  add column campaign text check (campaign is null or campaign = public.site_campaign(campaign));

-- Chiamata dal benvenuto subito dopo start_organization, una volta sola e solo
-- dal titolare: registra la provenienza e conta la registrazione.
create or replace function public.set_organization_origin(p_org uuid, p_source text, p_campaign text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.organization_members
    where organization_id = p_org and user_id = (select auth.uid()) and role = 'owner'
  ) then
    return;
  end if;
  update public.organizations
  set came_from = public.site_source(p_source), campaign = nullif(public.site_campaign(p_campaign), '')
  where id = p_org and came_from is null;
  if found then
    perform public.count_site_conversion('signup', p_source, p_campaign);
  end if;
end;
$$;
revoke all on function public.set_organization_origin(uuid, text, text) from public, anon;
grant execute on function public.set_organization_origin(uuid, text, text) to authenticated;

-- Prima pubblicazione di una pagina: la data resta, si conta una volta sola.
alter table public.profiles add column first_published_at timestamptz;
update public.profiles set first_published_at = created_at where status = 'published';

create or replace function public.profiles_first_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  org public.organizations;
begin
  if new.status = 'published' and new.first_published_at is null then
    new.first_published_at := now();
    if tg_op = 'UPDATE' then
      select * into org from public.organizations where id = new.organization_id;
      perform public.count_site_conversion('published', coalesce(org.came_from, 'direct'), coalesce(org.campaign, ''));
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_first_published
  before insert or update of status on public.profiles
  for each row execute function public.profiles_first_published();

-- ---------------------------------------------------------------------------
-- Richieste di licenza: con provenienza
-- ---------------------------------------------------------------------------

alter table public.license_requests
  add column came_from text check (came_from is null or came_from = public.site_source(came_from)),
  add column campaign text check (campaign is null or campaign = public.site_campaign(campaign));

drop function public.submit_license_request(text, text, text, text, text, integer, text, text, text, text, text, text);
create or replace function public.submit_license_request(
  p_company text,
  p_address text,
  p_country text,
  p_vat text,
  p_business text,
  p_pages integer,
  p_contact text,
  p_email text,
  p_phone text,
  p_message text,
  p_language text,
  p_client text,
  p_source text default null,
  p_campaign text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  who text := encode(extensions.digest(
    convert_to('licence|' || coalesce(left(p_client, 100), '') || '|' || current_date::text, 'UTF8')
      || (select salt from public.pin_salt), 'sha256'), 'hex');
  new_id uuid;
begin
  if (select count(*) from public.license_attempts where client = who and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.license_attempts where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Troppe richieste: riprova domani' using errcode = 'P0429';
  end if;
  insert into public.license_attempts (client) values (who);
  insert into public.license_requests (
    company_name, address, country, vat_number, business_type, pages,
    contact_name, email, phone, message, language, came_from, campaign
  ) values (
    btrim(p_company), btrim(p_address), upper(btrim(p_country)), btrim(p_vat), p_business, p_pages,
    btrim(p_contact), lower(btrim(p_email)), nullif(btrim(coalesce(p_phone, '')), ''),
    nullif(btrim(coalesce(p_message, '')), ''), p_language,
    public.site_source(p_source), nullif(public.site_campaign(p_campaign), '')
  ) returning id into new_id;
  perform public.count_site_conversion('licence', p_source, p_campaign);
  return new_id;
end;
$$;
revoke all on function public.submit_license_request(text, text, text, text, text, integer, text, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_license_request(text, text, text, text, text, integer, text, text, text, text, text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Messaggi dal modulo di contatto
-- ---------------------------------------------------------------------------

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) between 3 and 200 and email like '%_@_%'),
  topic text not null check (topic in ('info', 'partner', 'licence', 'other')),
  message text not null check (char_length(message) between 1 and 2000),
  language text not null check (language in ('es', 'en', 'it', 'de', 'ru')),
  came_from text not null default 'direct' check (came_from = public.site_source(came_from)),
  campaign text check (campaign is null or campaign = public.site_campaign(campaign)),
  status text not null default 'new' check (status in ('new', 'read', 'closed')),
  closed_at timestamptz
);
create index contact_messages_status_idx on public.contact_messages (status, created_at desc);
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from public, anon, authenticated;

create table public.contact_attempts (
  client text not null,
  created_at timestamptz not null default now()
);
create index contact_attempts_idx on public.contact_attempts (client, created_at);
alter table public.contact_attempts enable row level security;
revoke all on public.contact_attempts from public, anon, authenticated;

-- Il server ha già controllato Turnstile; qui i limiti: 3 al giorno per rete,
-- 20 all'ora in tutto. Restituisce l'id del messaggio.
create or replace function public.submit_contact_message(
  p_name text,
  p_email text,
  p_topic text,
  p_message text,
  p_language text,
  p_client text,
  p_source text default null,
  p_campaign text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  who text := encode(extensions.digest(
    convert_to('contact|' || coalesce(left(p_client, 100), '') || '|' || current_date::text, 'UTF8')
      || (select salt from public.pin_salt), 'sha256'), 'hex');
  new_id uuid;
begin
  if (select count(*) from public.contact_attempts where client = who and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.contact_attempts where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Troppi messaggi: riprova domani' using errcode = 'P0429';
  end if;
  insert into public.contact_attempts (client) values (who);
  insert into public.contact_messages (name, email, topic, message, language, came_from, campaign)
  values (btrim(p_name), lower(btrim(p_email)), p_topic, btrim(p_message), p_language,
          public.site_source(p_source), nullif(public.site_campaign(p_campaign), ''))
  returning id into new_id;
  perform public.count_site_conversion('contact', p_source, p_campaign);
  return new_id;
end;
$$;
revoke all on function public.submit_contact_message(text, text, text, text, text, text, text, text) from public;
grant execute on function public.submit_contact_message(text, text, text, text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_list_contact_messages()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(to_jsonb(m) order by (m.status = 'new') desc, (m.status = 'read') desc, m.created_at desc)
    from public.contact_messages m
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_contact_messages() from public, anon;
grant execute on function public.admin_list_contact_messages() to authenticated;

create or replace function public.admin_set_contact_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_status not in ('new', 'read', 'closed') then
    raise exception 'Stato non valido' using errcode = 'check_violation';
  end if;
  update public.contact_messages
  set status = p_status, closed_at = case when p_status = 'closed' then now() end
  where id = p_id;
  if not found then
    raise exception 'Messaggio non trovato' using errcode = 'no_data_found';
  end if;
  perform public.admin_log('contact.' || p_status, 'contact_message', p_id::text, '{}'::jsonb);
end;
$$;
revoke all on function public.admin_set_contact_status(uuid, text) from public, anon;
grant execute on function public.admin_set_contact_status(uuid, text) to authenticated;

create or replace function public.admin_new_contact_messages()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (select count(*) from public.contact_messages where status = 'new');
end;
$$;
revoke all on function public.admin_new_contact_messages() from public, anon;
grant execute on function public.admin_new_contact_messages() to authenticated;

-- ---------------------------------------------------------------------------
-- Admin → Sito: visite e risultati del periodo
-- ---------------------------------------------------------------------------

create or replace function public.admin_site_stats(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  since date := current_date - (least(greatest(coalesce(p_days, 30), 1), 730) - 1);
begin
  perform public.require_admin();
  return jsonb_build_object(
    'days', least(greatest(coalesce(p_days, 30), 1), 730),
    'visits', (select coalesce(sum(count), 0) from public.site_visits where day >= since),
    'by_page', coalesce((
      select jsonb_agg(jsonb_build_object('page', page, 'count', n) order by n desc, page)
      from (select page, sum(count)::int n from public.site_visits where day >= since group by page) x
    ), '[]'::jsonb),
    'by_source', coalesce((
      select jsonb_agg(jsonb_build_object('source', source, 'count', n) order by n desc, source)
      from (select source, sum(count)::int n from public.site_visits where day >= since group by source) x
    ), '[]'::jsonb),
    'by_language', coalesce((
      select jsonb_agg(jsonb_build_object('language', language, 'count', n) order by n desc, language)
      from (select language, sum(count)::int n from public.site_visits where day >= since group by language) x
    ), '[]'::jsonb),
    'conversions', coalesce((
      select jsonb_agg(jsonb_build_object('kind', kind, 'source', source, 'count', n) order by kind, n desc, source)
      from (select kind, source, sum(count)::int n from public.site_conversions where day >= since group by kind, source) x
    ), '[]'::jsonb),
    'campaigns', coalesce((
      select jsonb_agg(jsonb_build_object('campaign', c.campaign, 'visits', c.visits,
        'signup', c.signup, 'published', c.published, 'licence', c.licence, 'contact', c.contact)
        order by c.visits desc, c.campaign)
      from (
        select k.campaign,
          coalesce((select sum(count) from public.site_visits v where v.day >= since and v.campaign = k.campaign), 0)::int visits,
          coalesce((select sum(count) from public.site_conversions s where s.day >= since and s.campaign = k.campaign and s.kind = 'signup'), 0)::int signup,
          coalesce((select sum(count) from public.site_conversions s where s.day >= since and s.campaign = k.campaign and s.kind = 'published'), 0)::int published,
          coalesce((select sum(count) from public.site_conversions s where s.day >= since and s.campaign = k.campaign and s.kind = 'licence'), 0)::int licence,
          coalesce((select sum(count) from public.site_conversions s where s.day >= since and s.campaign = k.campaign and s.kind = 'contact'), 0)::int contact
        from (
          select campaign from public.site_visits where day >= since and campaign <> ''
          union
          select campaign from public.site_conversions where day >= since and campaign <> ''
        ) k
      ) c
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_site_stats(integer) from public, anon;
grant execute on function public.admin_site_stats(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Conservazione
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
  delete from public.open_signups where created_at < now() - interval '2 days';
  -- Richieste di licenza chiuse (approvate o rifiutate): 90 giorni, come i moduli.
  delete from public.license_requests where status <> 'new' and reviewed_at < now() - interval '90 days';
  delete from public.license_attempts where created_at < now() - interval '2 days';
  -- Fase 5 del sito: statistiche 24 mesi, messaggi chiusi 90 giorni.
  delete from public.site_visits where day < (current_date - interval '24 months')::date;
  delete from public.site_conversions where day < (current_date - interval '24 months')::date;
  delete from public.contact_messages where status = 'closed' and closed_at < now() - interval '90 days';
  delete from public.contact_attempts where created_at < now() - interval '2 days';
  return jsonb_build_object('events', events_gone, 'app_stats', stats_gone, 'reports', reports_gone);
end;
$$;
