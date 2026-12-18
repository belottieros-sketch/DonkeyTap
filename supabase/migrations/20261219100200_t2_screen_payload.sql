-- T2: schermata pubblica e anteprima dell'editor con gli stessi dati.
-- - screen_payload(profilo): costruisce i dati della schermata; non è
--   richiamabile dai client.
-- - get_public_screen(slug): per i visitatori, solo profili pubblicati
--   (senza più il token delle schermate Ospiti diretti, C2).
-- - get_preview_screen(profilo): per chi modifica il profilo, anche in bozza.
-- Il profilo restituisce anche `logo` (percorso nello Storage, …_t2_logos.sql).

create or replace function public.screen_payload(p_profile uuid)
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
begin
  select * into prof from public.profiles where id = p_profile;
  select * into scr from public.screens where profile_id = p_profile;
  if prof.id is null or scr.id is null then
    return jsonb_build_object('status', 'not_found');
  end if;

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

revoke all on function public.screen_payload(uuid) from public, anon, authenticated;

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

  return public.screen_payload(prof.id);
end;
$$;

revoke all on function public.get_public_screen(text) from public;
grant execute on function public.get_public_screen(text) to anon, authenticated;

-- Anteprima dell'editor: la bozza la vedono solo i membri dell'organizzazione.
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
  return public.screen_payload(p_profile);
end;
$$;

revoke all on function public.get_preview_screen(uuid) from public, anon;
grant execute on function public.get_preview_screen(uuid) to authenticated;
