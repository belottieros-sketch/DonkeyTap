-- T0: organizzazioni, membri, impostazioni utente, controllo di salute.
-- Schema confermato in docs/PROPOSTA-T0.md (sezione 4). RLS attivo su ogni tabella.

-- ---------------------------------------------------------------------------
-- Funzioni di servizio
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Controllo di salute: usato dalla pagina di prova e da /api/health.
create or replace function public.health()
returns text
language sql
stable
set search_path = ''
as $$ select 'ok'::text $$;

grant execute on function public.health() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Impostazioni utente (la tabella `users` della SPEC)
-- ---------------------------------------------------------------------------

create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ui_language text not null default 'es'
    check (ui_language in ('es', 'en', 'it', 'de', 'ru')),
  platform_role text not null default 'user'
    check (platform_role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.user_settings.platform_role is
  'Ruolo sulla piattaforma. Modificabile solo dal server (chiave segreta), mai dal titolare.';

create trigger user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Una riga per ogni nuovo utente.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_settings (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_settings
    where user_id = (select auth.uid()) and platform_role = 'admin'
  )
$$;

-- ---------------------------------------------------------------------------
-- Organizzazioni
-- ---------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- Valori predefiniti ammessi dalla specifica; si cambiano per organizzazione.
  country text not null default 'ES' check (country ~ '^[A-Z]{2}$'),
  timezone text not null default 'Atlantic/Canary',
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

create or replace function public.validate_organization_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Fuso orario non valido: %', new.timezone
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger organizations_validate_timezone
  before insert or update of timezone on public.organizations
  for each row execute function public.validate_organization_timezone();

-- ---------------------------------------------------------------------------
-- Membri delle organizzazioni
-- ---------------------------------------------------------------------------

create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index organization_members_user_idx on public.organization_members (user_id);

-- Funzioni usate dalle regole RLS. security definer evita la ricorsione
-- delle regole su organization_members.
create or replace function public.is_org_member(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = (select auth.uid())
  )
$$;

create or replace function public.is_org_owner(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = (select auth.uid()) and role = 'owner'
  )
$$;

-- Ogni organizzazione deve sempre avere almeno un titolare.
create or replace function public.keep_one_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'owner'
     and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from public.organizations where id = old.organization_id)
     and not exists (
       select 1 from public.organization_members
       where organization_id = old.organization_id
         and role = 'owner'
         and user_id <> old.user_id
     ) then
    raise exception 'Un''organizzazione deve avere almeno un titolare'
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger organization_members_keep_one_owner
  before update or delete on public.organization_members
  for each row execute function public.keep_one_owner();

-- Crea un'organizzazione e rende titolare chi la crea, in un solo passaggio.
create or replace function public.create_organization(
  org_name text,
  org_country text default 'ES',
  org_timezone text default 'Atlantic/Canary',
  org_currency text default 'EUR'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  new_id uuid;
begin
  if uid is null then
    raise exception 'Accesso richiesto' using errcode = 'insufficient_privilege';
  end if;

  insert into public.organizations (name, country, timezone, currency)
  values (org_name, org_country, org_timezone, org_currency)
  returning id into new_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_id, uid, 'owner');

  return new_id;
end;
$$;

revoke execute on function public.create_organization(text, text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Permessi e RLS
-- ---------------------------------------------------------------------------

alter table public.user_settings enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

-- I visitatori non leggono nessuna di queste tabelle.
revoke all on public.user_settings, public.organizations, public.organization_members from anon;

-- user_settings: ognuno legge le proprie; può cambiare solo la lingua.
revoke all on public.user_settings from authenticated;
grant select on public.user_settings to authenticated;
grant update (ui_language) on public.user_settings to authenticated;

create policy "user_settings: lettura propria"
  on public.user_settings for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_platform_admin()));

create policy "user_settings: modifica propria"
  on public.user_settings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- organizations: si crea solo tramite create_organization().
revoke all on public.organizations from authenticated;
grant select on public.organizations to authenticated;
grant update (name, country, timezone, currency) on public.organizations to authenticated;

create policy "organizations: lettura dei membri"
  on public.organizations for select to authenticated
  using ((select public.is_org_member(id)) or (select public.is_platform_admin()));

create policy "organizations: modifica del titolare"
  on public.organizations for update to authenticated
  using ((select public.is_org_owner(id)))
  with check ((select public.is_org_owner(id)));

-- organization_members: i membri vedono i colleghi; solo il titolare gestisce.
revoke all on public.organization_members from authenticated;
grant select, insert, delete on public.organization_members to authenticated;
grant update (role) on public.organization_members to authenticated;

create policy "organization_members: lettura dei membri"
  on public.organization_members for select to authenticated
  using ((select public.is_org_member(organization_id)) or (select public.is_platform_admin()));

create policy "organization_members: aggiunta dal titolare"
  on public.organization_members for insert to authenticated
  with check ((select public.is_org_owner(organization_id)));

create policy "organization_members: modifica dal titolare"
  on public.organization_members for update to authenticated
  using ((select public.is_org_owner(organization_id)))
  with check ((select public.is_org_owner(organization_id)));

create policy "organization_members: rimozione dal titolare o uscita"
  on public.organization_members for delete to authenticated
  using ((select public.is_org_owner(organization_id)) or user_id = (select auth.uid()));
