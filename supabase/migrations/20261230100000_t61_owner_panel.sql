-- T6.1 «Modalità titolare» (docs/PIANO-T6.1.md): sulla schermata pubblica il
-- titolare e i collaboratori vedono un tasto in più nella barra, con
-- «Per iniziare» (cose da completare) e i numeri degli ultimi 7 giorni.
-- Ai visitatori non cambia nulla: owner_panel risponde null a chi non è membro.

-- Primo download di un QR (voce «QR scaricato» di Per iniziare).
alter table public.qr_codes add column downloaded_at timestamptz;

create or replace function public.mark_qr_downloaded(p_qr uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.qr_codes q set downloaded_at = now()
  where q.id = p_qr and q.downloaded_at is null and public.can_edit_profile(q.profile_id)
$$;
revoke all on function public.mark_qr_downloaded(uuid) from public, anon;
grant execute on function public.mark_qr_downloaded(uuid) to authenticated;

-- Pannello del titolare per lo slug: null se chi chiede non è membro.
create or replace function public.owner_panel(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  tz text;
  since date;
  visible_tiles integer;
  third jsonb;
begin
  select * into p from public.profiles where slug = p_slug;
  if p.id is null or not public.can_edit_profile(p.id) then
    return null;
  end if;
  select o.timezone into tz from public.organizations o where o.id = p.organization_id;
  since := (now() at time zone coalesce(tz, 'UTC'))::date - 6;

  select count(*) into visible_tiles
  from public.tiles t join public.screens s on s.id = t.screen_id
  where s.profile_id = p.id and t.visible;

  -- Terza voce secondo il tipo: Wi-Fi per le case, link per le persone, orari per gli altri.
  third := case
    when p.profile_type = 'rental' then jsonb_build_object('key', 'wifi', 'done', exists (
      select 1 from public.tiles t join public.screens s on s.id = t.screen_id
      where s.profile_id = p.id and t.type = 'wifi'))
    when p.profile_type = 'person' then jsonb_build_object('key', 'links', 'done', exists (
      select 1 from public.tiles t join public.screens s on s.id = t.screen_id
      where s.profile_id = p.id and t.type = 'link' and t.visible))
    else jsonb_build_object('key', 'hours', 'done', p.opening_hours is not null or exists (
      select 1 from public.tiles t join public.screens s on s.id = t.screen_id,
        jsonb_array_elements(case when jsonb_typeof(t.config -> 'blocks') = 'array' then t.config -> 'blocks' else '[]'::jsonb end) b
      where s.profile_id = p.id and b ->> 'type' in ('hours', 'weekly')))
  end;

  return jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'default_language', p.default_language,
    'logo_path', p.logo_path,
    'status', p.status,
    'checklist', jsonb_build_array(
      jsonb_build_object('key', 'logo', 'done', p.logo_path is not null),
      jsonb_build_object('key', 'tagline', 'done', exists (
        select 1 from jsonb_each_text(p.tagline) x where length(trim(x.value)) > 0)),
      jsonb_build_object('key', 'tiles', 'done', visible_tiles >= 4),
      jsonb_build_object('key', 'bar', 'done', exists (
        select 1 from public.tiles t join public.screens s on s.id = t.screen_id
        where s.profile_id = p.id and t.in_action_bar and t.visible)),
      third,
      jsonb_build_object('key', 'published', 'done', p.status = 'published'),
      jsonb_build_object('key', 'qr', 'done', exists (
        select 1 from public.qr_codes q where q.profile_id = p.id and q.downloaded_at is not null)),
      jsonb_build_object('key', 'scan', 'done', exists (
        select 1 from public.events e where e.profile_id = p.id and e.kind = 'scan' and e.count > 0))
    ),
    'week', jsonb_build_object(
      'scan', coalesce((select sum(e.count) from public.events e
        where e.profile_id = p.id and e.day >= since and e.kind = 'scan'), 0),
      'taps', coalesce((select sum(e.count) from public.events e
        where e.profile_id = p.id and e.day >= since and e.kind not in ('scan', 'save_account')), 0)
    )
  );
end;
$$;
revoke all on function public.owner_panel(text) from public, anon;
grant execute on function public.owner_panel(text) to authenticated;
