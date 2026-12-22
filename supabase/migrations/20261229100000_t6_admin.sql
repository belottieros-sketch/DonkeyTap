-- T6: admin con doppio fattore e registro delle azioni (docs/PIANO-T6.md).
--
-- - is_platform_admin() vale solo con la sessione a due fattori (aal2): un
--   admin entrato con il solo codice via email non vede né cambia nulla.
-- - admin_status(): dice alla pagina se chiedere il secondo fattore.
-- - audit_log: ogni azione dell'admin lascia una riga (nessun dato dei visitatori).
-- - Funzioni admin per pagine (verifica, sospensione, fondatore) e moduli.

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from public.user_settings
      where user_id = (select auth.uid()) and platform_role = 'admin'
    )
$$;

-- Ruolo e livello della sessione, per la pagina dell'admin.
create or replace function public.admin_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'admin', exists (
      select 1 from public.user_settings
      where user_id = (select auth.uid()) and platform_role = 'admin'
    ),
    'aal', coalesce((select auth.jwt()) ->> 'aal', 'aal1')
  )
$$;
revoke all on function public.admin_status() from public, anon;
grant execute on function public.admin_status() to authenticated;

-- ---------------------------------------------------------------------------
-- Registro
-- ---------------------------------------------------------------------------

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z_.]{3,60}$'),
  target_type text not null check (target_type ~ '^[a-z_]{2,40}$'),
  target_id text check (target_id is null or length(target_id) <= 80),
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) <= 4000),
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
create policy "audit_log: admin" on public.audit_log
  for select to authenticated using ((select public.is_platform_admin()));

-- Solo dalle funzioni: nessuno scrive o cancella righe del registro.
create or replace function public.admin_log(p_action text, p_target_type text, p_target_id text, p_details jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values ((select auth.uid()), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
$$;
revoke all on function public.admin_log(text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise exception 'Solo l''amministrazione, con il doppio fattore' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke all on function public.require_admin() from public, anon, authenticated;

-- I codici d'invito creati dall'admin finiscono nel registro.
create or replace function public.log_invite_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    perform public.admin_log('invite.create', 'invite_code', new.code, jsonb_build_object('max_uses', new.max_uses));
  end if;
  return new;
end;
$$;
create trigger invite_codes_log after insert on public.invite_codes
  for each row execute function public.log_invite_code();

-- ---------------------------------------------------------------------------
-- Pagine
-- ---------------------------------------------------------------------------

-- Ricerca per nome, slug od organizzazione (vuoto = le ultime modificate).
create or replace function public.admin_search_profiles(p_query text default null, p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := lower(btrim(coalesce(p_query, '')));
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(item order by updated_at desc)
    from (
      select
        p.updated_at,
        jsonb_build_object(
          'id', p.id,
          'slug', p.slug,
          'name', p.name,
          'type', p.profile_type,
          'status', p.status,
          'verified', p.verified,
          'founder', p.founder,
          'organization', o.name,
          'default_language', p.default_language,
          'modules', coalesce((
            select jsonb_agg(distinct e.module_key) from public.entitlements e
            where e.profile_id = p.id and e.valid_from <= now() and (e.valid_to is null or e.valid_to > now())
          ), '[]'::jsonb)
        ) as item
      from public.profiles p
      join public.organizations o on o.id = p.organization_id
      where q = ''
         or p.slug like '%' || q || '%'
         or lower(o.name) like '%' || q || '%'
         or exists (select 1 from jsonb_each_text(p.name) n where lower(n.value) like '%' || q || '%')
      order by p.updated_at desc
      limit least(greatest(coalesce(p_limit, 50), 1), 200)
    ) found
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_search_profiles(text, integer) from public, anon;
grant execute on function public.admin_search_profiles(text, integer) to authenticated;

-- Verifica, fondatore e stato (anche sospensione e riattivazione).
create or replace function public.admin_update_profile(
  p_profile uuid,
  p_verified boolean default null,
  p_founder boolean default null,
  p_status text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  before public.profiles;
begin
  perform public.require_admin();
  select * into before from public.profiles where id = p_profile for update;
  if before.id is null then
    raise exception 'Pagina non trovata' using errcode = 'no_data_found';
  end if;
  if p_status is not null and p_status not in ('draft', 'published', 'suspended') then
    raise exception 'Stato non valido' using errcode = 'check_violation';
  end if;
  update public.profiles set
    verified = coalesce(p_verified, verified),
    founder = coalesce(p_founder, founder),
    status = coalesce(p_status, status)
  where id = p_profile;
  perform public.admin_log('profile.update', 'profile', p_profile::text, jsonb_strip_nulls(jsonb_build_object(
    'verified', p_verified, 'founder', p_founder, 'status', p_status, 'status_before', before.status)));
end;
$$;
revoke all on function public.admin_update_profile(uuid, boolean, boolean, text) from public, anon;
grant execute on function public.admin_update_profile(uuid, boolean, boolean, text) to authenticated;

-- Accende o spegne un modulo per una pagina (regalo o prezzo concordato).
create or replace function public.admin_set_module(p_profile uuid, p_module text, p_on boolean, p_until timestamptz default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.modules where key = p_module) then
    raise exception 'Modulo sconosciuto' using errcode = 'check_violation';
  end if;
  -- Chiude i periodi aperti (lo storico resta).
  update public.entitlements set valid_to = now()
  where profile_id = p_profile and module_key = p_module
    and valid_from < now() and (valid_to is null or valid_to > now());
  delete from public.entitlements
  where profile_id = p_profile and module_key = p_module and valid_from >= now();
  if p_on then
    insert into public.entitlements (profile_id, module_key, origin, valid_to)
    values (p_profile, p_module, 'admin', p_until);
  end if;
  perform public.admin_log(case when p_on then 'module.on' else 'module.off' end, 'profile', p_profile::text,
    jsonb_strip_nulls(jsonb_build_object('module', p_module, 'until', p_until)));
end;
$$;
revoke all on function public.admin_set_module(uuid, text, boolean, timestamptz) from public, anon;
grant execute on function public.admin_set_module(uuid, text, boolean, timestamptz) to authenticated;
