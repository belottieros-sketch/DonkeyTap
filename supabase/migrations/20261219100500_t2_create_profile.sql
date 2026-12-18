-- T2: nuova pagina dal telefono, partendo da un modello.
-- - slug_available(slug): vero se lo slug è libero (anche nello storico degli
--   ultimi 12 mesi); le regole RLS nasconderebbero i profili degli altri.
-- - create_profile(): profilo in bozza con la sua schermata, tipo, tema e
--   sfondo del modello. Le icone del modello non si creano vuote (link e
--   contatti richiedono un valore): l'editor le propone come suggerimenti.

create or replace function public.slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_slug ~ '^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$'
    and not exists (select 1 from public.profiles where slug = p_slug)
    and not exists (
      select 1 from public.slug_history
      where old_slug = p_slug and changed_at > now() - interval '12 months'
    )
$$;

revoke all on function public.slug_available(text) from public, anon;
grant execute on function public.slug_available(text) to authenticated;

create or replace function public.create_profile(
  p_org uuid,
  p_template text,
  p_name text,
  p_slug text,
  p_language text default 'es'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  tpl public.templates;
  lang text := coalesce(p_language, 'es');
  new_id uuid;
  bg text;
begin
  if not public.is_org_member(p_org) then
    raise exception 'Non fai parte di questa organizzazione' using errcode = 'insufficient_privilege';
  end if;
  select * into tpl from public.templates where key = p_template and active;
  if tpl.key is null then
    raise exception 'Modello sconosciuto: %', p_template using errcode = 'check_violation';
  end if;
  if not (lang = any (public.supported_languages())) then
    lang := 'es';
  end if;

  bg := tpl.definition ->> 'background';
  if bg is not null and not exists (
    select 1 from public.backgrounds where key = bg and active and not premium
  ) then
    bg := null;
  end if;

  insert into public.profiles (
    organization_id, profile_type, template, slug, status, theme,
    default_language, languages, name
  ) values (
    p_org, tpl.profile_type, tpl.key, lower(btrim(p_slug)), 'draft', tpl.theme,
    lang, array[lang], jsonb_build_object(lang, btrim(p_name))
  )
  returning id into new_id;

  if bg is not null then
    update public.profiles set background = bg where id = new_id;
  end if;

  insert into public.screens (profile_id, name)
  values (new_id, coalesce(tpl.definition #>> '{screens,0,name}', 'Principal'));

  return new_id;
end;
$$;

revoke all on function public.create_profile(uuid, text, text, text, text) from public, anon;
grant execute on function public.create_profile(uuid, text, text, text, text) to authenticated;
