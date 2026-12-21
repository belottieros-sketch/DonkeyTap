-- T5 (C2, piano approvato da Eros il 2026-12-21): QR Wi-Fi della casa.
--
-- Quando una pagina ha un'icona Wi-Fi riceve un secondo QR permanente,
-- `is_wifi`, sempre acceso come il principale, che apre la pagina sul
-- pannello Wi-Fi. Se l'icona viene tolta il QR apre la pagina; quando ne
-- arriva una nuova lo stesso QR (stesso codice stampato) punta a quella.

alter table public.qr_codes add column is_wifi boolean not null default false;

alter table public.qr_codes add constraint qr_codes_wifi_always_on
  check (not is_wifi or (active and name is null and not is_primary));

create unique index qr_codes_one_wifi on public.qr_codes (profile_id) where is_wifi;

comment on column public.qr_codes.is_wifi is
  'QR Wi-Fi (C2): uno per pagina, creato con la prima icona Wi-Fi, sempre acceso.';

-- Destinazione: come prima (scheda, menù o Wi-Fi, …_t4_menus.sql), più il
-- QR Wi-Fi che apre solo un Wi-Fi.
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
    where t.id = new.tile_id and s.profile_id = new.profile_id
      and t.type in ('panel', 'wifi', 'menu') and (not new.is_wifi or t.type = 'wifi')
  ) then
    raise exception 'Il QR può aprire solo una scheda, il menù o il Wi-Fi della stessa pagina'
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and (new.code <> old.code or new.profile_id <> old.profile_id
    or new.is_primary <> old.is_primary or new.is_wifi <> old.is_wifi) then
    raise exception 'Codice, pagina e tipo del QR non si cambiano' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Collega il QR Wi-Fi della pagina al primo Wi-Fi che c'è; lo crea se manca.
create or replace function public.sync_wifi_qr(p_profile uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  wifi_id uuid;
begin
  select t.id into wifi_id
  from public.tiles t join public.screens s on s.id = t.screen_id
  where s.profile_id = p_profile and t.type = 'wifi'
  order by t.visible desc, t.position, t.created_at
  limit 1;

  if wifi_id is null then
    -- Nessun Wi-Fi: il QR già stampato apre la pagina.
    update public.qr_codes set tile_id = null where profile_id = p_profile and is_wifi and tile_id is not null;
    return;
  end if;

  if exists (select 1 from public.qr_codes where profile_id = p_profile and is_wifi) then
    update public.qr_codes q set tile_id = wifi_id
    where q.profile_id = p_profile and q.is_wifi
      and (q.tile_id is null or not exists (
        select 1 from public.tiles t where t.id = q.tile_id and t.type = 'wifi'
      ));
  else
    insert into public.qr_codes (profile_id, tile_id, is_wifi) values (p_profile, wifi_id, true);
  end if;
end;
$$;

revoke all on function public.sync_wifi_qr(uuid) from public, anon, authenticated;

create or replace function public.tiles_sync_wifi_qr()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof uuid;
begin
  select profile_id into prof from public.screens
  where id = case when tg_op = 'DELETE' then old.screen_id else new.screen_id end;
  if prof is not null then
    perform public.sync_wifi_qr(prof);
  end if;
  return null;
end;
$$;

revoke all on function public.tiles_sync_wifi_qr() from public, anon, authenticated;

create trigger tiles_wifi_qr_insert
  after insert on public.tiles
  for each row when (new.type = 'wifi')
  execute function public.tiles_sync_wifi_qr();

create trigger tiles_wifi_qr_delete
  after delete on public.tiles
  for each row when (old.type = 'wifi')
  execute function public.tiles_sync_wifi_qr();

-- Le pagine che hanno già un Wi-Fi ricevono il loro QR.
select public.sync_wifi_qr(s.profile_id)
from public.screens s
where exists (select 1 from public.tiles t where t.screen_id = s.id and t.type = 'wifi');
