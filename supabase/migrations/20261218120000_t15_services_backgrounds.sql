-- T1.5: schermata Vetro (docs/PIANO-GRAFICA.md, tabelle confermate da Eros il
-- 2026-12-18). Due cataloghi di configurazione, come temi e modelli: dati, non
-- codice. Lettura pubblica, scrittura solo dal server (admin in T6).
--
--   link_services  servizi esterni con il loro logo (Instagram, Google Maps…)
--   backgrounds    raccolta di sfondi DonkeyTap; quelli "premium" sono un modulo
--                  a pagamento (entitlements, Fase 2)

-- ---------------------------------------------------------------------------
-- Valori ammessi
-- ---------------------------------------------------------------------------

-- Colore di fondo di un'icona: esadecimale oppure un gradiente CSS semplice.
-- Niente url(), virgolette o punti e virgola: il valore finisce in uno stile.
create or replace function public.is_tile_background(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value ~ '^(#[0-9a-f]{6}|(linear|radial)-gradient\([a-z0-9#%., ()-]{1,250}\))$'
    and value !~* 'url|expression|var\(';
$$;

-- Percorso di un file pubblicato dall'app (cartella public/), mai esterno.
create or replace function public.is_public_asset_path(value text, folder text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value ~ ('^/' || folder || '/[a-z0-9-]{1,60}\.(svg|png|webp)$');
$$;

-- ---------------------------------------------------------------------------
-- Servizi esterni
-- ---------------------------------------------------------------------------

create table public.link_services (
  key text primary key check (key ~ '^[a-z0-9_]{1,30}$'),
  -- Gruppo per l'elenco dell'editor (T2).
  service_group text not null
    check (service_group in ('social', 'messaging', 'maps', 'reviews', 'booking', 'delivery',
                             'media', 'payments', 'work', 'events')),
  -- Nome del marchio, uguale in tutte le lingue.
  name text not null check (length(name) between 1 and 40),
  -- Indirizzo da comporre con il nome utente o il numero, per esempio
  -- https://www.instagram.com/{value}. Null: il titolare incolla l'indirizzo intero.
  url_template text check (
    url_template is null
    or (url_template ~ '^https://[a-z0-9.-]+/' and position('{value}' in url_template) > 0)
  ),
  -- Logo come l'icona ufficiale dell'app: file, fondo, dimensione del simbolo.
  icon text not null check (public.is_public_asset_path(icon, 'brand')),
  icon_dark text check (icon_dark is null or public.is_public_asset_path(icon_dark, 'brand')),
  background text not null check (public.is_tile_background(background)),
  -- Di notte: 'keep' tiene il fondo del marchio, 'glass' passa al vetro scuro
  -- (per i marchi su fondo bianco).
  night text not null default 'keep' check (night in ('keep', 'glass')),
  scale numeric(3, 2) not null default 0.60 check (scale between 0.30 and 1.00),
  position integer not null default 0,
  active boolean not null default true
);

comment on table public.link_services is
  'Servizi con logo ufficiale (docs/PIANO-GRAFICA.md). Solo marchi con un file ufficiale e uso consentito.';

-- ---------------------------------------------------------------------------
-- Sfondi
-- ---------------------------------------------------------------------------

create table public.backgrounds (
  key text primary key check (key ~ '^[a-z0-9-]{2,40}$'),
  background_group text not null
    check (background_group in ('restaurants', 'sea', 'city', 'landscapes')),
  names jsonb not null check (public.is_localized_text(names, 60) and names ? 'es'),
  image text not null check (public.is_public_asset_path(image, 'sfondi')),
  -- Luminosità della foto: su 'light' i testi diventano scuri.
  tone text not null check (tone in ('light', 'dark')),
  -- Sfondo a pagamento: si sblocca con un modulo (entitlements, Fase 2).
  premium boolean not null default false,
  position integer not null default 0,
  active boolean not null default true
);

-- ---------------------------------------------------------------------------
-- Lettura pubblica, nessuna scrittura dai client
-- ---------------------------------------------------------------------------

alter table public.link_services enable row level security;
alter table public.backgrounds enable row level security;

revoke all on public.link_services, public.backgrounds from anon, authenticated;
grant select on public.link_services, public.backgrounds to anon, authenticated;

create policy "configurazione leggibile da tutti" on public.link_services for select using (true);
create policy "configurazione leggibile da tutti" on public.backgrounds for select using (true);

-- ---------------------------------------------------------------------------
-- Collegamenti da profili e icone
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column background text references public.backgrounds (key);

alter table public.tiles
  add column service text references public.link_services (key);

create index tiles_service_idx on public.tiles (service);

grant insert (background), update (background) on public.profiles to authenticated;
grant insert (service), update (service) on public.tiles to authenticated;

-- Sfondi premium: finché non esistono i moduli a pagamento (entitlements) li
-- può assegnare solo l'admin o il server. Anche gli sfondi disattivati non si
-- possono scegliere.
create or replace function public.guard_profile_background()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  bg public.backgrounds;
begin
  if new.background is null
     or (tg_op = 'UPDATE' and new.background is not distinct from old.background) then
    return new;
  end if;
  if (select auth.uid()) is null or public.is_platform_admin() then
    return new;
  end if;
  select * into bg from public.backgrounds where key = new.background;
  if not bg.active then
    raise exception 'Sfondo non disponibile' using errcode = '42501';
  end if;
  if bg.premium then
    raise exception 'Sfondo riservato a un modulo a pagamento' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_background
  before insert or update of background on public.profiles
  for each row execute function public.guard_profile_background();

-- ---------------------------------------------------------------------------
-- Schermata pubblica: aggiunge sfondo e servizi
-- ---------------------------------------------------------------------------
-- Stessi esiti e stesse regole di T1 (C3: la schermata Ospiti diretti solo dal
-- proprio token). In più: profile.background e, per ogni icona, il servizio.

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
  bg public.backgrounds;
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
  select * into bg from public.backgrounds where key = prof.background and active;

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

revoke all on function public.get_public_screen(text, text) from public;
grant execute on function public.get_public_screen(text, text) to anon, authenticated;
