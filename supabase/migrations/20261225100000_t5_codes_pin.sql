-- T5 (C4, piano approvato da Eros il 2026-12-21): codici d'accesso e PIN.
--
-- - Nuovo blocco `code` nelle schede: nome e codice (porta, cassetta delle
--   chiavi), fino a 10 righe.
-- - PIN facoltativo della casa (4-6 cifre) in `screen_pins`, cifrato con
--   bcrypt e mai leggibile dai client, nemmeno dai membri.
-- - Con il PIN, `get_public_screen` toglie password del Wi-Fi e codici;
--   `reveal_codes(slug, pin, rete)` li restituisce a chi scrive il PIN giusto.
-- - Tentativi sbagliati in `pin_attempts`: per rete (codice cifrato con un
--   sale segreto e la data del giorno, non l'indirizzo) al massimo 5 ogni
--   15 minuti; per casa al massimo 30 all'ora. Righe cancellate dopo un'ora.

create or replace function public.is_valid_panel_blocks(blocks jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  b jsonb;
  item jsonb;
  kind text;
begin
  if blocks is null then
    return true;
  end if;
  if jsonb_typeof(blocks) <> 'array' or jsonb_array_length(blocks) not between 1 and 20 then
    return false;
  end if;
  for b in select * from jsonb_array_elements(blocks) loop
    if jsonb_typeof(b) <> 'object' then
      return false;
    end if;
    if b ? 'title' and not public.is_localized_text(b -> 'title', 60) then
      return false;
    end if;
    kind := b ->> 'type';
    case kind
      when 'text' then
        if not public.is_required_text(b -> 'body', 2000) then return false; end if;

      when 'notice' then
        if not public.is_required_text(b -> 'body', 500) or coalesce(b ->> 'tone', '') not in ('info', 'warning') then
          return false;
        end if;

      when 'list' then
        if jsonb_typeof(b -> 'items') is distinct from 'array' or jsonb_array_length(b -> 'items') not between 1 and 30 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'items') loop
          if not public.is_required_text(item, 120) then return false; end if;
        end loop;

      when 'contacts' then
        if jsonb_typeof(b -> 'items') is distinct from 'array' or jsonb_array_length(b -> 'items') not between 1 and 20 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'items') loop
          if jsonb_typeof(item) <> 'object'
            or not public.is_required_text(item -> 'label', 60)
            or (item ? 'note' and not public.is_localized_text(item -> 'note', 80))
            or not public.is_valid_contact_value(item ->> 'kind', item ->> 'value') then
            return false;
          end if;
        end loop;

      when 'weekly' then
        if jsonb_typeof(b -> 'items') is distinct from 'array' or jsonb_array_length(b -> 'items') not between 1 and 21 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'items') loop
          if jsonb_typeof(item) <> 'object'
            or coalesce(item ->> 'day', '') not in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')
            or not public.is_required_text(item -> 'label', 80)
            or (item ? 'color' and (item ->> 'color') not in
              ('brown', 'grey', 'green', 'yellow', 'blue', 'white', 'red', 'orange', 'purple', 'black')) then
            return false;
          end if;
        end loop;

      when 'hours' then
        if jsonb_typeof(b -> 'periods') is distinct from 'array' or jsonb_array_length(b -> 'periods') not between 1 and 4 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'periods') loop
          if jsonb_typeof(item) <> 'object'
            or (item ? 'label' and not public.is_localized_text(item -> 'label', 60))
            or ((item ? 'from') <> (item ? 'to'))
            or (item ? 'from' and not ((item ->> 'from') ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
              and (item ->> 'to') ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'))
            or not public.is_valid_block_days(item -> 'days') then
            return false;
          end if;
        end loop;

      when 'code' then
        -- C4: codici d'accesso (porta, cassetta delle chiavi). Mai nel file
        -- contatto; con il PIN restano nascosti finché l'ospite non lo scrive.
        if jsonb_typeof(b -> 'items') is distinct from 'array' or jsonb_array_length(b -> 'items') not between 1 and 10 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'items') loop
          if jsonb_typeof(item) <> 'object'
            or not public.is_required_text(item -> 'label', 60)
            or jsonb_typeof(item -> 'value') is distinct from 'string'
            or length(item ->> 'value') not between 1 and 40
            or (item ->> 'value') ~ '[[:cntrl:]]' then
            return false;
          end if;
        end loop;

      else
        return false;
    end case;
  end loop;
  return true;
end;
$$;

-- Toglie i segreti da una configurazione: password del Wi-Fi e valori dei
-- blocchi `code` (restano i nomi, così l'ospite sa cosa sbloccare).
create or replace function public.hide_codes(tile_type text, config jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when tile_type = 'wifi' then config - 'password'
    when tile_type = 'panel' and jsonb_typeof(config -> 'blocks') = 'array' then jsonb_set(config, '{blocks}', coalesce((
      select jsonb_agg(
        case when b ->> 'type' = 'code' then jsonb_set(b, '{items}', (
          select jsonb_agg(i - 'value' order by n) from jsonb_array_elements(b -> 'items') with ordinality y (i, n)
        )) else b end
        order by ord)
      from jsonb_array_elements(config -> 'blocks') with ordinality x (b, ord)
    ), '[]'::jsonb))
    else config
  end
$$;

-- Vero se la configurazione contiene segreti (Wi-Fi con password o blocchi `code`).
create or replace function public.has_codes(tile_type text, config jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when tile_type = 'wifi' then coalesce(config ->> 'password', '') <> ''
    when tile_type = 'panel' and jsonb_typeof(config -> 'blocks') = 'array' then exists (
      select 1 from jsonb_array_elements(config -> 'blocks') b where b ->> 'type' = 'code'
    )
    else false
  end
$$;

-- ---------------------------------------------------------------------------
-- PIN della casa
-- ---------------------------------------------------------------------------

create table public.screen_pins (
  screen_id uuid primary key references public.screens (id) on delete cascade,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

comment on table public.screen_pins is
  'PIN facoltativo (C4) che protegge Wi-Fi e codici. Solo hash bcrypt; nessun client lo legge.';

alter table public.screen_pins enable row level security;
revoke all on public.screen_pins from public, anon, authenticated;

-- Imposta o toglie (pin vuoto o null) il PIN di un profilo. Solo per i membri.
create or replace function public.set_profile_pin(p_profile uuid, p_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  scr_id uuid;
begin
  if p_profile is null or not public.can_edit_profile(p_profile) then
    raise exception 'Non puoi modificare questa pagina' using errcode = 'insufficient_privilege';
  end if;
  select id into scr_id from public.screens where profile_id = p_profile;
  if scr_id is null then
    raise exception 'Schermata mancante' using errcode = 'no_data_found';
  end if;
  -- Un PIN nuovo, o nessun PIN, azzera i tentativi sbagliati.
  delete from public.pin_attempts where profile_id = p_profile;
  if p_pin is null or p_pin = '' then
    delete from public.screen_pins where screen_id = scr_id;
    return;
  end if;
  if p_pin !~ '^[0-9]{4,6}$' then
    raise exception 'Il PIN ha da 4 a 6 cifre' using errcode = 'check_violation';
  end if;
  insert into public.screen_pins (screen_id, pin_hash)
  values (scr_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
  on conflict (screen_id) do update set pin_hash = excluded.pin_hash, updated_at = now();
end;
$$;

-- Dice ai membri se il profilo ha un PIN (il PIN non si rilegge mai).
create or replace function public.profile_has_pin(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_edit_profile(p_profile) and exists (
    select 1 from public.screen_pins sp join public.screens s on s.id = sp.screen_id
    where s.profile_id = p_profile
  )
$$;

-- ---------------------------------------------------------------------------
-- Tentativi sbagliati
-- ---------------------------------------------------------------------------

-- Sale segreto per cifrare il codice di rete: nessun client lo legge.
create table public.pin_salt (
  id boolean primary key default true check (id),
  salt bytea not null default extensions.gen_random_bytes(32)
);
insert into public.pin_salt default values;
alter table public.pin_salt enable row level security;
revoke all on public.pin_salt from public, anon, authenticated;

create table public.pin_attempts (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- sha256(rete, giorno, sale): non è l'indirizzo e cambia ogni giorno.
  client text not null check (client ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null default now(),
  failures integer not null default 0,
  primary key (profile_id, client)
);

comment on table public.pin_attempts is
  'PIN sbagliati (C4), senza dati del visitatore; le righe durano al massimo un''ora.';

alter table public.pin_attempts enable row level security;
revoke all on public.pin_attempts from public, anon, authenticated;

-- L'ospite scrive il PIN: se è giusto riceve password e codici della casa.
-- `p_client` è l'indirizzo di rete letto dal server dell'app: qui diventa un
-- codice cifrato e non viene salvato. Risposte: ok (con `secrets`), wrong
-- (con `left`, tentativi rimasti), wait (troppi errori), not_found.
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
    ), '{}'::jsonb)
  );
end;
$$;

revoke all on function public.set_profile_pin(uuid, text) from public, anon;
grant execute on function public.set_profile_pin(uuid, text) to authenticated;
revoke all on function public.profile_has_pin(uuid) from public, anon;
grant execute on function public.profile_has_pin(uuid) to authenticated;
revoke all on function public.reveal_codes(text, text, text) from public;
grant execute on function public.reveal_codes(text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Schermata: con il PIN, la pagina pubblica non contiene i segreti
-- ---------------------------------------------------------------------------

drop function public.screen_payload(uuid);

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
      -- Le case vacanza non vanno indicizzate.
      'noindex', prof.profile_type = 'rental'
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

create or replace function public.get_public_screen(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  prof public.profiles;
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

  return public.screen_payload(prof.id, false);
end;
$$;

-- L'anteprima dell'editor mostra tutto: chi modifica la pagina conosce i codici.
create or replace function public.get_preview_screen(p_profile uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_profile is null or not public.can_edit_profile(p_profile) then
    return jsonb_build_object('status', 'not_found');
  end if;
  return public.screen_payload(p_profile, true);
end;
$$;
