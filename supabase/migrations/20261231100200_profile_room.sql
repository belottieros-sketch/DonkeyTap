-- Limite di pagine (docs/PIANO-REGISTRAZIONE.md, decisione di Eros del
-- 2026-12-24): chi ha raggiunto il limite non vede il modulo di una nuova
-- pagina, ma un messaggio (piano Pro in arrivo, oppure scrivici) con l'email
-- di contatto scelta dall'admin. L'email sta nei dati, non nel codice.

alter table public.platform_settings drop constraint platform_settings_key_check;
alter table public.platform_settings add constraint platform_settings_key_check check (key in (
  'open_signup', 'open_profile_limit', 'open_signups_per_network_day', 'open_signups_per_hour', 'contact_email'
));

insert into public.platform_settings (key, value) values ('contact_email', '""')
on conflict (key) do nothing;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_key = 'open_signup' then
    if jsonb_typeof(p_value) <> 'boolean' then
      raise exception 'Valore non valido' using errcode = 'check_violation';
    end if;
  elsif p_key in ('open_profile_limit', 'open_signups_per_network_day', 'open_signups_per_hour') then
    if jsonb_typeof(p_value) <> 'number' or (p_value)::numeric <> trunc((p_value)::numeric)
       or (p_value)::integer not between 0 and 1000 then
      raise exception 'Valore non valido' using errcode = 'check_violation';
    end if;
  elsif p_key = 'contact_email' then
    if jsonb_typeof(p_value) <> 'string'
       or not (p_value #>> '{}' = '' or (p_value #>> '{}') ~ '^[^@\s<>"]{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,24}$') then
      raise exception 'Valore non valido' using errcode = 'check_violation';
    end if;
  else
    raise exception 'Impostazione sconosciuta' using errcode = 'check_violation';
  end if;
  update public.platform_settings set value = p_value, updated_at = now() where key = p_key;
  perform public.admin_log('setting.update', 'setting', p_key, jsonb_build_object('value', p_value));
end;
$$;
revoke all on function public.admin_set_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb) to authenticated;

-- Per i membri: si può aggiungere una pagina all'organizzazione? E a chi scrivere.
create or replace function public.profile_room(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  lim integer;
  used integer;
begin
  if not public.is_org_member(p_org) then
    return null;
  end if;
  select o.profile_limit into lim from public.organizations o where o.id = p_org;
  select count(*) into used from public.profiles p where p.organization_id = p_org;
  return jsonb_build_object(
    'can_add', lim is null or used < lim,
    'used', used,
    'limit', lim,
    'contact_email', nullif(public.platform_setting('contact_email') #>> '{}', '')
  );
end;
$$;
revoke all on function public.profile_room(uuid) from public, anon;
grant execute on function public.profile_room(uuid) to authenticated;
