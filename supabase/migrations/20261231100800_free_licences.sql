-- Licenze gratuite (decisioni di Eros del 2026-12-24, docs/PIANO-SITO.md):
-- finestra all'apertura del sito con il contatore vero (pagine «fondatore»
-- su un totale scelto dall'admin), modulo «Richiedi la tua licenza gratuita»,
-- approvazione dell'admin che crea un codice d'invito fondatore.

-- ---------------------------------------------------------------------------
-- Impostazione: totale delle licenze. L'email per gli avvisi sta nelle
-- variabili d'ambiente (LICENCE_NOTIFY_TO), non qui: nessun visitatore la legge.
-- ---------------------------------------------------------------------------

alter table public.platform_settings drop constraint platform_settings_key_check;
alter table public.platform_settings add constraint platform_settings_key_check check (key in (
  'open_signup', 'open_profile_limit', 'open_signups_per_network_day', 'open_signups_per_hour', 'contact_email',
  'free_licences_total'
));

insert into public.platform_settings (key, value) values ('free_licences_total', '1000')
on conflict (key) do nothing;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_key = 'open_signup' then
    if jsonb_typeof(p_value) <> 'boolean' then
      raise exception 'Valore non valido' using errcode = 'check_violation';
    end if;
  elsif p_key in ('open_profile_limit', 'open_signups_per_network_day', 'open_signups_per_hour') then
    if jsonb_typeof(p_value) <> 'number' or (p_value)::numeric <> trunc((p_value)::numeric)
       or (p_value)::integer not between 0 and 1000 then
      raise exception 'Valore non valido' using errcode = 'check_violation';
    end if;
  elsif p_key = 'free_licences_total' then
    if jsonb_typeof(p_value) <> 'number' or (p_value)::numeric <> trunc((p_value)::numeric)
       or (p_value)::integer not between 0 and 1000000 then
      raise exception 'Valore non valido' using errcode = 'check_violation';
    end if;
  elsif p_key = 'contact_email' then
    if jsonb_typeof(p_value) <> 'string'
       or not (p_value #>> '{}' = '' or (p_value #>> '{}') ~ '^[^@\s<>"]{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,24}$') then
      raise exception 'Valore non valido' using errcode = 'check_violation';
    end if;
  else
    raise exception 'Impostazione sconosciuta' using errcode = 'check_violation';
  end if;
  update public.platform_settings set value = p_value, updated_at = now() where key = p_key;
  perform public.admin_log('setting.update', 'setting', p_key, jsonb_build_object('value', p_value));
end;
$$;
revoke all on function public.admin_set_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Codici d'invito «fondatore»
-- ---------------------------------------------------------------------------

alter table public.invite_codes
  add column founder boolean not null default false,
  add column profile_limit integer check (profile_limit is null or profile_limit between 1 and 1000);

comment on column public.invite_codes.founder is 'Le pagine dell''organizzazione creata con questo codice nascono «fondatore».';
comment on column public.invite_codes.profile_limit is 'Pagine consentite all''organizzazione creata con questo codice (null = nessun limite).';

create or replace function public.start_organization(
  p_invite text,
  p_name text,
  p_contract_version integer,
  p_country text default 'ES',
  p_timezone text default 'Atlantic/Canary',
  p_currency text default 'EUR',
  p_ref text default null,
  p_open boolean default false,
  p_client text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  invite public.invite_codes;
  code_partner public.partners;
  link_partner public.partners;
  source text;
  lim integer;
  new_id uuid;
begin
  if uid is null then
    raise exception 'Accesso richiesto' using errcode = 'insufficient_privilege';
  end if;

  if (
    select count(*) from public.invite_attempts
    where user_id = uid and attempted_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'Troppi tentativi: riprova tra un''ora' using errcode = 'P0429';
  end if;

  if p_contract_version is distinct from public.current_legal_version('owner_contract') then
    raise exception 'Il contratto va accettato nella versione in vigore'
      using errcode = 'check_violation';
  end if;

  if btrim(coalesce(p_invite, '')) <> '' then
    select * into invite from public.invite_codes
    where code = upper(btrim(p_invite))
      and (expires_at is null or expires_at > now())
      and used_count < max_uses
    for update;
    if invite.code is null then
      code_partner := public.active_partner(p_invite);
    end if;
  end if;

  if invite.code is not null then
    source := 'invite';
    -- Licenza gratuita approvata: le pagine consentite le ha scelte l'admin.
    lim := invite.profile_limit;
    update public.invite_codes set used_count = used_count + 1 where code = invite.code;
  elsif code_partner.id is not null then
    source := 'partner';
  elsif p_open and btrim(coalesce(p_invite, '')) = '' then
    -- Registrazione libera: una sola organizzazione "open" per account.
    if exists (
      select 1 from public.organization_members m
      join public.organizations o on o.id = m.organization_id
      where m.user_id = uid and o.signup_source = 'open'
    ) then
      raise exception 'Hai già una pagina registrata da solo' using errcode = 'DT002';
    end if;
    case public.open_signup_check(p_client)
      when 'closed' then raise exception 'Registrazione libera chiusa' using errcode = 'DT001';
      when 'wait' then raise exception 'Troppe registrazioni: riprova domani' using errcode = 'P0429';
      else null;
    end case;
    source := 'open';
    lim := coalesce((public.platform_setting('open_profile_limit'))::integer, 1);
    insert into public.open_signups (client) values (public.signup_client(p_client));
  else
    insert into public.invite_attempts (user_id) values (uid);
    return null;
  end if;

  insert into public.organizations (name, country, timezone, currency, signup_source, profile_limit)
  values (btrim(p_name), p_country, p_timezone, p_currency, source, lim)
  returning id into new_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_id, uid, 'owner');

  if invite.code is not null then
    insert into public.invite_redemptions (code, user_id, organization_id)
    values (invite.code, uid, new_id);
  end if;

  insert into public.consents (user_id, document_key, document_version)
  values (uid, 'owner_contract', p_contract_version)
  on conflict (user_id, document_key, document_version) do nothing;

  -- Vale il primo codice valido: quello scritto come invito, poi quello del link.
  if code_partner.id is not null then
    perform public.attribute_organization(new_id, code_partner, 'code');
  else
    link_partner := public.active_partner(p_ref);
    perform public.attribute_organization(new_id, link_partner, 'link');
  end if;

  return new_id;
end;
$$;
revoke all on function public.start_organization(text, text, integer, text, text, text, text, boolean, text) from public, anon;
grant execute on function public.start_organization(text, text, integer, text, text, text, text, boolean, text) to authenticated;

-- Le pagine di un'organizzazione nata da un codice fondatore sono «fondatore».
create or replace function public.mark_founder_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.invite_redemptions r
    join public.invite_codes c on c.code = r.code
    where r.organization_id = new.organization_id and c.founder
  ) then
    new.founder := true;
  end if;
  return new;
end;
$$;
revoke all on function public.mark_founder_profile() from public, anon, authenticated;
create trigger profiles_mark_founder before insert on public.profiles
  for each row execute function public.mark_founder_profile();

-- ---------------------------------------------------------------------------
-- Contatore pubblico
-- ---------------------------------------------------------------------------

create or replace function public.get_free_licences()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'total', coalesce((public.platform_setting('free_licences_total'))::integer, 1000),
    'given', (select count(*) from public.profiles where founder)
  )
