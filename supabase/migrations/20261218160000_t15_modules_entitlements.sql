-- T1.5: moduli a pagamento ed entitlements (schema confermato da Eros il
-- 2026-12-18, docs/PIANO-GRAFICA.md).
--
-- modules: catalogo dei moduli a pagamento (dati, non codice). Lettura
--   pubblica, scrittura solo admin.
-- entitlements: un modulo acceso per un profilo, per un periodo. In Fase 1 lo
--   accende l'admin (o un regalo); con Stripe (Fase 2) il webhook dal server.
--   Il titolare legge i suoi, non li scrive.
--
-- Primi moduli: no_branding (toglie il marchio DonkeyTap) e custom_background
-- (sblocca gli sfondi premium). I prezzi sono provvisori e si cambiano
-- dall'admin.

create table public.modules (
  key text primary key check (key ~ '^[a-z0-9_]{1,40}$'),
  names jsonb not null check (public.is_localized_text(names, 60)),
  descriptions jsonb not null check (public.is_localized_text(descriptions, 300)),
  monthly_price_cents integer not null check (monthly_price_cents between 0 and 100000),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger modules_set_updated_at
  before update on public.modules
  for each row execute function public.set_updated_at();

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  module_key text not null references public.modules (key),
  origin text not null check (origin in ('admin', 'gift', 'subscription')),
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (valid_to is null or valid_to > valid_from)
);

create index entitlements_profile_idx on public.entitlements (profile_id, module_key);

alter table public.modules enable row level security;
alter table public.entitlements enable row level security;

revoke all on public.modules from anon, authenticated;
revoke all on public.entitlements from anon, authenticated;
grant select on public.modules to anon, authenticated;
grant select, insert, update, delete on public.entitlements to authenticated;
grant insert, update, delete on public.modules to authenticated;

create policy modules_read on public.modules
  for select to anon, authenticated using (true);
create policy modules_admin_write on public.modules
  for all to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

-- Il titolare (e chi modifica il profilo) legge i suoi moduli; solo l'admin
-- li accende, cambia o spegne.
create policy entitlements_read on public.entitlements
  for select to authenticated
  using (public.can_edit_profile(profile_id) or (select public.is_platform_admin()));
create policy entitlements_admin_write on public.entitlements
  for all to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

-- Vero se il profilo ha il modulo attivo adesso (modulo attivo nel catalogo e
-- periodo in corso).
create or replace function public.profile_has_module(target_profile uuid, module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.entitlements e
    join public.modules m on m.key = e.module_key and m.active
    where e.profile_id = target_profile
      and e.module_key = module
      and e.valid_from <= now()
      and (e.valid_to is null or e.valid_to > now())
  );
$$;

revoke all on function public.profile_has_module(uuid, text) from public;
grant execute on function public.profile_has_module(uuid, text) to anon, authenticated;

insert into public.modules (key, position, monthly_price_cents, names, descriptions) values
  ('no_branding', 10, 300,
   '{"es":"Sin marca","en":"No branding","it":"Senza marchio","de":"Ohne Branding","ru":"Без логотипа"}',
   '{"es":"Quita la marca DonkeyTap de tu pantalla.","en":"Removes the DonkeyTap brand from your screen.","it":"Toglie il marchio DonkeyTap dalla tua schermata.","de":"Entfernt das DonkeyTap-Logo von deinem Bildschirm.","ru":"Убирает логотип DonkeyTap с вашего экрана."}'),
  ('custom_background', 20, 200,
   '{"es":"Fondos premium","en":"Premium backgrounds","it":"Sfondi premium","de":"Premium-Hintergründe","ru":"Премиум-фоны"}',
   '{"es":"Desbloquea los fondos premium de la colección.","en":"Unlocks the premium backgrounds in the collection.","it":"Sblocca gli sfondi premium della raccolta.","de":"Schaltet die Premium-Hintergründe der Sammlung frei.","ru":"Открывает премиум-фоны из коллекции."}');

-- Sfondi premium: ora li sceglie anche il titolare con il modulo
-- custom_background attivo.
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
  if bg.premium and (tg_op = 'INSERT' or not public.profile_has_module(new.id, 'custom_background')) then
    raise exception 'Sfondo riservato a un modulo a pagamento' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Schermata pubblica: aggiunge branding (vero se il marchio va mostrato)
-- ---------------------------------------------------------------------------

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
    -- Marchio DonkeyTap: visibile finché il profilo non ha il modulo
    -- "Senza marchio" attivo oggi.
    'branding', not public.profile_has_module(prof.id, 'no_branding'),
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
