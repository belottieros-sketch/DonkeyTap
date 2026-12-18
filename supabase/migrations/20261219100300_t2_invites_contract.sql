-- T2: registrazione dei titolari solo su invito e contratto accettato (C3).
-- - invite_codes: codici creati dall'admin (quante volte, fino a quando).
-- - invite_redemptions: chi ha usato quale codice (servirà anche in T6).
-- - invite_attempts: tentativi sbagliati, per limitare chi prova a indovinare.
-- - legal_documents: testi legali versionati (oggi segnaposto, da far
--   scrivere a un professionista).
-- - consents: chi ha accettato quale versione e quando.
-- - start_organization(): unico modo per un titolare di creare la sua
--   organizzazione; create_organization() resta solo per il server.

-- ---------------------------------------------------------------------------
-- Codici d'invito
-- ---------------------------------------------------------------------------

create table public.invite_codes (
  code text primary key check (code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  note text check (note is null or length(note) <= 200),
  max_uses integer not null default 1 check (max_uses between 1 and 1000),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint invite_codes_uses check (used_count <= max_uses)
);

create table public.invite_redemptions (
  code text not null references public.invite_codes (code) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id, organization_id)
);
create index invite_redemptions_user_idx on public.invite_redemptions (user_id);

create table public.invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index invite_attempts_user_idx on public.invite_attempts (user_id, attempted_at);

-- Codice casuale leggibile, senza 0/O e 1/I: XXXX-XXXX-XXXX (60 bit).
create or replace function public.new_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(12);
  result text := '';
begin
  for i in 0..11 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
    if i in (3, 7) then
      result := result || '-';
    end if;
  end loop;
  return result;
end;
$$;

-- Solo l'admin crea codici.
create or replace function public.create_invite_code(
  p_note text default null,
  p_max_uses integer default 1,
  p_expires_at timestamptz default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_code text;
begin
  if not public.is_platform_admin() then
    raise exception 'Solo l''amministrazione crea codici d''invito'
      using errcode = 'insufficient_privilege';
  end if;
  loop
    new_code := public.new_invite_code();
    exit when not exists (select 1 from public.invite_codes where code = new_code);
  end loop;
  insert into public.invite_codes (code, note, max_uses, expires_at, created_by)
  values (new_code, nullif(btrim(p_note), ''), p_max_uses, p_expires_at, (select auth.uid()));
  return new_code;
end;
$$;

revoke all on function public.create_invite_code(text, integer, timestamptz) from public, anon;
grant execute on function public.create_invite_code(text, integer, timestamptz) to authenticated;

-- Vero se il codice vale ancora: la pagina di accesso lo controlla prima di
-- creare un account nuovo. Un codice ha 60 bit casuali: non si indovina.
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
  )
$$;

revoke all on function public.invite_code_valid(text) from public;
grant execute on function public.invite_code_valid(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Testi legali e consensi
-- ---------------------------------------------------------------------------

create table public.legal_documents (
  key text not null check (key ~ '^[a-z_]{2,40}$'),
  version integer not null check (version >= 1),
  title jsonb not null check (public.is_localized_text(title, 120) and title ? 'es'),
  body jsonb not null check (public.is_localized_text(body, 50000) and body ? 'es'),
  published_at timestamptz not null default now(),
  primary key (key, version)
);

create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  document_key text not null,
  document_version integer not null,
  accepted_at timestamptz not null default now(),
  foreign key (document_key, document_version) references public.legal_documents (key, version),
  unique (user_id, document_key, document_version)
);

-- Versione in vigore di un documento.
create or replace function public.current_legal_version(p_key text)
returns integer
language sql
stable
set search_path = ''
as $$
  select max(version) from public.legal_documents
  where key = p_key and published_at <= now()
$$;

grant execute on function public.current_legal_version(text) to anon, authenticated;

