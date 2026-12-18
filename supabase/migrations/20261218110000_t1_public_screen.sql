-- T1: tipi di profilo, categorie, temi, tipi d'icona, modelli, profili,
-- schermate, icone, storico degli slug e funzione pubblica della schermata.
-- Schema confermato in docs/PIANO-T1.md e docs/PROPOSTA-T0.md (sezione 4).
-- RLS attivo su ogni tabella. I visitatori non leggono le tabelle dei profili:
-- passano solo da public.get_public_screen().

-- ---------------------------------------------------------------------------
-- Funzioni di controllo
-- ---------------------------------------------------------------------------

-- Lingue supportate dall'interfaccia e dai contenuti.
create or replace function public.supported_languages()
returns text[]
language sql
immutable
set search_path = ''
as $$ select array['es', 'en', 'it', 'de', 'ru']::text[] $$;

-- Testo per lingua: oggetto JSON con sole chiavi di lingua supportate e valori
-- stringa non vuoti di al massimo `max_len` caratteri.
create or replace function public.is_localized_text(value jsonb, max_len integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(value) = 'object'
    and not exists (
      select 1
      from jsonb_each(value) as e(lang, txt)
      where not (e.lang = any (public.supported_languages()))
        or jsonb_typeof(e.txt) <> 'string'
        or length(e.txt #>> '{}') not between 1 and max_len
    )
$$;

-- Link ammessi (CLAUDE.md): https, tel, mailto. WhatsApp e mappe passano da
-- indirizzi https; i file interni al sito da percorsi relativi sicuri.
create or replace function public.is_allowed_https_url(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value ~ '^https://[A-Za-z0-9.-]+(:[0-9]+)?(/[^\s<>"]*)?$'
    and length(value) <= 2000
$$;

-- Configurazione di un'icona, controllata per tipo. La stessa regola vive nel
-- codice (src/lib/tiles): il database è l'ultima difesa.
create or replace function public.is_valid_tile_config(tile_type text, config jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  kind text;
  val text;
begin
  if jsonb_typeof(config) <> 'object' then
    return false;
  end if;

  case tile_type
    when 'link' then
      return public.is_allowed_https_url(config ->> 'url');

    when 'contact' then
      kind := config ->> 'kind';
      val := config ->> 'value';
      if val is null then
        return false;
      end if;
      return case kind
        when 'phone' then val ~ '^\+[1-9][0-9]{6,14}$'
        when 'whatsapp' then val ~ '^\+[1-9][0-9]{6,14}$'
        when 'email' then val ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$' and length(val) <= 254
        when 'map' then length(val) between 1 and 300
          and (config -> 'url' is null or public.is_allowed_https_url(config ->> 'url'))
        else false
      end;

    when 'panel' then
      return config ? 'body' and public.is_localized_text(config -> 'body', 5000);

    when 'file' then
      val := config ->> 'url';
      return val is not null
        and (public.is_allowed_https_url(val) or val ~ '^/[a-z0-9][a-z0-9/._-]*\.pdf$')
        and val !~ '\.\.';

    else
      -- wifi (T5) e form (Fase 2) non sono ancora attivi.
      return false;
  end case;
end;
$$;

-- Orari settimanali: {"mon": [["12:00","15:30"], ["19:00","01:00"]], ...}.
-- Un intervallo che chiude dopo mezzanotte prosegue nel giorno seguente.
create or replace function public.is_valid_opening_hours(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(value) = 'object'
    and not exists (
      select 1
      from jsonb_each(value) as d(day, ranges)
      where d.day not in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')
        or jsonb_typeof(d.ranges) <> 'array'
        or jsonb_array_length(d.ranges) > 4
        or exists (
          select 1
          from jsonb_array_elements(d.ranges) as r(range)
          where jsonb_typeof(r.range) <> 'array'
            or jsonb_array_length(r.range) <> 2
            or (r.range ->> 0) !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
            or (r.range ->> 1) !~ '^([01][0-9]|2[0-4]):[0-5][0-9]$'
            or (r.range ->> 0) = (r.range ->> 1)
        )
    )
$$;

-- ---------------------------------------------------------------------------
-- Configurazione: dati, non codice. Lettura pubblica, scrittura solo dal server
-- (admin in T6).
-- ---------------------------------------------------------------------------

create table public.profile_types (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  names jsonb not null check (public.is_localized_text(names, 60) and names ? 'es'),
  position integer not null default 0,
  active boolean not null default true
);

create table public.categories (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  profile_type text not null references public.profile_types (key),
  names jsonb not null check (public.is_localized_text(names, 60) and names ? 'es'),
  position integer not null default 0,
  active boolean not null default true
);

create index categories_profile_type_idx on public.categories (profile_type);

create table public.themes (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  names jsonb not null check (public.is_localized_text(names, 60) and names ? 'es'),
  accent text not null check (accent ~ '^#[0-9a-f]{6}$'),
  tile_shape text not null default 'rounded'
    check (tile_shape in ('rounded', 'circle', 'square')),
  position integer not null default 0,
  active boolean not null default true
);

create table public.tile_types (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  active boolean not null default true
);

create table public.templates (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  profile_type text not null references public.profile_types (key),
  names jsonb not null check (public.is_localized_text(names, 60) and names ? 'es'),
  theme text not null references public.themes (key),
  definition jsonb not null default '{}'::jsonb check (jsonb_typeof(definition) = 'object'),
  position integer not null default 0,
  active boolean not null default true
);

alter table public.profile_types enable row level security;
alter table public.categories enable row level security;
alter table public.themes enable row level security;
alter table public.tile_types enable row level security;
alter table public.templates enable row level security;

revoke all on public.profile_types, public.categories, public.themes,
  public.tile_types, public.templates from anon, authenticated;
grant select on public.profile_types, public.categories, public.themes,
  public.tile_types, public.templates to anon, authenticated;

create policy "configurazione leggibile da tutti" on public.profile_types for select using (true);
create policy "configurazione leggibile da tutti" on public.categories for select using (true);
create policy "configurazione leggibile da tutti" on public.themes for select using (true);
create policy "configurazione leggibile da tutti" on public.tile_types for select using (true);
create policy "configurazione leggibile da tutti" on public.templates for select using (true);

-- ---------------------------------------------------------------------------
-- Profili
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  profile_type text not null references public.profile_types (key),
  category text references public.categories (key),
  template text references public.templates (key),
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$'),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'suspended')),
  theme text not null default 'mare' references public.themes (key),
  accent_color text check (accent_color ~ '^#[0-9a-f]{6}$'),
  default_language text not null default 'es'
    check (default_language = any (public.supported_languages())),
  languages text[] not null default array['es']::text[]
    check (languages <@ public.supported_languages() and cardinality(languages) between 1 and 5),
  name jsonb not null check (public.is_localized_text(name, 80)),
  tagline jsonb not null default '{}'::jsonb check (public.is_localized_text(tagline, 140)),
  logo_url text check (logo_url is null or public.is_allowed_https_url(logo_url)),
  cover_url text check (cover_url is null or public.is_allowed_https_url(cover_url)),
  opening_hours jsonb check (opening_hours is null or public.is_valid_opening_hours(opening_hours)),
  verified boolean not null default false,
  founder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_default_language_active check (default_language = any (languages)),
  constraint profiles_name_in_default_language check (name ? default_language)
);

comment on column public.profiles.verified is 'Solo admin: il titolare non può modificarlo.';
comment on column public.profiles.founder is 'Solo admin: il titolare non può modificarlo.';
comment on column public.profiles.status is
  'draft e published li sceglie il titolare; suspended solo admin.';

create index profiles_organization_idx on public.profiles (organization_id);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- La categoria deve appartenere al tipo del profilo.
create or replace function public.check_profile_category()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.category is not null and not exists (
    select 1 from public.categories c
    where c.key = new.category and c.profile_type = new.profile_type
  ) then
    raise exception 'La categoria % non appartiene al tipo %', new.category, new.profile_type
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_check_category
  before insert or update of category, profile_type on public.profiles
  for each row execute function public.check_profile_category();

-- Sospensione: solo admin (o il server con la chiave segreta, dove auth.uid() è nullo).
create or replace function public.guard_profile_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_platform_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' and new.status = 'suspended' then
    raise exception 'Solo l''amministrazione può sospendere un profilo'
      using errcode = 'insufficient_privilege';
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status
     and (new.status = 'suspended' or old.status = 'suspended') then
    raise exception 'Solo l''amministrazione può sospendere o riattivare un profilo'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_status
  before insert or update of status on public.profiles
  for each row execute function public.guard_profile_status();

-- ---------------------------------------------------------------------------
-- Storico degli slug: il vecchio indirizzo porta al nuovo e non si riassegna.
-- ---------------------------------------------------------------------------

create table public.slug_history (
  old_slug text primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  changed_at timestamptz not null default now()
);

create index slug_history_profile_idx on public.slug_history (profile_id);

create or replace function public.track_slug_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.slug_history h
    where h.old_slug = new.slug and h.profile_id <> new.id
      and h.changed_at > now() - interval '12 months'
  ) then
    raise exception 'Lo slug % è stato usato da un altro profilo negli ultimi 12 mesi', new.slug
      using errcode = 'unique_violation';
  end if;

  -- Uno slug ripreso dallo stesso profilo, o scaduto, esce dallo storico.
  delete from public.slug_history where old_slug = new.slug;

  if tg_op = 'UPDATE' and new.slug <> old.slug then
    insert into public.slug_history (old_slug, profile_id) values (old.slug, new.id)
    on conflict (old_slug) do update
      set profile_id = excluded.profile_id, changed_at = now();
  end if;
  return new;
end;
$$;

create trigger profiles_track_slug
  before insert or update of slug on public.profiles
  for each row execute function public.track_slug_change();

-- ---------------------------------------------------------------------------
-- Schermate e icone
-- ---------------------------------------------------------------------------

create table public.screens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  audience text not null default 'default'
    check (audience in ('default', 'direct_guest')),
  -- Token casuale per le schermate raggiungibili solo dal proprio QR.
  access_token text unique
    check (access_token ~ '^[A-Za-z0-9_-]{22,64}$'),
  notice jsonb check (notice is null or public.is_localized_text(notice, 280)),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint screens_token_only_for_direct check ((audience = 'default') = (access_token is null))
);

create unique index screens_one_default_per_profile
  on public.screens (profile_id) where audience = 'default';

create trigger screens_updated_at
  before update on public.screens
  for each row execute function public.set_updated_at();

-- Token generato dal database: 24 byte casuali, codifica base64url.
create or replace function public.new_access_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(rtrim(encode(extensions.gen_random_bytes(24), 'base64'), '='), '+/', '-_')
$$;

create or replace function public.set_screen_token()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.audience = 'default' then
    new.access_token := null;
  elsif new.access_token is null then
    new.access_token := public.new_access_token();
  end if;
  return new;
end;
$$;

create trigger screens_set_token
  before insert or update of audience on public.screens
  for each row execute function public.set_screen_token();

insert into public.tile_types (key, active) values
  ('link', true), ('contact', true), ('panel', true), ('file', true),
  ('wifi', false), ('form', false);

create table public.tiles (
  id uuid primary key default gen_random_uuid(),
  screen_id uuid not null references public.screens (id) on delete cascade,
  type text not null references public.tile_types (key),
  label jsonb not null check (public.is_localized_text(label, 40) and label <> '{}'::jsonb),
  icon text not null check (icon ~ '^[a-z0-9-]{1,40}$'),
  color text check (color ~ '^#[0-9a-f]{6}$'),
  config jsonb not null default '{}'::jsonb,
  position integer not null default 0,
  visible boolean not null default true,
  in_action_bar boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tiles_config_valid check (public.is_valid_tile_config(type, config)),
  -- Nella barra in basso vanno solo azioni di contatto.
  constraint tiles_action_bar_contact check (not in_action_bar or type = 'contact')
);

create index tiles_screen_idx on public.tiles (screen_id, position);

create trigger tiles_updated_at
  before update on public.tiles
  for each row execute function public.set_updated_at();

-- Barra in basso: al massimo 4 azioni. "Condividi" è sempre presente, quindi
-- le icone del titolare nella barra sono al massimo 3.
create or replace function public.check_action_bar_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.in_action_bar and (
    select count(*) from public.tiles t
    where t.screen_id = new.screen_id and t.in_action_bar and t.id <> new.id
  ) >= 3 then
    raise exception 'La barra in basso ha al massimo 4 azioni (3 icone più Condividi)'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger tiles_action_bar_limit
  before insert or update of in_action_bar, screen_id on public.tiles
  for each row execute function public.check_action_bar_limit();

-- ---------------------------------------------------------------------------
-- Permessi: membri dell'organizzazione del profilo
-- ---------------------------------------------------------------------------

create or replace function public.can_edit_profile(target_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target_profile and public.is_org_member(p.organization_id)
  )
$$;

create or replace function public.can_delete_profile(target_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target_profile and public.is_org_owner(p.organization_id)
  )
$$;

create or replace function public.can_edit_screen(target_screen uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.screens s
    where s.id = target_screen and public.can_edit_profile(s.profile_id)
  )
$$;

revoke all on function public.can_edit_profile(uuid), public.can_delete_profile(uuid),
  public.can_edit_screen(uuid) from public, anon;
grant execute on function public.can_edit_profile(uuid), public.can_delete_profile(uuid),
  public.can_edit_screen(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.slug_history enable row level security;
alter table public.screens enable row level security;
alter table public.tiles enable row level security;

revoke all on public.profiles, public.slug_history, public.screens, public.tiles
  from anon, authenticated;

-- Profili: nessuna colonna riservata all'amministrazione tra quelle scrivibili.
grant select, delete on public.profiles to authenticated;
grant insert (organization_id, profile_type, category, template, slug, status, theme,
  accent_color, default_language, languages, name, tagline, logo_url, cover_url,
  opening_hours) on public.profiles to authenticated;
grant update (profile_type, category, template, slug, status, theme, accent_color,
  default_language, languages, name, tagline, logo_url, cover_url, opening_hours)
  on public.profiles to authenticated;

create policy "membri leggono i profili" on public.profiles
  for select to authenticated using (public.is_org_member(organization_id));
create policy "membri creano profili" on public.profiles
  for insert to authenticated with check (public.is_org_member(organization_id));
create policy "membri modificano i profili" on public.profiles
  for update to authenticated
  using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));
create policy "titolari cancellano i profili" on public.profiles
  for delete to authenticated using (public.is_org_owner(organization_id));

grant select on public.slug_history to authenticated;
create policy "membri leggono lo storico degli slug" on public.slug_history
  for select to authenticated using (public.can_edit_profile(profile_id));

grant select, delete on public.screens to authenticated;
grant insert (profile_id, name, audience, notice, position) on public.screens to authenticated;
grant update (name, audience, notice, position) on public.screens to authenticated;

create policy "membri leggono le schermate" on public.screens
  for select to authenticated using (public.can_edit_profile(profile_id));
create policy "membri creano schermate" on public.screens
  for insert to authenticated with check (public.can_edit_profile(profile_id));
create policy "membri modificano le schermate" on public.screens
  for update to authenticated
  using (public.can_edit_profile(profile_id))
  with check (public.can_edit_profile(profile_id));
create policy "titolari cancellano le schermate" on public.screens
  for delete to authenticated using (public.can_delete_profile(profile_id));

grant select, delete on public.tiles to authenticated;
grant insert (screen_id, type, label, icon, color, config, position, visible, in_action_bar)
  on public.tiles to authenticated;
grant update (type, label, icon, color, config, position, visible, in_action_bar)
  on public.tiles to authenticated;

create policy "membri leggono le icone" on public.tiles
  for select to authenticated using (public.can_edit_screen(screen_id));
create policy "membri creano icone" on public.tiles
  for insert to authenticated with check (public.can_edit_screen(screen_id));
create policy "membri modificano le icone" on public.tiles
  for update to authenticated
  using (public.can_edit_screen(screen_id))
  with check (public.can_edit_screen(screen_id));
create policy "membri cancellano le icone" on public.tiles
  for delete to authenticated using (public.can_edit_screen(screen_id));

-- ---------------------------------------------------------------------------
-- Schermata pubblica
-- ---------------------------------------------------------------------------
-- Restituisce solo profili pubblicati e solo campi pubblici. Esiti:
--   {"status": "ok", "profile": {...}, "screen": {...}, "tiles": [...]}
--   {"status": "moved", "slug": "nuovo-slug"}
--   {"status": "suspended"}
--   {"status": "not_found"}
-- Senza token si ottiene sempre e solo la schermata predefinita: la schermata
-- Ospiti diretti (C3) si raggiunge soltanto con il proprio token.

create or replace function public.get_public_screen(p_slug text, p_token text default null)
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
  new_slug text;
begin
  if p_slug is null or length(p_slug) > 40 then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into prof from public.profiles where slug = lower(p_slug);

  if not found then
    select p.slug into new_slug
    from public.slug_history h
    join public.profiles p on p.id = h.profile_id
    where h.old_slug = lower(p_slug) and p.status = 'published';
    if new_slug is not null then
      return jsonb_build_object('status', 'moved', 'slug', new_slug);
    end if;
    return jsonb_build_object('status', 'not_found');
  end if;

  if prof.status = 'suspended' then
    return jsonb_build_object('status', 'suspended');
  elsif prof.status <> 'published' then
    return jsonb_build_object('status', 'not_found');
  end if;

  if p_token is null then
    select * into scr from public.screens
    where profile_id = prof.id and audience = 'default';
  elsif length(p_token) <= 64 then
    select * into scr from public.screens
    where profile_id = prof.id and access_token = p_token;
  end if;

  if scr.id is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into org from public.organizations where id = prof.organization_id;
  select * into theme_row from public.themes where key = prof.theme;

  return jsonb_build_object(
    'status', 'ok',
    'profile', jsonb_build_object(
      'slug', prof.slug,
      'type', prof.profile_type,
      'category', prof.category,
      'name', prof.name,
      'tagline', prof.tagline,
      'logo_url', prof.logo_url,
      'cover_url', prof.cover_url,
      'theme', jsonb_build_object(
        'key', theme_row.key,
        'accent', coalesce(prof.accent_color, theme_row.accent),
        'tile_shape', theme_row.tile_shape
      ),
      'default_language', prof.default_language,
      'languages', to_jsonb(prof.languages),
      'opening_hours', prof.opening_hours,
      'timezone', org.timezone,
      'verified', prof.verified,
      'founder', prof.founder
    ),
    'screen', jsonb_build_object(
      'id', scr.id,
      'audience', scr.audience,
      'notice', scr.notice,
      -- Case vacanza e schermate Ospiti diretti non vanno indicizzate.
      'noindex', prof.profile_type = 'rental' or scr.audience <> 'default'
    ),
    'tiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'type', t.type,
        'label', t.label,
        'icon', t.icon,
        'color', t.color,
        'config', t.config,
        'in_action_bar', t.in_action_bar
      ) order by t.position, t.created_at)
      from public.tiles t
      join public.tile_types tt on tt.key = t.type and tt.active
      where t.screen_id = scr.id and t.visible
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_public_screen(text, text) from public;
grant execute on function public.get_public_screen(text, text) to anon, authenticated;
