-- Registrazione libera dal sito (docs/PIANO-REGISTRAZIONE.md, decisioni di Eros
-- del 2026-12-23).
-- - organizations.signup_source (invite, partner, gift, open) e profile_limit
--   (null = nessun limite; le organizzazioni "open" partono da 1).
-- - platform_settings: interruttore e limiti, modificabili dall'admin.
-- - open_signups: un conteggio per rete (hash giornaliero, mai l'indirizzo).
-- - reserved_slugs: indirizzi che nessuna pagina può usare.
-- - start_organization(..., p_open, p_client): senza invito, se la
--   registrazione libera è accesa e nei limiti.
-- - guard_profile_insert: limite di pagine e indirizzi riservati.
-- - screen_payload: noindex per le pagine "open" non verificate.
-- - slug_check (anche anonimo), open_signup_status, funzioni dell'admin.

-- ---------------------------------------------------------------------------
-- Organizzazioni
-- ---------------------------------------------------------------------------

alter table public.organizations
  add column signup_source text not null default 'invite'
    check (signup_source in ('invite', 'partner', 'gift', 'open')),
  add column profile_limit integer
    check (profile_limit is null or profile_limit between 0 and 1000);

update public.organizations o set signup_source = 'gift'
where exists (select 1 from public.gift_drafts g where g.organization_id = o.id);
update public.organizations o set signup_source = 'partner'
where signup_source = 'invite'
  and exists (select 1 from public.referrals r where r.organization_id = o.id and r.source = 'code')
  and not exists (select 1 from public.invite_redemptions i where i.organization_id = o.id);

-- Le bozze regalo creano l'organizzazione prima della riga in gift_drafts.
create or replace function public.mark_gift_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.organizations set signup_source = 'gift' where id = new.organization_id;
  return new;
end;
$$;
revoke all on function public.mark_gift_organization() from public, anon, authenticated;
create trigger gift_drafts_mark_organization after insert on public.gift_drafts
  for each row execute function public.mark_gift_organization();

-- ---------------------------------------------------------------------------
-- Impostazioni della piattaforma
-- ---------------------------------------------------------------------------

create table public.platform_settings (
  key text primary key check (key in (
    'open_signup', 'open_profile_limit', 'open_signups_per_network_day', 'open_signups_per_hour'
  )),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from public, anon, authenticated;

insert into public.platform_settings (key, value) values
  ('open_signup', 'true'),
  ('open_profile_limit', '1'),
  ('open_signups_per_network_day', '5'),
  ('open_signups_per_hour', '30');

create or replace function public.platform_setting(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select value from public.platform_settings where key = p_key
$$;
revoke all on function public.platform_setting(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Conteggio delle registrazioni libere
-- ---------------------------------------------------------------------------

create table public.open_signups (
  id bigint generated always as identity primary key,
  -- sha256('signup', rete, giorno, sale): non è l'indirizzo e cambia ogni giorno.
  client text not null check (client ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
create index open_signups_client_idx on public.open_signups (client, created_at);
create index open_signups_created_idx on public.open_signups (created_at);
alter table public.open_signups enable row level security;
revoke all on public.open_signups from public, anon, authenticated;

create or replace function public.signup_client(p_client text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select encode(extensions.digest(
    convert_to('signup|' || coalesce(left(p_client, 100), '') || '|' || current_date::text, 'UTF8') || salt, 'sha256'), 'hex')
  from public.pin_salt
$$;
revoke all on function public.signup_client(text) from public, anon, authenticated;

-- 'ok', 'closed' (spenta dall'admin) o 'wait' (limite per rete o per ora).
create or replace function public.open_signup_check(p_client text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  who text := public.signup_client(p_client);
begin
  if coalesce((public.platform_setting('open_signup'))::boolean, false) is not true then
    return 'closed';
  end if;
  if (select count(*) from public.open_signups where client = who and created_at > now() - interval '1 day')
       >= coalesce((public.platform_setting('open_signups_per_network_day'))::integer, 5)
     or (select count(*) from public.open_signups where created_at > now() - interval '1 hour')
       >= coalesce((public.platform_setting('open_signups_per_hour'))::integer, 30) then
    return 'wait';
  end if;
  return 'ok';
end;
$$;
revoke all on function public.open_signup_check(text) from public, anon, authenticated;

create or replace function public.open_signup_status(p_client text default null)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.open_signup_check(p_client)
$$;
revoke all on function public.open_signup_status(text) from public;
grant execute on function public.open_signup_status(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Indirizzi riservati (valgono anche per i futuri donkeytap.com/{nome})
-- ---------------------------------------------------------------------------

create table public.reserved_slugs (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,40}$')
);
alter table public.reserved_slugs enable row level security;
revoke all on public.reserved_slugs from public, anon, authenticated;

insert into public.reserved_slugs (slug) values
  ('app'), ('admin'), ('api'), ('auth'), ('accedi'), ('entra'), ('crea'), ('rubrica'),
  ('account'), ('privacy'), ('cookie'), ('cookies'), ('contratto'), ('riscatta'), ('offline'),
  ('q'), ('p'), ('www'), ('mail'), ('email'), ('help'), ('aiuto'), ('support'), ('supporto'),
  ('login'), ('signup'), ('register'), ('registrati'), ('blog'), ('prezzi'), ('pricing'),
  ('donkeytap'), ('donkeylab'), ('donkey-lab'), ('static'), ('brand'), ('icons'), ('sfondi'),
  ('esempi'), ('modelli'), ('manifest'), ('robots'), ('sitemap'), ('favicon'), ('prova'),
  ('test'), ('staging'), ('partner'), ('partners'), ('legal'), ('terms'), ('termini'), ('null'),
  ('undefined');

create or replace function public.is_reserved_slug(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.reserved_slugs where slug = lower(btrim(coalesce(p_slug, ''))))
$$;
revoke all on function public.is_reserved_slug(text) from public, anon, authenticated;

create or replace function public.slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_slug ~ '^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$'
    and not public.is_reserved_slug(p_slug)
    and not exists (select 1 from public.profiles where slug = p_slug)
    and not exists (
      select 1 from public.slug_history
      where old_slug = p_slug and changed_at > now() - interval '12 months'
    )
$$;
revoke all on function public.slug_available(text) from public, anon;
grant execute on function public.slug_available(text) to authenticated;

-- Per il percorso "prima il nome": 'ok', 'invalid' o 'taken' (riservato compreso).
create or replace function public.slug_check(p_slug text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coalesce(p_slug, '') !~ '^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$' then 'invalid'
    when public.slug_available(p_slug) then 'ok'
    else 'taken'
  end
$$;
revoke all on function public.slug_check(text) from public;
grant execute on function public.slug_check(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Limite di pagine e indirizzi riservati alla creazione
-- ---------------------------------------------------------------------------

create or replace function public.guard_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  lim integer;
begin
  if public.is_reserved_slug(new.slug) then
    raise exception 'Indirizzo riservato' using errcode = '23505';
  end if;
  if tg_op = 'INSERT' then
    select profile_limit into lim from public.organizations where id = new.organization_id for update;
    if lim is not null
       and (select count(*) from public.profiles where organization_id = new.organization_id) >= lim then
      raise exception 'Limite di pagine raggiunto' using errcode = 'DT003';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_profile_insert() from public, anon, authenticated;
create trigger profiles_guard_insert before insert or update of slug on public.profiles
  for each row execute function public.guard_profile_insert();

-- ---------------------------------------------------------------------------
-- Creazione dell'organizzazione, anche senza invito
-- ---------------------------------------------------------------------------

drop function public.start_organization(text, text, integer, text, text, text, text);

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

-- ---------------------------------------------------------------------------
-- Schermata pubblica: noindex per le pagine "open" non verificate
-- ---------------------------------------------------------------------------

create or replace function public.screen_payload(p_profile uuid, p_reveal boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  prof public.profiles;
  scr public.screens;
  org public.organizations;
  theme_row public.themes;
  bg public.backgrounds;
  showcase jsonb;
  has_pin boolean;
  hide boolean;
begin
  select * into prof from public.profiles where id = p_profile;
  select * into scr from public.screens where profile_id = p_profile;
  if prof.id is null or scr.id is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  -- C4: con il PIN, password del Wi-Fi e codici restano fuori dalla pagina
  -- pubblica; li restituisce reveal_codes() a chi scrive il PIN giusto.
  has_pin := exists (select 1 from public.screen_pins where screen_id = scr.id);
  hide := has_pin and not p_reveal;

  select * into org from public.organizations where id = prof.organization_id;
  select * into theme_row from public.themes where key = prof.theme;
  select * into bg from public.backgrounds where key = prof.background and active;
  select jsonb_build_object('slug', v.slug, 'name', v.name) into showcase
  from public.profiles v
  where v.id = prof.showcase_profile_id and v.status = 'published';

  return jsonb_build_object(
    'status', 'ok',
    -- Marchio DonkeyTap: visibile finché il profilo non ha il modulo
    -- "Senza marchio" attivo oggi.
    'branding', not public.profile_has_module(prof.id, 'no_branding'),
    'profile', jsonb_build_object(
      'slug', prof.slug,
      'type', prof.profile_type,
      'category', prof.category,
      'name', prof.name,
      'tagline', prof.tagline,
      'logo', prof.logo_path,
      'theme', jsonb_build_object(
        'key', theme_row.key,
        'accent', coalesce(prof.accent_color, theme_row.accent),
        'tile_shape', theme_row.tile_shape
      ),
      'background', case when bg.key is null then null else jsonb_build_object(
        'key', bg.key,
        'image', bg.image,
        'tone', bg.tone
      ) end,
      'default_language', prof.default_language,
      'languages', to_jsonb(prof.languages),
      'opening_hours', prof.opening_hours,
      'timezone', org.timezone,
      'verified', prof.verified,
      'founder', prof.founder,
      'bar', jsonb_build_object('save', prof.bar_save, 'share', prof.bar_share),
      'showcase', showcase
    ),
    'screen', jsonb_build_object(
      'id', scr.id,
      'notice', scr.notice,
      'pin', has_pin,
      'locked', hide,
      -- Le case vacanza non vanno indicizzate; nemmeno le pagine di chi si è
      -- registrato da solo finché l'admin non le verifica.
      'noindex', prof.profile_type = 'rental' or (org.signup_source = 'open' and not prof.verified)
    ),
    'tiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'type', t.type,
        'label', t.label,
        'icon', t.icon,
        'color', t.color,
        'config', case when hide then public.hide_codes(t.type, t.config) else t.config end,
        'in_action_bar', t.in_action_bar,
        'service', case when ls.key is null then null else jsonb_build_object(
          'key', ls.key,
          'name', ls.name,
          'icon', ls.icon,
          'icon_dark', ls.icon_dark,
          'background', ls.background,
          'night', ls.night,
          'scale', ls.scale
        ) end
      ) order by t.position, t.created_at)
      from public.tiles t
      join public.tile_types tt on tt.key = t.type and tt.active
      left join public.link_services ls on ls.key = t.service and ls.active
      where t.screen_id = scr.id and t.visible
    ), '[]'::jsonb)
  );
end;
$$;


revoke all on function public.screen_payload(uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin
-- ---------------------------------------------------------------------------

create or replace function public.admin_get_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (select jsonb_object_agg(key, value) from public.platform_settings);
end;
$$;
revoke all on function public.admin_get_settings() from public, anon;
grant execute on function public.admin_get_settings() to authenticated;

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
  else
    raise exception 'Impostazione sconosciuta' using errcode = 'check_violation';
  end if;
  update public.platform_settings set value = p_value, updated_at = now() where key = p_key;
  perform public.admin_log('setting.update', 'setting', p_key, jsonb_build_object('value', p_value));
end;
$$;
revoke all on function public.admin_set_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;

create or replace function public.admin_set_profile_limit(p_org uuid, p_limit integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_limit is not null and p_limit not between 0 and 1000 then
    raise exception 'Valore non valido' using errcode = 'check_violation';
  end if;
  update public.organizations set profile_limit = p_limit where id = p_org;
  if not found then
    raise exception 'Organizzazione non trovata' using errcode = 'no_data_found';
  end if;
  perform public.admin_log('organization.profile_limit', 'organization', p_org::text,
    jsonb_build_object('limit', p_limit));
end;
$$;
revoke all on function public.admin_set_profile_limit(uuid, integer) from public, anon;
grant execute on function public.admin_set_profile_limit(uuid, integer) to authenticated;

-- Ricerca delle pagine: anche origine, limite e "da verificare" (registrate da sole).
create or replace function public.admin_search_profiles(
  p_query text default null,
  p_limit integer default 50,
  p_unverified_open boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := lower(btrim(coalesce(p_query, '')));
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(item order by updated_at desc)
    from (
      select
        p.updated_at,
        jsonb_build_object(
          'id', p.id,
          'slug', p.slug,
          'name', p.name,
          'type', p.profile_type,
          'status', p.status,
          'verified', p.verified,
          'founder', p.founder,
          'organization', o.name,
          'organization_id', o.id,
          'signup_source', o.signup_source,
          'profile_limit', o.profile_limit,
          'default_language', p.default_language,
          'modules', coalesce((
            select jsonb_agg(distinct e.module_key) from public.entitlements e
            where e.profile_id = p.id and e.valid_from <= now() and (e.valid_to is null or e.valid_to > now())
          ), '[]'::jsonb)
        ) as item
      from public.profiles p
      join public.organizations o on o.id = p.organization_id
      where (not coalesce(p_unverified_open, false) or (o.signup_source = 'open' and not p.verified))
        and (q = ''
         or p.slug like '%' || q || '%'
         or lower(o.name) like '%' || q || '%'
         or exists (select 1 from jsonb_each_text(p.name) n where lower(n.value) like '%' || q || '%'))
      order by p.updated_at desc
      limit least(greatest(coalesce(p_limit, 50), 1), 200)
    ) found
  ), '[]'::jsonb);
end;
$$;
drop function public.admin_search_profiles(text, integer);
revoke all on function public.admin_search_profiles(text, integer, boolean) from public, anon;
grant execute on function public.admin_search_profiles(text, integer, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Conservazione: i conteggi per rete durano due giorni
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
  return jsonb_build_object('events', events_gone, 'app_stats', stats_gone, 'reports', reports_gone);
end;
$$;
