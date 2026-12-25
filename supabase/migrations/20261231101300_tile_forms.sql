-- Icona Modulo (decisioni di Eros del 2026-12-25, docs/PIANO-MODULO.md):
-- richiesta informazioni, prenotazione, iscrizione e moduli con domande scelte
-- dal titolare. Le richieste le leggono solo i membri della pagina; si scrive
-- solo con submit_form, che ricontrolla le risposte e applica i limiti.

update public.tile_types set active = true where key = 'form';

-- ---------------------------------------------------------------------------
-- Configurazione dell'icona
-- ---------------------------------------------------------------------------

create or replace function public.is_valid_form_config(config jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  f jsonb;
  n integer;
begin
  if jsonb_typeof(config) <> 'object'
     or exists (select 1 from jsonb_object_keys(config) k where k not in ('kind', 'intro', 'fields', 'thanks'))
     or coalesce(config ->> 'kind', '') not in ('info', 'booking', 'signup', 'custom')
     or (config ? 'intro' and not public.is_localized_text(config -> 'intro', 500))
     or (config ? 'thanks' and not public.is_localized_text(config -> 'thanks', 300))
     or jsonb_typeof(config -> 'fields') <> 'array' then
    return false;
  end if;
  n := jsonb_array_length(config -> 'fields');
  if n not between 1 and 12 then
    return false;
  end if;
  -- Identificativi unici.
  if (select count(distinct x ->> 'id') from jsonb_array_elements(config -> 'fields') x) <> n then
    return false;
  end if;
  for f in select * from jsonb_array_elements(config -> 'fields') loop
    if jsonb_typeof(f) <> 'object'
       or exists (select 1 from jsonb_object_keys(f) k where k not in ('id', 'type', 'label', 'required', 'options'))
       or coalesce(f ->> 'id', '') !~ '^[a-z0-9_]{1,20}$'
       or coalesce(f ->> 'type', '') not in ('text', 'textarea', 'email', 'phone', 'date', 'time', 'number', 'choice', 'checkbox')
       or not public.is_localized_text(f -> 'label', 80)
       or (f ? 'required' and jsonb_typeof(f -> 'required') <> 'boolean') then
      return false;
    end if;
    if f ->> 'type' = 'choice' then
      if jsonb_typeof(f -> 'options') <> 'array'
         or jsonb_array_length(f -> 'options') not between 2 and 10
         or exists (select 1 from jsonb_array_elements(f -> 'options') o where not public.is_localized_text(o, 60)) then
        return false;
      end if;
    elsif f ? 'options' then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create or replace function public.is_valid_tile_config(tile_type text, config jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  kind text;
  val text;
  pass text;
begin
  if jsonb_typeof(config) <> 'object' then
    return false;
  end if;

  case tile_type
    when 'link' then
      val := config ->> 'url';
      return public.is_allowed_https_url(val) or coalesce(val ~ '^/p/[a-z0-9-]{1,40}$', false);

    when 'contact' then
      kind := config ->> 'kind';
      val := config ->> 'value';
      if val is null then
        return false;
      end if;
      return case kind
        when 'phone' then val ~ '^(\+[1-9][0-9]{6,14}|[1-9][0-9]{2,5})$'
        when 'whatsapp' then val ~ '^\+[1-9][0-9]{6,14}$'
        when 'email' then length(val) <= 254 and val ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'
        when 'map' then length(val) between 1 and 300
          and (config -> 'url' is null or public.is_allowed_https_url(config ->> 'url'))
        else false
      end;

    when 'panel' then
      return (not config ? 'body' or public.is_localized_text(config -> 'body', 5000))
        and public.is_valid_panel_blocks(config -> 'blocks')
        and public.is_valid_panel_buttons(config -> 'buttons');

    when 'file' then
      val := config ->> 'url';
      return val is not null
        and (public.is_allowed_https_url(val) or val ~ '^/[a-z0-9][a-z0-9/._-]*\.pdf$')
        and val !~ '\.\.';

    when 'wifi' then
      val := config ->> 'ssid';
      kind := config ->> 'security';
      pass := coalesce(config ->> 'password', '');
      return val is not null and length(val) between 1 and 32
        and val !~ '[[:cntrl:]]' and pass !~ '[[:cntrl:]]'
        and case kind
          when 'WPA' then length(pass) between 8 and 63
          when 'WEP' then length(pass) between 5 and 26
          when 'nopass' then pass = ''
          else false
        end;

    when 'folder' then
      return config = '{}'::jsonb;

    -- Menù: vuoto (sezioni e piatti nelle sue tabelle) oppure il link a un
    -- menù che il locale ha già online.
    when 'menu' then
      return config = '{}'::jsonb
        or ((select count(*) from jsonb_object_keys(config)) = 1 and public.is_allowed_https_url(config ->> 'url'));

    -- Icona Modulo: tipo, introduzione, domande (fino a 12), testo di conferma.
    when 'form' then
      return public.is_valid_form_config(config);

    when 'embed' then
      return (select count(*) from jsonb_object_keys(config)) = 2
        and public.is_valid_embed(config ->> 'provider', config ->> 'url');

    else
      return false;
  end case;
end;
$$;

-- ---------------------------------------------------------------------------
-- Impostazioni del titolare: dove ricevere l'avviso
-- ---------------------------------------------------------------------------
-- notify_email la leggono solo i membri. notify_sealed è la stessa email
-- cifrata dal server (FORM_NOTIFY_SECRET): submit_form la restituisce a chi
-- manda la richiesta, così il server può avvisare il titolare senza che il
-- suo indirizzo arrivi mai al visitatore.

create table public.form_settings (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  notify_email text check (notify_email is null or (length(notify_email) <= 254
    and notify_email ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$')),
  notify_sealed text check (notify_sealed is null or length(notify_sealed) <= 1000),
  updated_at timestamptz not null default now()
);
alter table public.form_settings enable row level security;
revoke all on public.form_settings from anon, authenticated;
grant select, insert, update, delete on public.form_settings to authenticated;
create policy "impostazioni dei moduli: membri" on public.form_settings
  for all to authenticated
  using (public.can_edit_profile(profile_id))
  with check (public.can_edit_profile(profile_id));

-- ---------------------------------------------------------------------------
-- Richieste
-- ---------------------------------------------------------------------------

create table public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  tile_id uuid references public.tiles (id) on delete set null,
  tile_label text not null default '' check (length(tile_label) <= 80),
  kind text not null check (kind in ('info', 'booking', 'signup', 'custom')),
  -- Copia delle risposte con le domande di quel momento: [{id, type, label, value}].
  answers jsonb not null check (jsonb_typeof(answers) = 'array'),
  language text not null default 'es',
  client text not null,
  status text not null default 'new' check (status in ('new', 'read', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index form_submissions_profile on public.form_submissions (profile_id, created_at desc);
alter table public.form_submissions enable row level security;
revoke all on public.form_submissions from anon, authenticated;
grant select, delete on public.form_submissions to authenticated;
grant update (status) on public.form_submissions to authenticated;
create policy "richieste: i membri leggono" on public.form_submissions
  for select to authenticated using (public.can_edit_profile(profile_id));
create policy "richieste: i membri cambiano lo stato" on public.form_submissions
  for update to authenticated
  using (public.can_edit_profile(profile_id))
  with check (public.can_edit_profile(profile_id));
create policy "richieste: i membri cancellano" on public.form_submissions
  for delete to authenticated using (public.can_edit_profile(profile_id));

create or replace function public.form_submission_closed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.closed_at := case when new.status = 'closed' then coalesce(old.closed_at, now()) end;
  return new;
end;
$$;
create trigger form_submissions_closed_at before update of status on public.form_submissions
  for each row execute function public.form_submission_closed_at();

-- Tentativi (limiti) e copie al visitatore: solo codici, mai indirizzi.
create table public.form_attempts (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  client text not null,
  created_at timestamptz not null default now()
);
create index form_attempts_profile on public.form_attempts (profile_id, created_at);
alter table public.form_attempts enable row level security;
revoke all on public.form_attempts from anon, authenticated;

create table public.form_copies (
  address text not null,
  day date not null default current_date,
  primary key (address, day)
);
alter table public.form_copies enable row level security;
revoke all on public.form_copies from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Invio
-- ---------------------------------------------------------------------------

create or replace function public.form_text(value jsonb, lang text, fallback text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(value ->> lang, value ->> fallback, (select e.value from jsonb_each_text(value) e limit 1), '')
$$;

create or replace function public.submit_form(
  p_slug text,
  p_tile uuid,
  p_answers jsonb,
  p_copy boolean,
  p_language text,
  p_client text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof public.profiles;
  tile public.tiles;
  f jsonb;
  val text;
  typ text;
  lang text := case when p_language = any (public.supported_languages()) then p_language else null end;
  dl text;
  answers jsonb := '[]'::jsonb;
  copy_to text;
  who text;
  new_id uuid;
  ok boolean;
begin
  select * into prof from public.profiles where slug = p_slug and status = 'published';
  if prof.id is null then
    raise exception 'Pagina non trovata' using errcode = 'no_data_found';
  end if;
  select t.* into tile from public.tiles t join public.screens s on s.id = t.screen_id
  where t.id = p_tile and s.profile_id = prof.id and t.type = 'form' and t.visible
    and (t.show_from is null or t.show_from <= now())
    and (t.show_until is null or t.show_until > now());
  if tile.id is null then
    raise exception 'Modulo non trovato' using errcode = 'no_data_found';
  end if;
  if jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Risposte non valide' using errcode = 'check_violation';
  end if;
  dl := prof.default_language;

  for f in select * from jsonb_array_elements(tile.config -> 'fields') loop
    typ := f ->> 'type';
    val := btrim(coalesce(p_answers ->> (f ->> 'id'), ''));
    if typ = 'checkbox' then
      val := case when val in ('on', 'true', '1') then 'true' else '' end;
    end if;
    if val = '' then
      if coalesce((f ->> 'required')::boolean, false) then
        raise exception 'Campo obbligatorio: %', f ->> 'id' using errcode = 'check_violation';
      end if;
      continue;
    end if;
    ok := case typ
      when 'text' then length(val) <= 200
      when 'textarea' then length(val) <= 2000
      when 'email' then length(val) <= 254 and val ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'
      when 'phone' then val ~ '^\+?[0-9][0-9 ().-]{5,24}$'
      when 'date' then val ~ '^\d{4}-\d{2}-\d{2}$' and val::date between current_date - 1 and current_date + 730
      when 'time' then val ~ '^([01]\d|2[0-3]):[0-5]\d$'
      when 'number' then val ~ '^\d{1,5}$'
      when 'choice' then val ~ '^\d{1,2}$' and val::integer < jsonb_array_length(f -> 'options')
      when 'checkbox' then true
      else false
    end;
    if not ok or val ~ '[\x00-\x08\x0b\x0c\x0e-\x1f]' then
      raise exception 'Valore non valido: %', f ->> 'id' using errcode = 'check_violation';
    end if;
    if typ = 'choice' then
      val := public.form_text(f -> 'options' -> val::integer, dl, lang);
    end if;
    if typ = 'email' and copy_to is null then
      copy_to := lower(val);
    end if;
    answers := answers || jsonb_build_array(jsonb_build_object(
      'id', f ->> 'id', 'type', typ, 'label', public.form_text(f -> 'label', dl, lang), 'value', val));
  end loop;
  if jsonb_array_length(answers) = 0 then
    raise exception 'Modulo vuoto' using errcode = 'check_violation';
  end if;

  who := encode(extensions.digest(
    convert_to('form|' || coalesce(left(p_client, 100), '') || '|' || current_date::text, 'UTF8')
      || (select salt from public.pin_salt), 'sha256'), 'hex');
  if (select count(*) from public.form_attempts a
      where a.profile_id = prof.id and a.client = who and a.created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.form_attempts a
      where a.profile_id = prof.id and a.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Troppe richieste: riprova domani' using errcode = 'P0429';
  end if;
  insert into public.form_attempts (profile_id, client) values (prof.id, who);

  insert into public.form_submissions (profile_id, tile_id, tile_label, kind, answers, language, client)
  values (prof.id, tile.id, left(public.form_text(tile.label, dl, lang), 80), tile.config ->> 'kind',
          answers, coalesce(lang, dl), who)
  returning id into new_id;

  -- Copia al visitatore: una al giorno per indirizzo, e solo se l'ha chiesta.
  if not coalesce(p_copy, false) or copy_to is null then
    copy_to := null;
  else
    insert into public.form_copies (address, day)
    values (encode(extensions.digest(convert_to(copy_to, 'UTF8') || (select salt from public.pin_salt), 'sha256'), 'hex'), current_date)
    on conflict do nothing;
    if not found then
      copy_to := null;
    end if;
  end if;

  return jsonb_build_object(
    'id', new_id,
    'profile_id', prof.id,
    'language', dl,
    'tile', public.form_text(tile.label, coalesce(lang, dl), dl),
    'answers', answers,
    'copy_to', copy_to,
    'notify', (select s.notify_sealed from public.form_settings s where s.profile_id = prof.id)
  );
end;
$$;
revoke all on function public.submit_form(text, uuid, jsonb, boolean, text, text) from public;
grant execute on function public.submit_form(text, uuid, jsonb, boolean, text, text) to anon, authenticated;

-- Il pallino della Modalità titolare: richieste nuove.
create or replace function public.owner_panel(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  tz text;
  since date;
  visible_tiles integer;
  third jsonb;
begin
  select * into p from public.profiles where slug = p_slug;
  if p.id is null or not public.can_edit_profile(p.id) then
    return null;
  end if;
  select o.timezone into tz from public.organizations o where o.id = p.organization_id;
  since := (now() at time zone coalesce(tz, 'UTC'))::date - 6;

  select count(*) into visible_tiles
  from public.tiles t join public.screens s on s.id = t.screen_id
  where s.profile_id = p.id and t.visible;

  -- Terza voce secondo il tipo: Wi-Fi per le case, link per le persone, orari per gli altri.
  third := case
    when p.profile_type = 'rental' then jsonb_build_object('key', 'wifi', 'done', exists (
      select 1 from public.tiles t join public.screens s on s.id = t.screen_id
      where s.profile_id = p.id and t.type = 'wifi'))
    when p.profile_type = 'person' then jsonb_build_object('key', 'links', 'done', exists (
      select 1 from public.tiles t join public.screens s on s.id = t.screen_id
      where s.profile_id = p.id and t.type = 'link' and t.visible))
    else jsonb_build_object('key', 'hours', 'done', p.opening_hours is not null or exists (
      select 1 from public.tiles t join public.screens s on s.id = t.screen_id,
        jsonb_array_elements(case when jsonb_typeof(t.config -> 'blocks') = 'array' then t.config -> 'blocks' else '[]'::jsonb end) b
      where s.profile_id = p.id and b ->> 'type' in ('hours', 'weekly')))
  end;

  return jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'default_language', p.default_language,
    'logo_path', p.logo_path,
    'status', p.status,
    'requests_new', (select count(*) from public.form_submissions f where f.profile_id = p.id and f.status = 'new'),
    'checklist', jsonb_build_array(
      jsonb_build_object('key', 'logo', 'done', p.logo_path is not null),
      jsonb_build_object('key', 'tagline', 'done', exists (
        select 1 from jsonb_each_text(p.tagline) x where length(trim(x.value)) > 0)),
      jsonb_build_object('key', 'tiles', 'done', visible_tiles >= 4),
      jsonb_build_object('key', 'bar', 'done', exists (
        select 1 from public.tiles t join public.screens s on s.id = t.screen_id
        where s.profile_id = p.id and t.in_action_bar and t.visible)),
      third,
      jsonb_build_object('key', 'published', 'done', p.status = 'published'),
      jsonb_build_object('key', 'qr', 'done', exists (
        select 1 from public.qr_codes q where q.profile_id = p.id and q.downloaded_at is not null)),
      jsonb_build_object('key', 'scan', 'done', exists (
        select 1 from public.events e where e.profile_id = p.id and e.kind = 'scan' and e.count > 0))
    ),
    'week', jsonb_build_object(
      'scan', coalesce((select sum(e.count) from public.events e
        where e.profile_id = p.id and e.day >= since and e.kind = 'scan'), 0),
      'taps', coalesce((select sum(e.count) from public.events e
        where e.profile_id = p.id and e.day >= since and e.kind not in ('scan', 'save_account')), 0)
    )
  );
end;
$$;

create or replace function public.run_retention()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  events_gone integer;
  stats_gone integer;
  reports_gone integer;
begin
  events_gone := public.purge_old_events();
  with gone as (
    delete from public.app_stats where day < (current_date - interval '24 months')::date returning 1
  ) select count(*) into stats_gone from gone;
  with gone as (
    delete from public.abuse_reports where status = 'closed' and closed_at < now() - interval '90 days' returning 1
  ) select count(*) into reports_gone from gone;
  delete from public.invite_attempts where attempted_at < now() - interval '1 day';
  delete from public.pin_attempts where window_start < now() - interval '1 hour';
  delete from public.open_signups where created_at < now() - interval '2 days';
  -- Richieste di licenza chiuse (approvate o rifiutate): 90 giorni, come i moduli.
  delete from public.license_requests where status <> 'new' and reviewed_at < now() - interval '90 days';
  delete from public.license_attempts where created_at < now() - interval '2 days';
  -- Fase 5 del sito: statistiche 24 mesi, messaggi chiusi 90 giorni.
  delete from public.site_visits where day < (current_date - interval '24 months')::date;
  delete from public.site_conversions where day < (current_date - interval '24 months')::date;
  delete from public.contact_messages where status = 'closed' and closed_at < now() - interval '90 days';
  delete from public.contact_attempts where created_at < now() - interval '2 days';
  -- Icona Modulo: richieste chiuse 90 giorni, mai chiuse 12 mesi.
  delete from public.form_submissions where status = 'closed' and closed_at < now() - interval '90 days';
  delete from public.form_submissions where created_at < now() - interval '12 months';
  delete from public.form_attempts where created_at < now() - interval '2 days';
  delete from public.form_copies where day < current_date - 2;
  return jsonb_build_object('events', events_gone, 'app_stats', stats_gone, 'reports', reports_gone);
end;
$$;
