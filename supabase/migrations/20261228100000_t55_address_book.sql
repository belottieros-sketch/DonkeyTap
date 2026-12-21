-- T5.5 (U1, W4): rubrica dell'ospite registrato, esportazione e
-- cancellazione dell'account, conteggio anonimo di salvataggi e installazioni.
-- I dati dell'ospite non vanno mai al titolare: il titolare vede solo numeri.

create table public.saved_profiles (
  user_id uuid not null references auth.users (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, profile_id)
);

create index saved_profiles_profile_idx on public.saved_profiles (profile_id);

comment on table public.saved_profiles is
  'U1: pagine salvate da un ospite nella sua rubrica. Ognuno vede solo le sue righe; il titolare mai.';

alter table public.saved_profiles enable row level security;
revoke all on public.saved_profiles from anon, authenticated;
grant select, delete on public.saved_profiles to authenticated;
create policy "ognuno legge la sua rubrica" on public.saved_profiles
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ognuno toglie dalla sua rubrica" on public.saved_profiles
  for delete to authenticated using (user_id = (select auth.uid()));

-- W4: «salvato nella rubrica» si conta per pagina, come gli altri tocchi.
alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check
  check (kind in ('scan', 'panel', 'call', 'whatsapp', 'email', 'map', 'link', 'save', 'share', 'save_account'));

-- W4: installazioni della web app, per giorno, senza pagina né persona.
create table public.app_stats (
  kind text not null check (kind in ('install', 'ios_guide')),
  day date not null default current_date,
  count integer not null default 0 check (count >= 0),
  primary key (kind, day)
);

alter table public.app_stats enable row level security;
revoke all on public.app_stats from anon, authenticated;

create or replace function public.record_app_event(p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_kind is null or p_kind not in ('install', 'ios_guide') then
    return;
  end if;
  insert into public.app_stats as s (kind, day, count) values (p_kind, current_date, 1)
  on conflict (kind, day) do update set count = s.count + 1;
end;
$$;

revoke all on function public.record_app_event(text) from public;
grant execute on function public.record_app_event(text) to anon, authenticated;

-- Salva una pagina pubblicata nella rubrica di chi chiama (al massimo 500).
create or replace function public.save_profile(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  prof_id uuid;
  inserted int;
begin
  if uid is null then
    return jsonb_build_object('status', 'unauthenticated');
  end if;
  select id into prof_id from public.profiles where slug = lower(coalesce(p_slug, '')) and status = 'published';
  if prof_id is null then
    return jsonb_build_object('status', 'not_found');
  end if;
  if exists (select 1 from public.saved_profiles where user_id = uid and profile_id = prof_id) then
    return jsonb_build_object('status', 'ok', 'already', true);
  end if;
  if (select count(*) from public.saved_profiles where user_id = uid) >= 500 then
    return jsonb_build_object('status', 'full');
  end if;
  insert into public.saved_profiles (user_id, profile_id) values (uid, prof_id) on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted > 0 then
    perform public.bump_event(prof_id, 'save_account', null, null);
  end if;
  return jsonb_build_object('status', 'ok', 'already', false);
end;
$$;

revoke all on function public.save_profile(text) from public, anon;
grant execute on function public.save_profile(text) to authenticated;

create or replace function public.unsave_profile(p_slug text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.saved_profiles s
  using public.profiles p
  where s.profile_id = p.id and p.slug = lower(coalesce(p_slug, '')) and s.user_id = auth.uid();
$$;

revoke all on function public.unsave_profile(text) from public, anon;
grant execute on function public.unsave_profile(text) to authenticated;

-- La rubrica di chi chiama: solo campi pubblici. Una pagina non più
-- pubblicata resta in elenco come «non disponibile», senza dati.
-- Una vetrina porta con sé le sue case pubblicate.
create or replace function public.get_address_book()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(entry order by saved_at desc), '[]'::jsonb)
  from (
    select s.created_at as saved_at,
      case when p.status = 'published' then jsonb_build_object(
        'slug', p.slug,
        'available', true,
        'type', p.profile_type,
        'name', p.name,
        'tagline', p.tagline,
        'logo', p.logo_path,
        'opening_hours', p.opening_hours,
        'timezone', o.timezone,
        'default_language', p.default_language,
        'saved_at', s.created_at,
        'places', coalesce((
          select jsonb_agg(jsonb_build_object('slug', c.slug, 'name', c.name, 'logo', c.logo_path) order by c.slug)
          from public.profiles c
          where c.showcase_profile_id = p.id and c.status = 'published'
        ), '[]'::jsonb)
      ) else jsonb_build_object(
        'slug', p.slug,
        'available', false,
        'name', p.name,
        'saved_at', s.created_at,
        'places', '[]'::jsonb
      ) end as entry
    from public.saved_profiles s
    join public.profiles p on p.id = s.profile_id
    join public.organizations o on o.id = p.organization_id
    where s.user_id = auth.uid()
  ) rows;
$$;

revoke all on function public.get_address_book() from public, anon;
grant execute on function public.get_address_book() to authenticated;

-- Pagine salvate da chi chiama, tra quelle indicate (per il pulsante Salva).
create or replace function public.is_profile_saved(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.saved_profiles s join public.profiles p on p.id = s.profile_id
    where p.slug = lower(coalesce(p_slug, '')) and s.user_id = auth.uid()
  );
$$;

revoke all on function public.is_profile_saved(text) from public, anon;
grant execute on function public.is_profile_saved(text) to authenticated;

-- Esportazione dei dati dell'account (privacy): tutto ciò che è legato alla persona.
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'account', (
      select jsonb_build_object('email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'providers', u.raw_app_meta_data -> 'providers')
      from auth.users u where u.id = auth.uid()
    ),
    'address_book', coalesce((
      select jsonb_agg(jsonb_build_object('page', p.slug, 'name', p.name, 'saved_at', s.created_at) order by s.created_at)
      from public.saved_profiles s join public.profiles p on p.id = s.profile_id
      where s.user_id = auth.uid()
    ), '[]'::jsonb),
    'organizations', coalesce((
      select jsonb_agg(jsonb_build_object('name', o.name, 'role', m.role))
      from public.organization_members m join public.organizations o on o.id = m.organization_id
      where m.user_id = auth.uid()
    ), '[]'::jsonb),
    'consents', coalesce((
      select jsonb_agg(to_jsonb(c) - 'user_id') from public.consents c where c.user_id = auth.uid()
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- Cancellazione dell'account dell'ospite. Chi fa parte di un'organizzazione
-- (titolare o collaboratore) deve prima uscirne: la cancellazione dei
-- titolari, con le loro pagine, arriva con la privacy del T6.
create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return jsonb_build_object('status', 'unauthenticated');
  end if;
  if exists (select 1 from public.organization_members where user_id = uid) then
    return jsonb_build_object('status', 'has_organizations');
  end if;
  delete from auth.users where id = uid;
  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
