-- T3: QR permanenti (piano in docs/PIANO-T3.md, approvato da Eros il 2026-12-21).
--
-- Principio 4 (CLAUDE.md): il QR non cambia e non si spegne. Il codice è
-- casuale, breve, non indovinabile e non deriva dallo slug; si cambia la
-- destinazione, mai il codice. I QR non si cancellano: un QR di campagna
-- "spento" apre comunque la pagina e smette solo di contare a parte.
-- Ogni pagina nasce con il suo QR principale; il titolare può crearne altri
-- con un nome (campagne) e farli aprire su una scheda (es. il Wi-Fi, T5).

-- Codice di 8 caratteri senza segni che si confondono (0/o, 1/i/l): ~39 bit.
create or replace function public.new_qr_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  bytes bytea;
  result text;
begin
  loop
    bytes := extensions.gen_random_bytes(8);
    result := '';
    for i in 0..7 loop
      result := result || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.qr_codes where code = result);
  end loop;
  return result;
end;
$$;

create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-hjkmnp-z2-9]{8}$'),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- Scheda o Wi-Fi della stessa pagina; se l'icona viene tolta, il QR apre la pagina.
  tile_id uuid references public.tiles (id) on delete set null,
  name text check (name is null or (length(btrim(name)) between 1 and 60 and name !~ '[[:cntrl:]]')),
  is_primary boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  -- Il QR principale non ha nome di campagna e non si spegne.
  constraint qr_codes_primary_always_on check (not is_primary or (active and name is null))
);

alter table public.qr_codes alter column code set default public.new_qr_code();

create unique index qr_codes_one_primary on public.qr_codes (profile_id) where is_primary;
create index qr_codes_profile_idx on public.qr_codes (profile_id);

comment on table public.qr_codes is
  'QR permanenti (T3). Il codice non cambia mai; si modificano nome, destinazione e stato.';

-- La destinazione è una scheda (panel) o un Wi-Fi della schermata della stessa pagina.
create or replace function public.check_qr_destination()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tile_id is not null and not exists (
    select 1
    from public.tiles t
    join public.screens s on s.id = t.screen_id
    where t.id = new.tile_id and s.profile_id = new.profile_id and t.type in ('panel', 'wifi')
  ) then
    raise exception 'Il QR può aprire solo una scheda o il Wi-Fi della stessa pagina'
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and (new.code <> old.code or new.profile_id <> old.profile_id or new.is_primary <> old.is_primary) then
    raise exception 'Codice, pagina e QR principale non si cambiano' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger qr_codes_destination
  before insert or update on public.qr_codes
  for each row execute function public.check_qr_destination();

-- Ogni pagina nasce con il suo QR principale.
create or replace function public.add_primary_qr()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.qr_codes (profile_id, is_primary) values (new.id, true);
  return new;
end;
$$;

revoke all on function public.add_primary_qr() from public, anon, authenticated;

create trigger profiles_primary_qr
  after insert on public.profiles
  for each row execute function public.add_primary_qr();

-- Le pagine che esistono già ricevono il loro.
insert into public.qr_codes (profile_id, is_primary)
select p.id, true from public.profiles p
where not exists (select 1 from public.qr_codes q where q.profile_id = p.id and q.is_primary);

-- Permessi: i membri dell'organizzazione leggono, creano campagne e cambiano
-- nome, destinazione e stato. Nessuno cancella né cambia il codice.
alter table public.qr_codes enable row level security;
revoke all on public.qr_codes from anon, authenticated;
grant select on public.qr_codes to authenticated;
grant insert (profile_id, tile_id, name) on public.qr_codes to authenticated;
grant update (tile_id, name, active) on public.qr_codes to authenticated;

create policy "membri leggono i QR" on public.qr_codes
  for select to authenticated using (public.can_edit_profile(profile_id));
create policy "membri creano QR di campagna" on public.qr_codes
  for insert to authenticated with check (public.can_edit_profile(profile_id) and not is_primary);
create policy "membri modificano i QR" on public.qr_codes
  for update to authenticated
  using (public.can_edit_profile(profile_id))
  with check (public.can_edit_profile(profile_id));