insert into public.legal_documents (key, version, title, body) values
  ('owner_contract', 1,
   '{"es":"Condiciones del servicio para titulares","en":"Service terms for owners","it":"Condizioni del servizio per i titolari","de":"Nutzungsbedingungen für Inhaber","ru":"Условия сервиса для владельцев"}',
   '{"es":"[TEXTO PROVISIONAL – lo redactará un profesional antes del lanzamiento]\n\nEstas condiciones valen para todos los titulares, también en la versión gratuita, y cubren todas las funciones presentes y futuras. El titular decide qué iconos y enlaces muestra (incluido \"Reservar\") y es responsable de respetar las condiciones de las plataformas que usa (por ejemplo Airbnb o Booking).",
     "en":"[PLACEHOLDER TEXT – to be written by a professional before launch]\n\nThese terms apply to every owner, including the free version, and cover all present and future features. The owner decides which icons and links to show (including \"Book\") and is responsible for respecting the terms of the platforms they use (for example Airbnb or Booking).",
     "it":"[TESTO SEGNAPOSTO – lo scriverà un professionista prima del lancio]\n\nQueste condizioni valgono per tutti i titolari, anche nella versione gratuita, e coprono tutte le funzioni presenti e future. Il titolare decide quali icone e link mostrare (compreso \"Prenota\") ed è responsabile del rispetto delle condizioni delle piattaforme che usa (per esempio Airbnb o Booking).",
     "de":"[PLATZHALTERTEXT – wird vor dem Start von einer Fachperson verfasst]\n\nDiese Bedingungen gelten für alle Inhaber, auch in der kostenlosen Version, und decken alle heutigen und künftigen Funktionen ab. Der Inhaber entscheidet, welche Symbole und Links er zeigt (auch „Buchen“), und ist dafür verantwortlich, die Bedingungen der genutzten Plattformen (zum Beispiel Airbnb oder Booking) einzuhalten.",
     "ru":"[ВРЕМЕННЫЙ ТЕКСТ – перед запуском его подготовит юрист]\n\nЭти условия действуют для всех владельцев, в том числе в бесплатной версии, и распространяются на все текущие и будущие функции. Владелец сам решает, какие значки и ссылки показывать (включая «Забронировать»), и отвечает за соблюдение условий используемых платформ (например, Airbnb или Booking)."}');

-- ---------------------------------------------------------------------------
-- Prima organizzazione del titolare
-- ---------------------------------------------------------------------------

-- Restituisce l'id della nuova organizzazione, oppure null se il codice
-- d'invito non vale (il tentativo resta registrato). Dopo 10 tentativi
-- sbagliati in un'ora si ferma.
create or replace function public.start_organization(
  p_invite text,
  p_name text,
  p_contract_version integer,
  p_country text default 'ES',
  p_timezone text default 'Atlantic/Canary',
  p_currency text default 'EUR'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  invite public.invite_codes;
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
    insert into public.invite_attempts (user_id) values (uid);
    return null;
  end if;

  update public.invite_codes set used_count = used_count + 1 where code = invite.code;

  insert into public.organizations (name, country, timezone, currency)
  values (btrim(p_name), p_country, p_timezone, p_currency)
  returning id into new_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_id, uid, 'owner');

  insert into public.invite_redemptions (code, user_id, organization_id)
  values (invite.code, uid, new_id);

  insert into public.consents (user_id, document_key, document_version)
  values (uid, 'owner_contract', p_contract_version)
  on conflict (user_id, document_key, document_version) do nothing;

  return new_id;
end;
$$;

revoke all on function public.start_organization(text, text, integer, text, text, text) from public, anon;
grant execute on function public.start_organization(text, text, integer, text, text, text) to authenticated;

-- create_organization() senza invito: solo dal server (chiave segreta).
revoke execute on function public.create_organization(text, text, text, text) from authenticated;

-- ---------------------------------------------------------------------------
-- Permessi e RLS
-- ---------------------------------------------------------------------------

alter table public.invite_codes enable row level security;
alter table public.invite_redemptions enable row level security;
alter table public.invite_attempts enable row level security;
alter table public.legal_documents enable row level security;
alter table public.consents enable row level security;

revoke all on public.invite_codes, public.invite_redemptions, public.invite_attempts,
  public.legal_documents, public.consents from anon, authenticated;

-- Codici: solo l'admin li vede, li cambia (note, usi, scadenza) e li cancella.
grant select, delete on public.invite_codes to authenticated;
grant update (note, max_uses, expires_at) on public.invite_codes to authenticated;
create policy "invite_codes: admin" on public.invite_codes
  for all to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

grant select on public.invite_redemptions to authenticated;
create policy "invite_redemptions: admin o proprie" on public.invite_redemptions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_platform_admin()));

-- Testi legali: leggibili da tutti.
grant select on public.legal_documents to anon, authenticated;
create policy "legal_documents: lettura pubblica" on public.legal_documents
  for select to anon, authenticated using (true);

-- Consensi: ognuno vede i propri; si registrano solo dalle funzioni.
grant select on public.consents to authenticated;
create policy "consents: lettura propria" on public.consents
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_platform_admin()));
