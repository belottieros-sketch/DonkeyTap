-- T2: collaboratori (ruolo editor) invitati dal titolare.
-- Il titolare crea un invito per un'email e riceve un link con un token
-- segreto da mandare alla persona (WhatsApp, email…): nel database resta solo
-- l'impronta del token. Chi apre il link entra con quella stessa email e
-- diventa editor dell'organizzazione. L'editor modifica i contenuti; non
-- cancella profili, non gestisce i membri né i pagamenti.

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email ~ '^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$' and length(email) <= 254 and email = lower(email)),
  role text not null default 'editor' check (role = 'editor'),
  token_hash bytea not null unique,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null
);
create index organization_invitations_org_idx on public.organization_invitations (organization_id);

create or replace function public.invitation_token_hash(p_token text)
returns bytea
language sql
immutable
set search_path = ''
as $$ select extensions.digest(coalesce(p_token, ''), 'sha256') $$;

-- Il titolare invita: restituisce il token da mettere nel link (una sola volta).
create or replace function public.create_org_invitation(p_org uuid, p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text := translate(rtrim(encode(extensions.gen_random_bytes(24), 'base64'), '='), '+/', '-_');
  clean_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.is_org_owner(p_org) then
    raise exception 'Solo il titolare invita collaboratori' using errcode = 'insufficient_privilege';
  end if;
  if (
    select count(*) from public.organization_invitations
    where organization_id = p_org and created_at > now() - interval '1 day'
  ) >= 20 then
    raise exception 'Troppi inviti oggi: riprova domani' using errcode = 'P0429';
  end if;
  -- Un solo invito aperto per email: il nuovo sostituisce il vecchio.
  delete from public.organization_invitations
  where organization_id = p_org and email = clean_email and accepted_at is null;
  insert into public.organization_invitations (organization_id, email, token_hash, invited_by)
  values (p_org, clean_email, public.invitation_token_hash(token), (select auth.uid()));
  return token;
end;
$$;

revoke all on function public.create_org_invitation(uuid, text) from public, anon;
grant execute on function public.create_org_invitation(uuid, text) to authenticated;

-- Dati dell'invito per la pagina del link (chi ha il token vede organizzazione
-- ed email invitata). Null se il token non vale.
create or replace function public.get_org_invitation(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('organization', o.name, 'email', i.email)
  from public.organization_invitations i
  join public.organizations o on o.id = i.organization_id
  where i.token_hash = public.invitation_token_hash(p_token)
    and i.accepted_at is null
    and i.expires_at > now()
$$;

revoke all on function public.get_org_invitation(text) from public;
grant execute on function public.get_org_invitation(text) to anon, authenticated;

-- Accetta l'invito: l'email dell'account deve essere quella invitata.
create or replace function public.accept_org_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  user_email text := lower(coalesce((select auth.jwt()) ->> 'email', ''));
  inv public.organization_invitations;
begin
  if uid is null then
    raise exception 'Accesso richiesto' using errcode = 'insufficient_privilege';
  end if;
  select * into inv from public.organization_invitations
  where token_hash = public.invitation_token_hash(p_token)
    and accepted_at is null
    and expires_at > now()
  for update;
  if inv.id is null then
    raise exception 'Invito non valido o scaduto' using errcode = 'no_data_found';
  end if;
  if inv.email <> user_email then
    raise exception 'L''invito è per un''altra email' using errcode = 'insufficient_privilege';
  end if;
  insert into public.organization_members (organization_id, user_id, role)
  values (inv.organization_id, uid, inv.role)
  on conflict (organization_id, user_id) do nothing;
  update public.organization_invitations
  set accepted_at = now(), accepted_by = uid
  where id = inv.id;
  return inv.organization_id;
end;
$$;

revoke all on function public.accept_org_invitation(text) from public, anon;
grant execute on function public.accept_org_invitation(text) to authenticated;

-- Membri con la loro email (auth.users non è leggibile dai client).
create or replace function public.org_members(p_org uuid)
returns table (user_id uuid, email text, role text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, u.email::text, m.role, m.created_at
  from public.organization_members m
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_org and public.is_org_member(p_org)
  order by m.role desc, m.created_at
$$;

revoke all on function public.org_members(uuid) from public, anon;
grant execute on function public.org_members(uuid) to authenticated;

alter table public.organization_invitations enable row level security;
revoke all on public.organization_invitations from anon, authenticated;
grant select, delete on public.organization_invitations to authenticated;

create policy "organization_invitations: lettura del titolare" on public.organization_invitations
  for select to authenticated using ((select public.is_org_owner(organization_id)));
create policy "organization_invitations: ritiro del titolare" on public.organization_invitations
  for delete to authenticated using ((select public.is_org_owner(organization_id)));

-- I collaboratori non cambiano i ruoli: il titolare aggiunge membri solo con
-- gli inviti (l'inserimento diretto resta permesso al titolare, come in T0).
