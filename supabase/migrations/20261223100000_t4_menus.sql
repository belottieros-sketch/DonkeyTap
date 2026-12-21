-- T4: menù con allergeni (R1, R2), docs/PIANO-T4.md.
-- - Nuovo tipo di icona `menu` (configurazione vuota): il menù sta in
--   `menus` (una riga per icona, creata con l'icona), `menu_sections` e
--   `menu_items`, con i testi per lingua come il resto dei profili.
-- - `allergens`: i 14 allergeni del Reg. UE 1169/2011, nomi nelle 5 lingue
--   scritti da noi (mai tradotti in automatico).
-- - Lettura pubblica solo tramite get_public_menu (profili pubblicati);
--   l'editor usa le tabelle con la RLS e replace_menu per l'import dal foglio.

-- ---------------------------------------------------------------------------
-- Allergeni (dati, non codice)
-- ---------------------------------------------------------------------------

create table public.allergens (
  number smallint primary key check (number between 1 and 14),
  key text not null unique check (key ~ '^[a-z_]{2,20}$'),
  names jsonb not null check (public.is_localized_text(names, 60))
);

alter table public.allergens enable row level security;
revoke all on public.allergens from anon, authenticated;
grant select on public.allergens to anon, authenticated;
create policy "allergeni leggibili da tutti" on public.allergens for select using (true);

insert into public.allergens (number, key, names) values
  (1,  'gluten',      '{"es":"Gluten","en":"Gluten","it":"Glutine","de":"Gluten","ru":"Глютен"}'),
  (2,  'crustaceans', '{"es":"Crustáceos","en":"Crustaceans","it":"Crostacei","de":"Krebstiere","ru":"Ракообразные"}'),
  (3,  'eggs',        '{"es":"Huevos","en":"Eggs","it":"Uova","de":"Eier","ru":"Яйца"}'),
  (4,  'fish',        '{"es":"Pescado","en":"Fish","it":"Pesce","de":"Fisch","ru":"Рыба"}'),
  (5,  'peanuts',     '{"es":"Cacahuetes","en":"Peanuts","it":"Arachidi","de":"Erdnüsse","ru":"Арахис"}'),
  (6,  'soy',         '{"es":"Soja","en":"Soy","it":"Soia","de":"Soja","ru":"Соя"}'),
  (7,  'milk',        '{"es":"Lácteos","en":"Milk","it":"Latte","de":"Milch","ru":"Молоко"}'),
  (8,  'nuts',        '{"es":"Frutos de cáscara","en":"Tree nuts","it":"Frutta a guscio","de":"Schalenfrüchte","ru":"Орехи"}'),
  (9,  'celery',      '{"es":"Apio","en":"Celery","it":"Sedano","de":"Sellerie","ru":"Сельдерей"}'),
  (10, 'mustard',     '{"es":"Mostaza","en":"Mustard","it":"Senape","de":"Senf","ru":"Горчица"}'),
  (11, 'sesame',      '{"es":"Sésamo","en":"Sesame","it":"Sesamo","de":"Sesam","ru":"Кунжут"}'),
  (12, 'sulphites',   '{"es":"Sulfitos","en":"Sulphites","it":"Solfiti","de":"Sulfite","ru":"Сульфиты"}'),
  (13, 'lupin',       '{"es":"Altramuces","en":"Lupin","it":"Lupini","de":"Lupinen","ru":"Люпин"}'),
  (14, 'molluscs',    '{"es":"Moluscos","en":"Molluscs","it":"Molluschi","de":"Weichtiere","ru":"Моллюски"}');

-- ---------------------------------------------------------------------------
-- Tipo di icona `menu`
-- ---------------------------------------------------------------------------

insert into public.tile_types (key, active) values ('menu', true);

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
        when 'email' then val ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$' and length(val) <= 254
        when 'map' then length(val) between 1 and 300
          and (config -> 'url' is null or public.is_allowed_https_url(config ->> 'url'))
        else false
      end;

    when 'panel' then
      return config ? 'body' and public.is_localized_text(config -> 'body', 5000)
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

    when 'menu' then
      -- Il contenuto sta nelle tabelle menus, menu_sections, menu_items.
      return config = '{}'::jsonb;

    else
      -- form (Fase 2) non è ancora attivo.
      return false;
  end case;
end;
$$;

-- ---------------------------------------------------------------------------
-- Menù, sezioni, piatti
-- ---------------------------------------------------------------------------

create or replace function public.is_valid_menu_file(object_name text, ext text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select object_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[a-z0-9-]{1,60}\.(' || ext || ')$')
$$;

create table public.menus (
  tile_id uuid primary key references public.tiles (id) on delete cascade,
  -- Nota in fondo al menù (coperto, IVA inclusa…), per lingua.
  note jsonb not null default '{}'::jsonb check (public.is_localized_text(note, 500)),
  -- R2: menù in PDF caricato dal titolare (bucket menu-files), in alternativa o in aggiunta.
  pdf_path text check (pdf_path is null or public.is_valid_menu_file(pdf_path, 'pdf')),
  updated_at timestamptz not null default now()
);

create table public.menu_sections (
  id uuid primary key default gen_random_uuid(),
  tile_id uuid not null references public.menus (tile_id) on delete cascade,
  name jsonb not null check (public.is_localized_text(name, 80) and name <> '{}'::jsonb),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index menu_sections_tile_idx on public.menu_sections (tile_id, position);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.menu_sections (id) on delete cascade,
  name jsonb not null check (public.is_localized_text(name, 80) and name <> '{}'::jsonb),
  description jsonb not null default '{}'::jsonb check (public.is_localized_text(description, 300)),
  -- In centesimi della valuta dell'organizzazione; null = senza prezzo.
  price_cents integer check (price_cents between 0 and 10000000),
  allergens smallint[] not null default '{}'
    check (allergens <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14]::smallint[]),
  available boolean not null default true,
  photo_path text check (photo_path is null or public.is_valid_menu_file(photo_path, 'webp|jpg|png')),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index menu_items_section_idx on public.menu_items (section_id, position);

-- Profilo a cui appartiene un'icona.
create or replace function public.tile_profile(p_tile uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.profile_id from public.tiles t join public.screens s on s.id = t.screen_id where t.id = p_tile
$$;

create or replace function public.can_edit_menu(p_tile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.can_edit_profile(public.tile_profile(p_tile)), false)
$$;

create or replace function public.section_tile(p_section uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select tile_id from public.menu_sections where id = p_section
$$;

revoke all on function public.tile_profile(uuid), public.can_edit_menu(uuid), public.section_tile(uuid) from public, anon;
grant execute on function public.tile_profile(uuid), public.can_edit_menu(uuid), public.section_tile(uuid) to authenticated;

-- Il menù nasce con l'icona di tipo menu.
create or replace function public.add_menu_for_tile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.type = 'menu' then
    insert into public.menus (tile_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.add_menu_for_tile() from public, anon, authenticated;

create trigger tiles_add_menu
  after insert or update of type on public.tiles
  for each row execute function public.add_menu_for_tile();

-- Limiti per protezione: 40 sezioni e 400 piatti per menù.
create or replace function public.check_menu_limits()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  menu uuid;
begin
  if tg_table_name = 'menu_sections' then
    if (select count(*) from public.menu_sections where tile_id = new.tile_id) > 40 then
      raise exception 'Al massimo 40 sezioni per menù' using errcode = 'check_violation';
    end if;
  else
    menu := public.section_tile(new.section_id);
    if (select count(*) from public.menu_items i join public.menu_sections s on s.id = i.section_id where s.tile_id = menu) > 400 then
      raise exception 'Al massimo 400 piatti per menù' using errcode = 'check_violation';
    end if;
  end if;
  return null;
end;
$$;

create trigger menu_sections_limit after insert on public.menu_sections
  for each row execute function public.check_menu_limits();
create trigger menu_items_limit after insert on public.menu_items
  for each row execute function public.check_menu_limits();

-- I file del menù (foto, PDF) devono stare nella cartella del profilo giusto.
create or replace function public.check_menu_paths()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  owner uuid;
  path text;
begin
  if tg_table_name = 'menus' then
    owner := public.tile_profile(new.tile_id);
    path := new.pdf_path;
    new.updated_at := now();
  else
    owner := public.tile_profile(public.section_tile(new.section_id));
    path := new.photo_path;
  end if;
  if path is not null and split_part(path, '/', 1) <> owner::text then
    raise exception 'File di un altro profilo' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger menus_paths before insert or update on public.menus
  for each row execute function public.check_menu_paths();
create trigger menu_items_paths before insert or update on public.menu_items
  for each row execute function public.check_menu_paths();

-- ---------------------------------------------------------------------------
-- Permessi (RLS): solo chi modifica il profilo
-- ---------------------------------------------------------------------------

alter table public.menus enable row level security;
alter table public.menu_sections enable row level security;
alter table public.menu_items enable row level security;
revoke all on public.menus, public.menu_sections, public.menu_items from anon, authenticated;

grant select on public.menus to authenticated;
grant update (note, pdf_path) on public.menus to authenticated;
create policy "membri leggono il menù" on public.menus for select to authenticated using (public.can_edit_menu(tile_id));
create policy "membri modificano il menù" on public.menus for update to authenticated
  using (public.can_edit_menu(tile_id)) with check (public.can_edit_menu(tile_id));

grant select, delete on public.menu_sections to authenticated;
grant insert (tile_id, name, position), update (name, position) on public.menu_sections to authenticated;
create policy "membri leggono le sezioni" on public.menu_sections for select to authenticated using (public.can_edit_menu(tile_id));
create policy "membri creano sezioni" on public.menu_sections for insert to authenticated with check (public.can_edit_menu(tile_id));
create policy "membri modificano sezioni" on public.menu_sections for update to authenticated
  using (public.can_edit_menu(tile_id)) with check (public.can_edit_menu(tile_id));
create policy "membri cancellano sezioni" on public.menu_sections for delete to authenticated using (public.can_edit_menu(tile_id));

grant select, delete on public.menu_items to authenticated;
grant insert (section_id, name, description, price_cents, allergens, available, photo_path, position),
  update (section_id, name, description, price_cents, allergens, available, photo_path, position)
  on public.menu_items to authenticated;
create policy "membri leggono i piatti" on public.menu_items for select to authenticated
  using (public.can_edit_menu(public.section_tile(section_id)));
create policy "membri creano piatti" on public.menu_items for insert to authenticated
  with check (public.can_edit_menu(public.section_tile(section_id)));
create policy "membri modificano piatti" on public.menu_items for update to authenticated
  using (public.can_edit_menu(public.section_tile(section_id)))
  with check (public.can_edit_menu(public.section_tile(section_id)));
create policy "membri cancellano piatti" on public.menu_items for delete to authenticated
  using (public.can_edit_menu(public.section_tile(section_id)));

-- ---------------------------------------------------------------------------
-- Import dal foglio: sostituisce sezioni e piatti in un colpo solo
-- ---------------------------------------------------------------------------

-- p_menu: {"sections":[{"name":{…},"items":[{"name":{…},"description":{…},
--   "price_cents":1250,"allergens":[1,7],"available":true}]}]}
-- Gira con i permessi di chi chiama (RLS). Le foto dei piatti con lo stesso
-- nome (lingua predefinita del profilo) restano.
create or replace function public.replace_menu(p_tile uuid, p_menu jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  lang text;
  photos jsonb;
  sec jsonb;
  item jsonb;
  sec_id uuid;
  s_pos integer := 0;
  i_pos integer;
  total integer := 0;
begin
  if not public.can_edit_menu(p_tile) or not exists (select 1 from public.menus where tile_id = p_tile) then
    raise exception 'Menù non trovato' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_menu -> 'sections') <> 'array' then
    raise exception 'Menù non valido' using errcode = 'check_violation';
  end if;

  select p.default_language into lang from public.profiles p where p.id = public.tile_profile(p_tile);
  select coalesce(jsonb_object_agg(lower(i.name ->> lang), i.photo_path), '{}'::jsonb) into photos
  from public.menu_items i join public.menu_sections s on s.id = i.section_id
  where s.tile_id = p_tile and i.photo_path is not null and i.name ? lang;

  delete from public.menu_sections where tile_id = p_tile;

  for sec in select * from jsonb_array_elements(p_menu -> 'sections') loop
    s_pos := s_pos + 10;
    insert into public.menu_sections (tile_id, name, position)
    values (p_tile, sec -> 'name', s_pos) returning id into sec_id;
    i_pos := 0;
    for item in select * from jsonb_array_elements(coalesce(sec -> 'items', '[]'::jsonb)) loop
      i_pos := i_pos + 10;
      total := total + 1;
      insert into public.menu_items (section_id, name, description, price_cents, allergens, available, photo_path, position)
      values (
        sec_id,
        item -> 'name',
        coalesce(item -> 'description', '{}'::jsonb),
        (item ->> 'price_cents')::integer,
        coalesce(array(select jsonb_array_elements_text(coalesce(item -> 'allergens', '[]'::jsonb))::smallint), '{}'),
        coalesce((item ->> 'available')::boolean, true),
        photos ->> lower(item -> 'name' ->> lang),
        i_pos
      );
    end loop;
  end loop;
  -- Il trigger menus_paths aggiorna updated_at.
  update public.menus set note = note where tile_id = p_tile;
  return total;
end;
$$;

revoke all on function public.replace_menu(uuid, jsonb) from public, anon;
grant execute on function public.replace_menu(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Lettura per la schermata (pubblica e anteprima)
-- ---------------------------------------------------------------------------

create or replace function public.menu_payload(p_tile uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'status', 'ok',
    'currency', o.currency,
    'note', m.note,
    'pdf', m.pdf_path,
    'allergens', (select jsonb_agg(jsonb_build_object('number', a.number, 'key', a.key, 'names', a.names) order by a.number) from public.allergens a),
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', i.id,
            'name', i.name,
            'description', i.description,
            'price_cents', i.price_cents,
            'allergens', to_jsonb(i.allergens),
            'available', i.available,
            'photo', i.photo_path
          ) order by i.position, i.created_at)
          from public.menu_items i where i.section_id = s.id
        ), '[]'::jsonb)
      ) order by s.position, s.created_at)
      from public.menu_sections s where s.tile_id = m.tile_id
    ), '[]'::jsonb)
  )
  from public.menus m
  join public.tiles t on t.id = m.tile_id
  join public.screens sc on sc.id = t.screen_id
  join public.profiles p on p.id = sc.profile_id
  join public.organizations o on o.id = p.organization_id
  where m.tile_id = p_tile
