-- T6: bozze regalo (docs/PIANO-T6.md, SPEC "Bozze regalo").
--
-- Un agente (o l'admin) prepara le pagine di un locale in un'organizzazione
-- "in regalo" e riceve un codice di riscatto da lasciare al titolare.
-- - Il codice si vede una volta sola: nel database c'è solo l'hash.
-- - Scade dopo 60 giorni; chi l'ha creata o l'admin può farne uno nuovo (P3).
-- - Finché non è riscattata, nessuna pagina si pubblica, nemmeno dall'admin (P3).
-- - Al riscatto il titolare diventa owner, l'agente esce (P4) e
--   l'attribuzione resta registrata in referrals.

create table public.gift_drafts (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references auth.users (id) on delete set null,
  partner_id uuid references public.partners (id) on delete set null,
  expires_at timestamptz not null,
  redeemed_by uuid references auth.users (id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);
create index gift_drafts_creator_idx on public.gift_drafts (created_by, created_at desc);

create or replace function public.gift_code_hash(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(convert_to(upper(replace(btrim(coalesce(p_code, '')), ' ', '')), 'UTF8'), 'sha256'), 'hex')
$$;
revoke all on function public.gift_code_hash(text) from public, anon, authenticated;

-- Vero se l'organizzazione è una bozza regalo non ancora riscattata.
create or replace function public.is_pending_gift(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.gift_drafts where organization_id = p_org and redeemed_at is null)
$$;
grant execute on function public.is_pending_gift(uuid) to authenticated;

-- Nessuna pubblicazione prima del riscatto.
create or replace function public.guard_gift_publish()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published')
     and public.is_pending_gift(new.organization_id) then
    raise exception 'Una bozza regalo si pubblica solo dopo il riscatto del titolare'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_gift_publish before insert or update of status on public.profiles
  for each row execute function public.guard_gift_publish();

-- Chi può preparare bozze: admin con doppio fattore o agente attivo.
create or replace function public.gift_partner_of_caller()
returns public.partners
language sql
stable
security definer
set search_path = ''
as $$
  select p.* from public.partners p join public.partner_kinds k on k.kind = p.kind
  where p.user_id = (select auth.uid()) and p.active and k.can_create_gifts
$$;
revoke all on function public.gift_partner_of_caller() from public, anon, authenticated;

-- Crea la bozza: organizzazione nuova, chi la prepara come collaboratore.
-- Restituisce l'id e il codice in chiaro (l'unica volta in cui si vede).
create or replace function public.create_gift_draft(
  p_name text,
  p_partner uuid default null,
  p_country text default 'ES',
  p_timezone text default 'Atlantic/Canary',
  p_currency text default 'EUR'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  me public.partners := public.gift_partner_of_caller();
  is_admin boolean := public.is_platform_admin();
  attributed uuid;
  new_org uuid;
  code text;
begin
  if uid is null or (me.id is null and not is_admin) then
    raise exception 'Solo gli agenti e l''amministrazione preparano bozze regalo'
      using errcode = 'insufficient_privilege';
  end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 120 then
    raise exception 'Nome non valido' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.gift_drafts where created_by = uid and created_at > now() - interval '1 day') >= 50 then
    raise exception 'Troppe bozze oggi: riprova domani' using errcode = 'P0429';
  end if;

  -- L'admin può attribuire la bozza a un agente; l'agente la attribuisce a sé.
  if is_admin and p_partner is not null then
    select id into attributed from public.partners where id = p_partner and active;
  else
    attributed := me.id;
  end if;

  insert into public.organizations (name, country, timezone, currency)
  values (btrim(p_name), p_country, p_timezone, p_currency)
  returning id into new_org;
  insert into public.organization_members (organization_id, user_id, role)
  values (new_org, uid, 'editor');

  loop
    code := public.new_invite_code();
    exit when not exists (select 1 from public.gift_drafts where code_hash = public.gift_code_hash(code));
  end loop;
  insert into public.gift_drafts (organization_id, code_hash, created_by, partner_id, expires_at)
  values (new_org, public.gift_code_hash(code), uid, attributed, now() + interval '60 days');

  if is_admin then
    perform public.admin_log('gift.create', 'organization', new_org::text,
      jsonb_strip_nulls(jsonb_build_object('partner', attributed)));
  end if;
  return jsonb_build_object('organization_id', new_org, 'code', code);
end;
$$;
revoke all on function public.create_gift_draft(text, uuid, text, text, text) from public, anon;
grant execute on function public.create_gift_draft(text, uuid, text, text, text) to authenticated;

-- Codice nuovo (perso o scaduto): altri 60 giorni. Il vecchio non vale più.
create or replace function public.renew_gift_code(p_org uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  gift public.gift_drafts;
  code text;
begin
  select * into gift from public.gift_drafts where organization_id = p_org for update;
  if gift.organization_id is null or gift.redeemed_at is not null
     or (gift.created_by is distinct from (select auth.uid()) and not public.is_platform_admin()) then
    raise exception 'Bozza non trovata' using errcode = 'insufficient_privilege';
  end if;
  loop
    code := public.new_invite_code();
    exit when not exists (select 1 from public.gift_drafts where code_hash = public.gift_code_hash(code));
  end loop;
  update public.gift_drafts set code_hash = public.gift_code_hash(code), expires_at = now() + interval '60 days'
  where organization_id = p_org;
  if public.is_platform_admin() then
    perform public.admin_log('gift.renew', 'organization', p_org::text);
  end if;
  return code;
end;
$$;
revoke all on function public.renew_gift_code(uuid) from public, anon;
grant execute on function public.renew_gift_code(uuid) to authenticated;

-- Cancella una bozza non riscattata (con le sue pagine).
create or replace function public.delete_gift_draft(p_org uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  gift public.gift_drafts;
begin
  select * into gift from public.gift_drafts where organization_id = p_org;
  if gift.organization_id is null or gift.redeemed_at is not null
     or (gift.created_by is distinct from (select auth.uid()) and not public.is_platform_admin()) then
    raise exception 'Bozza non trovata' using errcode = 'insufficient_privilege';
  end if;
  delete from public.organizations where id = p_org;
  if public.is_platform_admin() then
    perform public.admin_log('gift.delete', 'organization', p_org::text);
  end if;
end;
$$;
revoke all on function public.delete_gift_draft(uuid) from public, anon;
grant execute on function public.delete_gift_draft(uuid) to authenticated;

-- Cosa contiene una bozza: per la pagina di riscatto. Chi ha il codice (60 bit
-- casuali, non si indovina) vede nome e pagine, senza altri dati.
create or replace function public.get_gift_draft(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  gift public.gift_drafts;
begin
  select * into gift from public.gift_drafts where code_hash = public.gift_code_hash(p_code);
  if gift.organization_id is null then
    return jsonb_build_object('status', 'not_found');
  end if;
  if gift.redeemed_at is not null then
    return jsonb_build_object('status', 'redeemed');
  end if;
  if gift.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  return jsonb_build_object(
    'status', 'ok',
    'organization', (select name from public.organizations where id = gift.organization_id),
    'expires_at', gift.expires_at,
    'profiles', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'type', p.profile_type,
        'default_language', p.default_language, 'logo_path', p.logo_path) order by p.created_at)
      from public.profiles p where p.organization_id = gift.organization_id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_gift_draft(text) from public;
grant execute on function public.get_gift_draft(text) to anon, authenticated;

-- Riscatto: chi ha il codice diventa titolare (con il contratto in vigore).
create or replace function public.redeem_gift_draft(p_code text, p_contract_version integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  gift public.gift_drafts;
  agent public.partners;
begin
  if uid is null then
    return jsonb_build_object('status', 'unauthenticated');
  end if;
  if (
    select count(*) from public.invite_attempts
    where user_id = uid and attempted_at > now() - interval '1 hour'
  ) >= 10 then
    return jsonb_build_object('status', 'wait');
  end if;
  if p_contract_version is distinct from public.current_legal_version('owner_contract') then
    return jsonb_build_object('status', 'contract');
  end if;

  select * into gift from public.gift_drafts where code_hash = public.gift_code_hash(p_code) for update;
  if gift.organization_id is null then
    insert into public.invite_attempts (user_id) values (uid);
    return jsonb_build_object('status', 'not_found');
  end if;
  if gift.redeemed_at is not null then
    return jsonb_build_object('status', 'redeemed');
  end if;
  if gift.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  if gift.created_by = uid or exists (
    select 1 from public.organization_members where organization_id = gift.organization_id and user_id = uid
  ) then
    return jsonb_build_object('status', 'own');
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (gift.organization_id, uid, 'owner');
  -- Chi ha preparato la bozza esce: i dati sono del titolare (P4).
  delete from public.organization_members
  where organization_id = gift.organization_id and user_id <> uid;

  update public.gift_drafts set redeemed_by = uid, redeemed_at = now()
  where organization_id = gift.organization_id;

  insert into public.consents (user_id, document_key, document_version)
  values (uid, 'owner_contract', p_contract_version)
  on conflict (user_id, document_key, document_version) do nothing;

  select * into agent from public.partners where id = gift.partner_id;
  if agent.id is not null then
    insert into public.referrals (organization_id, partner_id, partner_kind, source)
    values (gift.organization_id, agent.id, agent.kind, 'gift')
    on conflict (organization_id) do nothing;
  end if;

  return jsonb_build_object('status', 'ok', 'organization_id', gift.organization_id);
end;
$$;
revoke all on function public.redeem_gift_draft(text, integer) from public, anon;
grant execute on function public.redeem_gift_draft(text, integer) to authenticated;

-- Le bozze preparate da chi chiama, con lo stato.
create or replace function public.my_gift_drafts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'organization_id', g.organization_id,
    'name', o.name,
    'status', case when g.redeemed_at is not null then 'redeemed' when g.expires_at <= now() then 'expired' else 'pending' end,
    'expires_at', g.expires_at,
    'redeemed_at', g.redeemed_at,
    'created_at', g.created_at,
    'profiles', (select count(*) from public.profiles p where p.organization_id = g.organization_id)
  ) order by g.created_at desc), '[]'::jsonb)
  from public.gift_drafts g join public.organizations o on o.id = g.organization_id
  where g.created_by = (select auth.uid())
$$;
revoke all on function public.my_gift_drafts() from public, anon;
grant execute on function public.my_gift_drafts() to authenticated;

create or replace function public.admin_list_gift_drafts()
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
      'organization_id', g.organization_id,
      'name', o.name,
      'status', case when g.redeemed_at is not null then 'redeemed' when g.expires_at <= now() then 'expired' else 'pending' end,
      'expires_at', g.expires_at,
      'redeemed_at', g.redeemed_at,
      'created_at', g.created_at,
      'creator_email', cu.email,
      'partner_code', p.code
    ) order by g.created_at desc)
    from public.gift_drafts g
    join public.organizations o on o.id = g.organization_id
    left join auth.users cu on cu.id = g.created_by
    left join public.partners p on p.id = g.partner_id
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_list_gift_drafts() from public, anon;
grant execute on function public.admin_list_gift_drafts() to authenticated;

alter table public.gift_drafts enable row level security;
revoke all on public.gift_drafts from anon, authenticated;
grant select on public.gift_drafts to authenticated;
create policy "gift_drafts: chi l'ha creata o admin" on public.gift_drafts
  for select to authenticated
  using (created_by = (select auth.uid()) or (select public.is_platform_admin()));

-- Il codice di una bozza regalo valida permette anche di creare l'account
-- (chi riscatta di solito non ne ha uno). Non crea organizzazioni: per quello
-- c'è solo redeem_gift_draft.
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
    or exists (
      select 1 from public.gift_drafts
      where code_hash = public.gift_code_hash(p_code) and redeemed_at is null and expires_at > now()
    )
$$;
