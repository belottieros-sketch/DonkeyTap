-- T6: segnalatori e agenti, attribuzione dei clienti (docs/PIANO-T6.md).
--
-- - partner_kinds: tipi di partner con percentuale e durata (dati, mai codice).
--   I compensi si calcolano con i pagamenti (Fase 2).
-- - partners: un codice permanente per persona; li crea solo l'admin (P2).
-- - referrals: una sola attribuzione per organizzazione, la prima vale.
-- - Il codice di un partner vale anche come codice d'invito (P1).

create table public.partner_kinds (
  kind text primary key check (kind ~ '^[a-z_]{2,30}$'),
  name jsonb not null check (public.is_localized_text(name, 60) and name ? 'es'),
  percent numeric(5, 2) not null check (percent between 0 and 100),
  months integer check (months is null or months between 1 and 120),
  recurring boolean not null,
  can_create_gifts boolean not null default false
);

insert into public.partner_kinds (kind, name, percent, months, recurring, can_create_gifts) values
  ('referrer',
   '{"es":"Colaborador","en":"Referrer","it":"Segnalatore","de":"Empfehlungsgeber","ru":"Рекомендатель"}',
   10, 12, false, false),
  ('agent',
   '{"es":"Agente","en":"Agent","it":"Agente","de":"Agent","ru":"Агент"}',
   10, null, true, true);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  kind text not null references public.partner_kinds (kind),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger partners_updated_at before update on public.partners
  for each row execute function public.set_updated_at();

-- Il codice non cambia mai: è stampato sui biglietti e nei link condivisi.
create or replace function public.keep_partner_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.code <> old.code then
    raise exception 'Il codice di un partner non cambia' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger partners_keep_code before update on public.partners
  for each row execute function public.keep_partner_code();

create table public.referrals (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  partner_id uuid references public.partners (id) on delete set null,
  -- Tipo del partner al momento dell'attribuzione: un passaggio da segnalatore
  -- ad agente vale per i clienti successivi.
  partner_kind text not null references public.partner_kinds (kind),
  source text not null check (source in ('code', 'link', 'gift')),
  created_at timestamptz not null default now()
);
create index referrals_partner_idx on public.referrals (partner_id, created_at desc);

-- Codice leggibile di 8 caratteri, senza 0/O e 1/I.
create or replace function public.new_partner_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  result text;
begin
  loop
    bytes := extensions.gen_random_bytes(8);
    result := '';
    for i in 0..7 loop
      result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.partners where code = result);
  end loop;
  return result;
end;
$$;

-- Partner attivo con quel codice (spazi e minuscole ammessi).
create or replace function public.active_partner(p_code text)
returns public.partners
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.partners
  where code = upper(replace(btrim(coalesce(p_code, '')), ' ', '')) and active
$$;
revoke all on function public.active_partner(text) from public, anon, authenticated;

-- Vero se il codice vale come invito: codice d'invito o codice di un partner (P1).
create or replace function public.invite_code_valid(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.invite_codes
    where code = upper(btrim(coalesce(p_code, '')))
      and (expires_at is null or expires_at > now())
      and used_count < max_uses
  ) or (public.active_partner(p_code)).id is not null
$$;