$$;

revoke all on function public.menu_payload(uuid) from public, anon, authenticated;

create or replace function public.get_public_menu(p_slug text, p_tile uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if p_slug is null or length(p_slug) > 40 or p_tile is null then
    return jsonb_build_object('status', 'not_found');
  end if;
  if not exists (
    select 1
    from public.tiles t
    join public.screens s on s.id = t.screen_id
    join public.profiles p on p.id = s.profile_id
    where t.id = p_tile and t.type = 'menu' and t.visible
      and p.slug = lower(p_slug) and p.status = 'published'
  ) then
    return jsonb_build_object('status', 'not_found');
  end if;
  result := public.menu_payload(p_tile);
  return coalesce(result, jsonb_build_object('status', 'not_found'));
end;
$$;

revoke all on function public.get_public_menu(text, uuid) from public;
grant execute on function public.get_public_menu(text, uuid) to anon, authenticated;

create or replace function public.get_preview_menu(p_profile uuid, p_tile uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_profile is null or p_tile is null or not public.can_edit_profile(p_profile)
    or public.tile_profile(p_tile) is distinct from p_profile then
    return jsonb_build_object('status', 'not_found');
  end if;
  return coalesce(public.menu_payload(p_tile), jsonb_build_object('status', 'not_found'));
end;
$$;

revoke all on function public.get_preview_menu(uuid, uuid) from public, anon;
grant execute on function public.get_preview_menu(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Il QR può aprire anche un menù (T3 + T4)
-- ---------------------------------------------------------------------------

create or replace function public.check_qr_destination()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tile_id is not null and not exists (
    select 1
    from public.tiles t
    join public.screens s on s.id = t.screen_id
    where t.id = new.tile_id and s.profile_id = new.profile_id and t.type in ('panel', 'wifi', 'menu')
  ) then
    raise exception 'Il QR può aprire solo una scheda, il menù o il Wi-Fi della stessa pagina'
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and (new.code <> old.code or new.profile_id <> old.profile_id or new.is_primary <> old.is_primary) then
    raise exception 'Codice, pagina e QR principale non si cambiano' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- File del menù: foto dei piatti e PDF (Storage)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('menu-photos', 'menu-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('menu-files', 'menu-files', true, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "menù: lettura pubblica" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('menu-photos', 'menu-files'));

create policy "menù: caricamento di chi modifica il profilo" on storage.objects
  for insert to authenticated
  with check (
    ((bucket_id = 'menu-photos' and public.is_valid_menu_file(name, 'webp|jpg|png'))
      or (bucket_id = 'menu-files' and public.is_valid_menu_file(name, 'pdf')))
    and public.can_edit_profile(public.logo_path_profile(name))
  );

create policy "menù: cancellazione di chi modifica il profilo" on storage.objects
  for delete to authenticated
  using (bucket_id in ('menu-photos', 'menu-files') and public.can_edit_profile(public.logo_path_profile(name)));