$$;
revoke all on function public.get_free_licences() from public;
grant execute on function public.get_free_licences() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Richieste di licenza
-- ---------------------------------------------------------------------------

create table public.license_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  company_name text not null check (length(btrim(company_name)) between 2 and 160),
  address text not null check (length(btrim(address)) between 5 and 300),
  country text not null check (country ~ '^[A-Z]{2}$'),
  vat_number text not null check (vat_number ~ '^[A-Za-z0-9 .\-/]{4,30}$'),
  business_type text not null check (business_type in ('restaurant', 'rental', 'town_hall', 'company', 'other')),
  pages integer not null check (pages between 1 and 1000),
  contact_name text not null check (length(btrim(contact_name)) between 2 and 120),
  email text not null check (email ~ '^[^@\s<>"]{1,64}@[A-Za-z0-9.-]{1,120}\.[A-Za-z]{2,24}$'),
  phone text check (phone is null or phone ~ '^[0-9 +().\-]{5,30}$'),
  message text check (message is null or length(message) <= 1000),
  language text not null check (language in ('es', 'en', 'it', 'de', 'ru')),
  status text not null default 'new' check (status in ('new', 'approved', 'rejected')),
  invite_code text references public.invite_codes (code) on delete set null,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null
);
create index license_requests_status_idx on public.license_requests (status, created_at desc);
alter table public.license_requests enable row level security;
revoke all on public.license_requests from public, anon, authenticated;