-- Vero se il codice di un partner vale (link /crea?ref=…).
create or replace function public.partner_code_valid(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (public.active_partner(p_code)).id is not null
$$;
revoke all on function public.partner_code_valid(text) from public;
grant execute on function public.partner_code_valid(text) to anon, authenticated;

-- Registra l'attribuzione, se non c'è già e se il partner non è chi crea.
create or replace function public.attribute_organization(p_org uuid, p_partner public.partners, p_source text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.referrals (organization_id, partner_id, partner_kind, source)
  select p_org, p_partner.id, p_partner.kind, p_source
  where p_partner.id is not null and p_partner.user_id is distinct from (select auth.uid())
  on conflict (organization_id) do nothing;
$$;
revoke all on function public.attribute_organization(uuid, public.partners, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Prima organizzazione: invito o codice di un partner, più il codice del link
-- ---------------------------------------------------------------------------

drop function public.start_organization(text, text, integer, text, text, text);

create or replace function public.start_organization(
  p_invite text,
  p_name text,
  p_contract_version integer,
  p_country text default 'ES',
  p_timezone text default 'Atlantic/Canary',
  p_currency text default 'EUR',
  p_ref text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  invite public.invite_codes;
  code_partner public.partners;
  link_partner public.partners;
  new_id uuid;
begin
  if uid is null then
    raise exception 'Accesso richiesto' using errcode = 'insufficient_privilege';
  end if;

  if (
    select count(*) from public.invite_attempts
    where user_id = uid and attempted_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'Troppi tentativi: riprova tra un''ora' using errcode = 'P0429';
  end if;

  if p_contract_version is distinct from public.current_legal_version('owner_contract') then
    raise exception 'Il contratto va accettato nella versione in vigore'
      using errcode = 'check_violation';
  end if;

  select * into invite from public.invite_codes
  where code = upper(btrim(coalesce(p_invite, '')))
    and (expires_at is null or expires_at > now())
    and used_count < max_uses
  for update;

  if invite.code is null then
    code_partner := public.active_partner(p_invite);
    if code_partner.id is null then
      insert into public.invite_attempts (user_id) values (uid);
      return null;
    end if;
  else
    update public.invite_codes set used_count = used_count + 1 where code = invite.code;
  end if;

  insert into public.organizations (name, country, timezone, currency)
  values (btrim(p_name), p_country, p_timezone, p_currency)
  returning id into new_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_id, uid, 'owner');

  if invite.code is not null then
    insert into public.invite_redemptions (code, user_id, organization_id)
    values (invite.code, uid, new_id);
  end if;

  insert into public.consents (user_id, document_key, document_version)
  values (uid, 'owner_contract', p_contract_version)
  on conflict (user_id, document_key, document_version) do nothing;

  -- Vale il primo codice valido: quello scritto come invito, poi quello del link.
  if code_partner.id is not null then
    perform public.attribute_organization(new_id, code_partner, 'code');
  else
    link_partner := public.active_partner(p_ref);
    perform public.attribute_organization(new_id, link_partner, 'link');
  end if;

  return new_id;
end;
$$;

revoke all on function public.start_organization(text, text, integer, text, text, text, text) from public, anon;
grant execute on function public.start_organization(text, text, integer, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Area del partner e admin
-- ---------------------------------------------------------------------------

-- Il partner vede il suo codice e i clienti portati: nome e data, nient'altro.
create or replace function public.my_partner()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'kind', p.kind,
    'code', p.code,
    'active', p.active,
    'can_create_gifts', k.can_create_gifts and p.active,
    'clients', coalesce((
      select jsonb_agg(jsonb_build_object('name', o.name, 'source', r.source, 'created_at', r.created_at)
        order by r.created_at desc)
      from public.referrals r join public.organizations o on o.id = r.organization_id
      where r.partner_id = p.id
    ), '[]'::jsonb)
  )
  from public.partners p join public.partner_kinds k on k.kind = p.kind
  where p.user_id = (select auth.uid())
$$;
revoke all on function public.my_partner() from public, anon;
grant execute on function public.my_partner() to authenticated;

-- Crea o cambia un partner a partire dall'email di un account esistente.
create or replace function public.admin_set_partner(p_email text, p_kind text, p_active boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
  prow public.partners;
begin
  perform public.require_admin();
  if not exists (select 1 from public.partner_kinds where kind = p_kind) then
    raise exception 'Tipo di partner sconosciuto' using errcode = 'check_violation';
  end if;
  select id into target from auth.users where lower(email) = lower(btrim(coalesce(p_email, '')));
  if target is null then
    return jsonb_build_object('status', 'user_not_found');
  end if;
  insert into public.partners (user_id, kind, code, active, created_by)
  values (target, p_kind, public.new_partner_code(), coalesce(p_active, true), (select auth.uid()))
  on conflict (user_id) do update set kind = excluded.kind, active = excluded.active
  returning * into prow;
  perform public.admin_log('partner.set', 'partner', prow.id::text,
    jsonb_build_object('kind', prow.kind, 'active', prow.active));
  return jsonb_build_object('status', 'ok', 'id', prow.id, 'code', prow.code);
end;
$$;
revoke all on function public.admin_set_partner(text, text, boolean) from public, anon;
grant execute on function public.admin_set_partner(text, text, boolean) to authenticated;

create or replace function public.admin_list_partners()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'email', u.email, 'kind', p.kind, 'code', p.code, 'active', p.active,
      'created_at', p.created_at,
      'clients', (select count(*) from public.referrals r where r.partner_id = p.id)
    ) order by p.created_at desc)
    from public.partners p join auth.users u on u.id = p.user_id
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_partners() from public, anon;
grant execute on function public.admin_list_partners() to authenticated;

-- Attribuzioni, per il riepilogo da esportare (pagamenti fuori dal sistema).
create or replace function public.admin_list_referrals(p_limit integer default 200)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(item order by created_at desc)
    from (
      select r.created_at, jsonb_build_object(
        'organization', o.name, 'organization_id', o.id, 'partner_code', p.code, 'partner_email', u.email,
        'partner_kind', r.partner_kind, 'source', r.source, 'created_at', r.created_at
      ) as item
      from public.referrals r
      join public.organizations o on o.id = r.organization_id
      left join public.partners p on p.id = r.partner_id
      left join auth.users u on u.id = p.user_id
      order by r.created_at desc
      limit least(greatest(coalesce(p_limit, 200), 1), 2000)
    ) found
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_referrals(integer) from public, anon;
grant execute on function public.admin_list_referrals(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.partner_kinds enable row level security;
alter table public.partners enable row level security;
alter table public.referrals enable row level security;
revoke all on public.partner_kinds, public.partners, public.referrals from anon, authenticated;

grant select on public.partner_kinds to anon, authenticated;
grant update (name, percent, months, recurring, can_create_gifts) on public.partner_kinds to authenticated;
create policy "partner_kinds: lettura" on public.partner_kinds
  for select to anon, authenticated using (true);
create policy "partner_kinds: admin" on public.partner_kinds
  for update to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

grant select on public.partners to authenticated;
create policy "partners: proprio o admin" on public.partners
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_platform_admin()));

grant select on public.referrals to authenticated;
create policy "referrals: admin" on public.referrals
  for select to authenticated using ((select public.is_platform_admin()));
