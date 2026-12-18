-- T2 (C2, decisione di Eros del 2026-12-18): una sola schermata per profilo.
-- Si tolgono le schermate "Ospiti diretti" (audience = 'direct_guest') con il
-- loro token d'accesso; resta una schermata per profilo. Il modello della
-- casa vacanza perde la seconda schermata.
-- get_public_screen() cambia firma nella migrazione …_t2_screen_payload.sql.

drop function if exists public.get_public_screen(text, text);

delete from public.screens where audience <> 'default';

drop trigger if exists screens_set_token on public.screens;
drop function if exists public.set_screen_token();
drop function if exists public.new_access_token();

alter table public.screens drop constraint if exists screens_token_only_for_direct;
drop index if exists public.screens_one_default_per_profile;
alter table public.screens drop column access_token;
alter table public.screens drop column audience;

create unique index screens_one_per_profile on public.screens (profile_id);

comment on table public.screens is
  'Una schermata per profilo (C2). Le pagine interne sono icone di tipo panel o wifi.';

-- Modelli: una sola schermata, senza il campo audience.
update public.templates
set definition = jsonb_set(
  definition,
  '{screens}',
  jsonb_build_array((definition -> 'screens' -> 0) - 'audience')
)
where jsonb_typeof(definition -> 'screens') = 'array';