-- Limiti: impronta giornaliera della rete (mai l'indirizzo), 2 giorni.
create table public.license_attempts (
  id bigint generated always as identity primary key,
  client text not null check (client ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create index license_attempts_client_idx on public.license_attempts (client, created_at);
alter table public.license_attempts enable row level security;
revoke all on public.license_attempts from public, anon, authenticated;

-- Il server ha già controllato Turnstile; qui i limiti: 3 al giorno per rete,
-- 20 all'ora in tutto. Restituisce l'id della richiesta.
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
  p_client text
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
    contact_name, email, phone, message, language
  ) values (
    btrim(p_company), btrim(p_address), upper(btrim(p_country)), btrim(p_vat), p_business, p_pages,
    btrim(p_contact), lower(btrim(p_email)), nullif(btrim(coalesce(p_phone, '')), ''),
    nullif(btrim(coalesce(p_message, '')), ''), p_language
  ) returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.submit_license_request(text, text, text, text, text, integer, text, text, text, text, text, text) from public;
grant execute on function public.submit_license_request(text, text, text, text, text, integer, text, text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_list_license_requests()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(to_jsonb(r) order by (r.status = 'new') desc, r.created_at desc)
    from public.license_requests r
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_license_requests() from public, anon;
grant execute on function public.admin_list_license_requests() to authenticated;

-- Approva (crea il codice fondatore con le pagine consentite, valido 60 giorni)
-- o rifiuta. Restituisce il codice, o null se rifiutata.
create or replace function public.admin_review_license_request(p_id uuid, p_approve boolean, p_pages integer default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.license_requests;
  new_code text;
begin
  perform public.require_admin();
  select * into req from public.license_requests where id = p_id for update;
  if req.id is null then
    raise exception 'Richiesta non trovata' using errcode = 'no_data_found';
  end if;
  if req.status <> 'new' then
    raise exception 'Richiesta già esaminata' using errcode = 'check_violation';
  end if;
  if p_approve then
    if coalesce(p_pages, req.pages) not between 1 and 1000 then
      raise exception 'Numero di pagine non valido' using errcode = 'check_violation';
    end if;
    loop
      new_code := public.new_invite_code();
      exit when not exists (select 1 from public.invite_codes where code = new_code);
    end loop;
    insert into public.invite_codes (code, note, max_uses, expires_at, created_by, founder, profile_limit)
    values (new_code, left('Licenza gratuita: ' || req.company_name, 200), 1, now() + interval '60 days',
            (select auth.uid()), true, coalesce(p_pages, req.pages));
  end if;
  update public.license_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      invite_code = new_code, reviewed_at = now(), reviewed_by = (select auth.uid())
  where id = p_id;
  perform public.admin_log(case when p_approve then 'licence.approve' else 'licence.reject' end,
    'license_request', p_id::text, jsonb_build_object('pages', coalesce(p_pages, req.pages)));
  return new_code;
end;
$$;
revoke all on function public.admin_review_license_request(uuid, boolean, integer) from public, anon;
grant execute on function public.admin_review_license_request(uuid, boolean, integer) to authenticated;

-- Numero delle richieste nuove, per il menu dell'admin.
create or replace function public.admin_new_license_requests()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (select count(*) from public.license_requests where status = 'new');
end;
$$;
revoke all on function public.admin_new_license_requests() from public, anon;
grant execute on function public.admin_new_license_requests() to authenticated;

-- ---------------------------------------------------------------------------
-- Conservazione e indirizzo riservato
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
  return jsonb_build_object('events', events_gone, 'app_stats', stats_gone, 'reports', reports_gone);
end;
$$;
do $$
begin
  if exists (select 1 from public.profiles where slug = 'free-licence') then
    raise exception 'Indirizzo del sito già usato da una pagina: free-licence';
  end if;
end $$;
insert into public.reserved_slugs (slug) values ('free-licence') on conflict do nothing;
