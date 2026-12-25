-- T7, passaggio da Linktree (docs/SPEC.md, L1–L5 e L12; schema approvato da
-- Eros il 2026-12-25):
--   L1 cartelle: tipo di icona `folder` e tiles.parent_id (un solo livello, 12 icone)
--   L2 icone in evidenza: tiles.highlight (`pulse` o `large` 2×2), al massimo 2 per pagina
--   L3 contenuti incorporati: tipo di icona `embed` (YouTube, Vimeo, Spotify, SoundCloud, TikTok, Calendly)
--   L4 avvisi: content_warning (`adult`, `sensitive`) su pagina e icona; codice su una sola icona (tile_pins)
--   L5 icone programmate: tiles.show_from / show_until, valgono solo con il modulo `scheduled_tiles`
--   L12 importa da Linktree: import_attempts (20 all'ora per utente)

-- ---------------------------------------------------------------------------
-- Tipi di icona e colonne nuove
-- ---------------------------------------------------------------------------

insert into public.tile_types (key, active) values ('folder', true), ('embed', true);

alter table public.tiles
  add column parent_id uuid references public.tiles (id) on delete cascade,
  add column highlight text check (highlight in ('pulse', 'large')),
  add column content_warning text check (content_warning in ('adult', 'sensitive')),
  add column show_from timestamptz,
  add column show_until timestamptz,
  add constraint tiles_show_range check (show_from is null or show_until is null or show_until > show_from),
  -- Dentro una cartella niente barra in basso e niente icone grandi.
  add constraint tiles_child_plain check (parent_id is null or (not in_action_bar and highlight is distinct from 'large'));

alter table public.profiles
  add column content_warning text check (content_warning in ('adult', 'sensitive'));

-- I membri scrivono le colonne nuove dall'editor (la RLS decide su quali pagine).
grant insert (parent_id, highlight, content_warning, show_from, show_until),
  update (parent_id, highlight, content_warning, show_from, show_until) on public.tiles to authenticated;
grant insert (content_warning), update (content_warning) on public.profiles to authenticated;

create index tiles_parent_idx on public.tiles (parent_id) where parent_id is not null;

comment on column public.tiles.parent_id is 'L1: cartella che contiene l''icona (un solo livello).';
comment on column public.tiles.highlight is 'L2: pulse (movimento leggero) o large (2×2); al massimo 2 per schermata.';
comment on column public.tiles.content_warning is 'L4: avviso prima di aprire l''icona.';
comment on column public.tiles.show_from is 'L5: da quando l''icona si vede (vale con il modulo scheduled_tiles).';
comment on column public.profiles.content_warning is 'L4: avviso prima di aprire la pagina; adult = noindex.';

-- L3: indirizzo ammesso per ogni servizio incorporabile.
create or replace function public.is_valid_embed(provider text, url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select url is not null and length(url) <= 500 and url !~ '[[:space:]<>"]' and case provider
    when 'youtube' then url ~ '^https://((www|m)\.)?youtube\.com/(watch\?v=[A-Za-z0-9_-]{11}|shorts/[A-Za-z0-9_-]{11}|live/[A-Za-z0-9_-]{11})'
      or url ~ '^https://youtu\.be/[A-Za-z0-9_-]{11}'
    when 'vimeo' then url ~ '^https://(www\.)?vimeo\.com/[0-9]{1,12}'
    when 'spotify' then url ~ '^https://open\.spotify\.com/(intl-[a-z-]{2,8}/)?(track|album|playlist|episode|show|artist)/[A-Za-z0-9]{10,40}'
    when 'soundcloud' then url ~ '^https://(www\.|m\.)?soundcloud\.com/[A-Za-z0-9_-]{1,80}(/[A-Za-z0-9_-]{1,120}){0,2}/?$'
    when 'tiktok' then url ~ '^https://(www\.)?tiktok\.com/@[A-Za-z0-9_.]{1,30}/video/[0-9]{5,25}'
    when 'calendly' then url ~ '^https://calendly\.com/[A-Za-z0-9_-]{1,80}(/[A-Za-z0-9_-]{1,80})?/?(\?.*)?$'
    else false
  end
$$;

create or replace function public.is_valid_tile_config(tile_type text, config jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  kind text;
  val text;
  pass text;
begin
  if jsonb_typeof(config) <> 'object' then
    return false;
  end if;

  case tile_type
    when 'link' then
      val := config ->> 'url';
      return public.is_allowed_https_url(val) or coalesce(val ~ '^/p/[a-z0-9-]{1,40}$', false);

    when 'contact' then
      kind := config ->> 'kind';
      val := config ->> 'value';
      if val is null then
        return false;
      end if;
      return case kind
        when 'phone' then val ~ '^(\+[1-9][0-9]{6,14}|[1-9][0-9]{2,5})$'
        when 'whatsapp' then val ~ '^\+[1-9][0-9]{6,14}$'
        when 'email' then length(val) <= 254 and val ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'
        when 'map' then length(val) between 1 and 300
          and (config -> 'url' is null or public.is_allowed_https_url(config ->> 'url'))
        else false
      end;

    when 'panel' then
      return (not config ? 'body' or public.is_localized_text(config -> 'body', 5000))
        and public.is_valid_panel_blocks(config -> 'blocks')
        and public.is_valid_panel_buttons(config -> 'buttons');

    when 'file' then
      val := config ->> 'url';
      return val is not null
        and (public.is_allowed_https_url(val) or val ~ '^/[a-z0-9][a-z0-9/._-]*\.pdf$')
        and val !~ '\.\.';

    when 'wifi' then
      val := config ->> 'ssid';
      kind := config ->> 'security';
      pass := coalesce(config ->> 'password', '');
      return val is not null and length(val) between 1 and 32
        and val !~ '[[:cntrl:]]' and pass !~ '[[:cntrl:]]'
        and case kind
          when 'WPA' then length(pass) between 8 and 63
          when 'WEP' then length(pass) between 5 and 26
          when 'nopass' then pass = ''
          else false
        end;

    when 'menu', 'folder' then
      return config = '{}'::jsonb;

    when 'embed' then
      return (select count(*) from jsonb_object_keys(config)) = 2
        and public.is_valid_embed(config ->> 'provider', config ->> 'url');

    else
      return false;
  end case;
end;
$$;

-- Regole tra icone: cartelle di un solo livello e al massimo 12 icone
-- ciascuna; al massimo 2 icone in evidenza per schermata.
create or replace function public.guard_tile_tree()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent public.tiles;
begin
  if new.parent_id is not null then
    select * into parent from public.tiles where id = new.parent_id;
    if parent.id is null or parent.type <> 'folder' or parent.screen_id <> new.screen_id or parent.parent_id is not null then
      raise exception 'Cartella non valida' using errcode = 'check_violation';
    end if;
    if new.type = 'folder' then
      raise exception 'Una cartella non va dentro un''altra cartella' using errcode = 'check_violation';
    end if;
    if (select count(*) from public.tiles where parent_id = new.parent_id and id <> new.id) >= 12 then
      raise exception 'Una cartella contiene al massimo 12 icone' using errcode = 'check_violation';
    end if;
  end if;
  if tg_op = 'UPDATE' and old.type = 'folder' and new.type <> 'folder'
     and exists (select 1 from public.tiles where parent_id = new.id) then
    raise exception 'La cartella contiene ancora delle icone' using errcode = 'check_violation';
  end if;
  if new.highlight is not null
     and (select count(*) from public.tiles where screen_id = new.screen_id and highlight is not null and id <> new.id) >= 2 then
    raise exception 'Al massimo 2 icone in evidenza' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger tiles_guard_tree
  before insert or update of parent_id, type, highlight, screen_id on public.tiles
  for each row execute function public.guard_tile_tree();

-- ---------------------------------------------------------------------------
-- L5: modulo delle icone programmate (prezzo segnaposto, come gli altri)
-- ---------------------------------------------------------------------------

insert into public.modules (key, position, monthly_price_cents, names, descriptions) values
  ('scheduled_tiles', 30, 200,
   '{"es":"Iconos programados","en":"Scheduled icons","it":"Icone programmate","de":"Geplante Symbole","ru":"Иконки по расписанию"}',
   '{"es":"Los iconos se encienden y se apagan solos en la fecha y hora elegidas.","en":"Icons switch on and off by themselves at the date and time you choose.","it":"Le icone si accendono e si spengono da sole alla data e all''ora scelte.","de":"Symbole schalten sich zum gewählten Datum und zur gewählten Uhrzeit selbst ein und aus.","ru":"Иконки сами включаются и выключаются в выбранные дату и время."}');

-- ---------------------------------------------------------------------------
-- L4: codice su una sola icona
-- ---------------------------------------------------------------------------

create table public.tile_pins (
  tile_id uuid primary key references public.tiles (id) on delete cascade,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

comment on table public.tile_pins is
  'L4: codice che protegge una sola icona. Solo hash bcrypt; nessun client lo legge.';

alter table public.tile_pins enable row level security;
revoke all on public.tile_pins from public, anon, authenticated;

-- Codice: da 4 a 20 lettere o cifre, senza distinzione tra maiuscole e minuscole.
create or replace function public.set_tile_pin(p_tile uuid, p_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof_id uuid;
  bar boolean;
begin
  select s.profile_id, t.in_action_bar into prof_id, bar
  from public.tiles t join public.screens s on s.id = t.screen_id
  where t.id = p_tile;
  if prof_id is null or not public.can_edit_profile(prof_id) then
    raise exception 'Non puoi modificare questa pagina' using errcode = 'insufficient_privilege';
  end if;
  if p_pin is null or p_pin = '' then
    delete from public.tile_pins where tile_id = p_tile;
    return;
  end if;
  if p_pin !~ '^[A-Za-z0-9]{4,20}$' then
    raise exception 'Il codice ha da 4 a 20 lettere o cifre' using errcode = 'check_violation';
  end if;
  if bar then
    raise exception 'Un''icona della barra in basso non può avere un codice' using errcode = 'check_violation';
  end if;
  delete from public.pin_attempts where profile_id = prof_id;
  insert into public.tile_pins (tile_id, pin_hash)
  values (p_tile, extensions.crypt(lower(p_pin), extensions.gen_salt('bf', 8)))
  on conflict (tile_id) do update set pin_hash = excluded.pin_hash, updated_at = now();
end;
$$;

-- Le icone con il codice non vanno nella barra in basso.
create or replace function public.guard_tile_pin_bar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.in_action_bar and exists (select 1 from public.tile_pins where tile_id = new.id) then
    raise exception 'Un''icona con il codice non va nella barra in basso' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger tiles_guard_pin_bar
  before update of in_action_bar on public.tiles
  for each row when (new.in_action_bar) execute function public.guard_tile_pin_bar();

-- Elenco delle icone con il codice di un profilo (per l'editor; il codice non si rilegge mai).
create or replace function public.profile_tile_pins(p_profile uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select tp.tile_id
  from public.tile_pins tp
  join public.tiles t on t.id = tp.tile_id
  join public.screens s on s.id = t.screen_id
  where s.profile_id = p_profile and public.can_edit_profile(p_profile)
$$;

-- Il visitatore scrive il codice di un'icona: se è giusto riceve la sua
-- configurazione. Stessi limiti del PIN della casa (pin_attempts): 5 errori
-- in 15 minuti per rete, 30 all'ora per pagina.
create or replace function public.reveal_tile(p_slug text, p_tile uuid, p_pin text, p_client text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  prof public.profiles;
  tile public.tiles;
  hash text;
  who text;
  row_failures integer;
  recent integer;
  scr_pin boolean;
begin
  if p_slug is null or length(p_slug) > 40 or p_tile is null then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into prof from public.profiles where slug = lower(p_slug) and status = 'published';
  select t.* into tile
  from public.tiles t join public.screens s on s.id = t.screen_id
  where t.id = p_tile and s.profile_id = prof.id and t.visible;
  select pin_hash into hash from public.tile_pins where tile_id = tile.id;
  if hash is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  delete from public.pin_attempts where window_start < now() - interval '1 hour';

  select encode(extensions.digest(
    convert_to(coalesce(left(p_client, 100), '') || '|' || current_date::text, 'UTF8') || salt, 'sha256'), 'hex')
  into who from public.pin_salt;

  select case when window_start > now() - interval '15 minutes' then failures else 0 end
  into row_failures from public.pin_attempts where profile_id = prof.id and client = who;
  select coalesce(sum(failures), 0) into recent from public.pin_attempts where profile_id = prof.id;
  if coalesce(row_failures, 0) >= 5 or recent >= 30 then
    return jsonb_build_object('status', 'wait');
  end if;

  if p_pin is null or p_pin !~ '^[A-Za-z0-9]{4,20}$' or extensions.crypt(lower(p_pin), hash) <> hash then
    insert into public.pin_attempts as a (profile_id, client, failures)
    values (prof.id, who, 1)
    on conflict (profile_id, client) do update set
      failures = case when a.window_start > now() - interval '15 minutes' then a.failures + 1 else 1 end,
      window_start = case when a.window_start > now() - interval '15 minutes' then a.window_start else now() end;
    return jsonb_build_object('status', 'wrong', 'left', greatest(0, 4 - coalesce(row_failures, 0)));
  end if;

  delete from public.pin_attempts where profile_id = prof.id and client = who;

  -- Se la casa ha anche il PIN, password e codici restano a reveal_codes().
  scr_pin := exists (select 1 from public.screen_pins where screen_id = tile.screen_id);
  return jsonb_build_object(
    'status', 'ok',
    'config', case when scr_pin then public.hide_codes(tile.type, tile.config) else tile.config end
  );
end;
$$;

revoke all on function public.set_tile_pin(uuid, text) from public, anon;
grant execute on function public.set_tile_pin(uuid, text) to authenticated;
revoke all on function public.profile_tile_pins(uuid) from public, anon;
grant execute on function public.profile_tile_pins(uuid) to authenticated;
revoke all on function public.reveal_tile(text, uuid, text, text) from public;
grant execute on function public.reveal_tile(text, uuid, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- L12: limite delle importazioni da Linktree
-- ---------------------------------------------------------------------------

create table public.import_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index import_attempts_user_idx on public.import_attempts (user_id, created_at);

comment on table public.import_attempts is
  'L12: importazioni da Linktree, solo per il limite (20 all''ora per utente); righe cancellate dopo un giorno.';

alter table public.import_attempts enable row level security;
revoke all on public.import_attempts from public, anon, authenticated;

-- Registra un tentativo; falso se l'utente ha superato il limite.
create or replace function public.note_import_attempt()
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    return false;
  end if;
  delete from public.import_attempts where created_at < now() - interval '1 day';
  if (select count(*) from public.import_attempts where user_id = me and created_at > now() - interval '1 hour') >= 20 then
    return false;
  end if;
  insert into public.import_attempts (user_id) values (me);
  return true;
end;
$$;

revoke all on function public.note_import_attempt() from public, anon;
grant execute on function public.note_import_attempt() to authenticated;

-- ---------------------------------------------------------------------------
-- Schermata: cartelle, evidenza, avvisi, codici e programmazione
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
  scheduled boolean;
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
  -- L5: le date contano solo per la pagina pubblica e con il modulo attivo.
  scheduled := not p_reveal and public.profile_has_module(prof.id, 'scheduled_tiles');

  select * into org from public.organizations where id = prof.organization_id;
  select * into theme_row from public.themes where key = prof.theme;
  select * into bg from public.backgrounds where key = prof.background and active;
  select jsonb_build_object('slug', v.slug, 'name', v.name) into showcase
  from public.profiles v
  where v.id = prof.showcase_profile_id and v.status = 'published';

  return jsonb_build_object(
    'status', 'ok',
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
      'showcase', showcase,
      'content_warning', prof.content_warning
    ),
    'screen', jsonb_build_object(
      'id', scr.id,
      'notice', scr.notice,
      'pin', has_pin,
      'locked', hide,
      -- Case vacanza, pagine `open` non verificate e pagine per adulti non si indicizzano.
      'noindex', prof.profile_type = 'rental' or (org.signup_source = 'open' and not prof.verified)
        or prof.content_warning is not distinct from 'adult'
    ),
    'tiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'type', t.type,
        'label', t.label,
        'icon', t.icon,
        'color', t.color,
        -- L4: con il codice, la pagina pubblica non riceve la configurazione.
        'config', case
          when coded and not p_reveal then '{}'::jsonb
          when hide then public.hide_codes(t.type, t.config)
          else t.config end,
        'in_action_bar', t.in_action_bar and not coded,
        'parent_id', t.parent_id,
        'highlight', t.highlight,
        'content_warning', t.content_warning,
        'pin', coded,
        'show_from', case when p_reveal then t.show_from end,
        'show_until', case when p_reveal then t.show_until end,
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
      from (
        select x.*, exists (select 1 from public.tile_pins tp where tp.tile_id = x.id) as coded
        from public.tiles x
        where x.screen_id = scr.id
      ) t
      join public.tile_types tt on tt.key = t.type and tt.active
      left join public.link_services ls on ls.key = t.service and ls.active
      left join public.tiles parent on parent.id = t.parent_id
      where t.visible
        and (not scheduled or ((t.show_from is null or t.show_from <= now()) and (t.show_until is null or t.show_until > now())))
        -- Un'icona dentro una cartella nascosta o spenta non si vede.
        and (t.parent_id is null or (parent.visible
          and (not scheduled or ((parent.show_from is null or parent.show_from <= now())
            and (parent.show_until is null or parent.show_until > now())))))
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.screen_payload(uuid, boolean) from public, anon, authenticated;

-- reveal_codes: i segreti delle icone con il codice restano a reveal_tile().
create or replace function public.reveal_codes(p_slug text, p_pin text, p_client text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  prof public.profiles;
  scr_id uuid;
  hash text;
  who text;
  row_failures integer;
  recent integer;
begin
  if p_slug is null or length(p_slug) > 40 then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into prof from public.profiles where slug = lower(p_slug) and status = 'published';
  select s.id, sp.pin_hash into scr_id, hash
  from public.screens s join public.screen_pins sp on sp.screen_id = s.id
  where s.profile_id = prof.id;
  if hash is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  delete from public.pin_attempts where window_start < now() - interval '1 hour';

  select encode(extensions.digest(
    convert_to(coalesce(left(p_client, 100), '') || '|' || current_date::text, 'UTF8') || salt, 'sha256'), 'hex')
  into who from public.pin_salt;

  select case when window_start > now() - interval '15 minutes' then failures else 0 end
  into row_failures from public.pin_attempts where profile_id = prof.id and client = who;
  select coalesce(sum(failures), 0) into recent from public.pin_attempts where profile_id = prof.id;
  if coalesce(row_failures, 0) >= 5 or recent >= 30 then
    return jsonb_build_object('status', 'wait');
  end if;

  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' or extensions.crypt(p_pin, hash) <> hash then
    insert into public.pin_attempts as a (profile_id, client, failures)
    values (prof.id, who, 1)
    on conflict (profile_id, client) do update set
      failures = case when a.window_start > now() - interval '15 minutes' then a.failures + 1 else 1 end,
      window_start = case when a.window_start > now() - interval '15 minutes' then a.window_start else now() end;
    return jsonb_build_object('status', 'wrong', 'left', greatest(0, 4 - coalesce(row_failures, 0)));
  end if;

  delete from public.pin_attempts where profile_id = prof.id and client = who;

  return jsonb_build_object(
    'status', 'ok',
    'secrets', coalesce((
      select jsonb_object_agg(t.id::text, case
        when t.type = 'wifi' then jsonb_build_object('password', coalesce(t.config ->> 'password', ''))
        else jsonb_build_object('blocks', (
          select jsonb_object_agg((ord - 1)::text, (
            select jsonb_agg(i ->> 'value' order by n) from jsonb_array_elements(b -> 'items') with ordinality y (i, n)
          ))
          from jsonb_array_elements(t.config -> 'blocks') with ordinality x (b, ord)
          where b ->> 'type' = 'code'
        ))
      end)
      from public.tiles t
      where t.screen_id = scr_id and t.visible and public.has_codes(t.type, t.config)
        and not exists (select 1 from public.tile_pins tp where tp.tile_id = t.id)
    ), '{}'::jsonb)
  );
end;
$$;
