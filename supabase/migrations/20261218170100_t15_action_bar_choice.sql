-- T1.5: barra in basso scelta dal titolare (decisione di Eros del 2026-12-18).
-- Al massimo 4 azioni in tutto: i contatti segnati "nella barra" più Salva e
-- Condividi, che il titolare può togliere. Di partenza: Salva e Condividi
-- accesi, quindi due contatti (es. Chiama e WhatsApp).

alter table public.profiles
  add column bar_save boolean not null default true,
  add column bar_share boolean not null default true;

grant insert (bar_save, bar_share), update (bar_save, bar_share) on public.profiles to authenticated;

-- Posti per i contatti in una schermata del profilo.
create or replace function public.action_bar_contact_slots(target_profile uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select 4 - (case when p.bar_save then 1 else 0 end) - (case when p.bar_share then 1 else 0 end)
  from public.profiles p where p.id = target_profile;
$$;

create or replace function public.check_action_bar_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  slots integer;
begin
  if not new.in_action_bar then
    return new;
  end if;
  select public.action_bar_contact_slots(s.profile_id) into slots
  from public.screens s where s.id = new.screen_id;
  if (
    select count(*) from public.tiles t
    where t.screen_id = new.screen_id and t.in_action_bar and t.id <> new.id
  ) >= coalesce(slots, 2) then
    raise exception 'La barra in basso ha al massimo 4 azioni (contatti, Salva e Condividi)'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Riaccendere Salva o Condividi non deve superare le 4 azioni.
create or replace function public.check_action_bar_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.bar_save and not old.bar_save) or (new.bar_share and not old.bar_share) then
    if exists (
      select 1 from public.screens s
      join public.tiles t on t.screen_id = s.id and t.in_action_bar
      where s.profile_id = new.id
      group by s.id
      having count(*) > 4 - (case when new.bar_save then 1 else 0 end) - (case when new.bar_share then 1 else 0 end)
    ) then
      raise exception 'La barra in basso ha al massimo 4 azioni: togli prima un contatto dalla barra'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_action_bar_limit
  before update of bar_save, bar_share on public.profiles
  for each row execute function public.check_action_bar_profile();
