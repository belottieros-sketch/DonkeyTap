-- Cambio del tipo di pagina (docs/PIANO-TIPO.md, approvato da Eros il
-- 2026-12-24): solo il titolare; icone, stile, indirizzo, QR e statistiche
-- restano. Si aggiungono, nascoste, le schede già complete del nuovo modello
-- (guida della casa) che mancano; la categoria si azzera.

create or replace function public.change_profile_template(p_profile uuid, p_template text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof public.profiles;
  tpl public.templates;
  scr_id uuid;
  lang text;
  next_pos integer;
begin
  select * into prof from public.profiles where id = p_profile for update;
  if prof.id is null or not public.is_org_owner(prof.organization_id) then
    raise exception 'Solo il titolare cambia il tipo della pagina' using errcode = 'insufficient_privilege';
  end if;
  select * into tpl from public.templates where key = p_template and active;
  if tpl.key is null then
    raise exception 'Modello sconosciuto: %', p_template using errcode = 'check_violation';
  end if;
  if prof.template is not distinct from tpl.key and prof.profile_type = tpl.profile_type then
    return;
  end if;

  update public.profiles
     set template = tpl.key, profile_type = tpl.profile_type, category = null, updated_at = now()
   where id = p_profile;

  select s.id into scr_id from public.screens s where s.profile_id = p_profile limit 1;
  lang := prof.default_language;
  select coalesce(max(position) + 1, 0) into next_pos from public.tiles where screen_id = scr_id;

  insert into public.tiles (screen_id, type, label, icon, config, position, visible)
  select scr_id, t ->> 'type', public.pick_language(t -> 'label', lang), t ->> 'icon',
    public.pick_language(t -> 'config', lang), next_pos + (n - 1)::integer, false
  from jsonb_array_elements(coalesce(tpl.definition #> '{screens,0,tiles}', '[]'::jsonb)) with ordinality x (t, n)
  where scr_id is not null
    and jsonb_typeof(t -> 'config') = 'object'
    and public.is_valid_tile_config(t ->> 'type', public.pick_language(t -> 'config', lang))
    and not exists (
      select 1 from public.tiles e where e.screen_id = scr_id and e.icon = t ->> 'icon'
    );
end;
$$;
revoke all on function public.change_profile_template(uuid, text) from public, anon;
grant execute on function public.change_profile_template(uuid, text) to authenticated;
