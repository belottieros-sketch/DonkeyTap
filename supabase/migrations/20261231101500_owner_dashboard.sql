-- Panoramica del proprietario (docs/PIANO-PANORAMICA.md, ok di Eros del 2026-12-31):
-- numeri della piattaforma, clienti, abbonamenti segnati a mano, fatture emesse da
-- noi (numerate dal database, mai modificate né cancellate), costi e margine.
-- Tutto solo per is_platform_admin() (sessione aal2), ogni modifica nel registro.

-- ---------------------------------------------------------------------------
-- Emittente delle fatture (una sola riga): si cambia qui, non nel codice
-- (es. società spostata in UK o CH nel 2027).
-- ---------------------------------------------------------------------------

create table public.billing_issuer (
  id boolean primary key default true check (id),
  name text not null default '' check (char_length(name) <= 160),
  tax_id text not null default '' check (char_length(tax_id) <= 40),
  address text not null default '' check (char_length(address) <= 200),
  postal_code text not null default '' check (char_length(postal_code) <= 20),
  city text not null default '' check (char_length(city) <= 100),
  country text not null default 'ES' check (country ~ '^[A-Z]{2}$'),
  email text not null default '' check (char_length(email) <= 160),
  invoice_series text not null default 'DT' check (invoice_series ~ '^[A-Z0-9]{1,8}$'),
  default_tax_name text not null default 'IGIC' check (char_length(default_tax_name) between 1 and 20),
  default_tax_rate numeric(5,2) not null default 7 check (default_tax_rate between 0 and 50),
  default_currency text not null default 'EUR' check (default_currency ~ '^[A-Z]{3}$'),
  footer text not null default '' check (char_length(footer) <= 600),
  updated_at timestamptz not null default now()
);
insert into public.billing_issuer (id) values (true);

-- ---------------------------------------------------------------------------
-- Dati di fatturazione del cliente (uno per organizzazione)
-- ---------------------------------------------------------------------------

create table public.billing_profiles (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  legal_name text not null check (char_length(btrim(legal_name)) between 1 and 160),
  tax_id text not null default '' check (char_length(tax_id) <= 40),
  address text not null default '' check (char_length(address) <= 200),
  postal_code text not null default '' check (char_length(postal_code) <= 20),
  city text not null default '' check (char_length(city) <= 100),
  country text not null default 'ES' check (country ~ '^[A-Z]{2}$'),
  email text not null default '' check (char_length(email) <= 160),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Abbonamenti: oggi segnati a mano dall'admin; con Stripe (Fase 2) li riempie il webhook.
-- ---------------------------------------------------------------------------

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  plan_key text not null references public.plans (key),
  period text not null check (period in ('monthly', 'yearly')),
  amount_cents integer not null check (amount_cents between 0 and 100000000),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  starts_on date not null default current_date,
  renews_on date,
  ends_on date,
  status text not null default 'active' check (status in ('active', 'ended')),
  source text not null default 'manual' check (source in ('manual', 'stripe')),
  external_id text check (external_id is null or char_length(external_id) <= 120),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);
create index subscriptions_org on public.subscriptions (organization_id);

-- ---------------------------------------------------------------------------
-- Fatture: numero progressivo per serie e anno, assegnato dal database. Una fattura
-- emessa non cambia e non si cancella: si annulla con una rettificativa (serie + «R»).
-- Restano anche se l'organizzazione viene cancellata (dati copiati nella fattura).
-- ---------------------------------------------------------------------------

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'invoice' check (kind in ('invoice', 'credit')),
  series text not null check (series ~ '^[A-Z0-9]{1,9}$'),
  year integer not null check (year between 2020 and 2200),
  number integer not null check (number >= 1),
  code text not null unique,
  issued_on date not null,
  organization_id uuid references public.organizations (id) on delete set null,
  customer jsonb not null,
  issuer jsonb not null,
  lines jsonb not null,
  tax_name text not null,
  tax_rate numeric(5,2) not null check (tax_rate between 0 and 50),
  subtotal_cents bigint not null,
  tax_cents bigint not null,
  total_cents bigint not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'issued' check (status in ('issued', 'paid', 'cancelled')),
  paid_on date,
  corrects uuid references public.invoices (id),
  note text not null default '' check (char_length(note) <= 600),
  created_at timestamptz not null default now(),
  unique (series, year, number)
);
create index invoices_org on public.invoices (organization_id);
create index invoices_issued on public.invoices (issued_on);

create or replace function public.invoices_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Una fattura emessa non si cancella' using errcode = 'DT010';
  end if;
  if (new.kind, new.series, new.year, new.number, new.code, new.issued_on, new.customer, new.issuer,
      new.lines, new.tax_name, new.tax_rate, new.subtotal_cents, new.tax_cents, new.total_cents,
      new.currency, new.corrects, new.note, new.created_at)
     is distinct from
     (old.kind, old.series, old.year, old.number, old.code, old.issued_on, old.customer, old.issuer,
      old.lines, old.tax_name, old.tax_rate, old.subtotal_cents, old.tax_cents, old.total_cents,
      old.currency, old.corrects, old.note, old.created_at)
     or (new.organization_id is distinct from old.organization_id and new.organization_id is not null) then
    raise exception 'Una fattura emessa non si modifica' using errcode = 'DT010';
  end if;
  return new;
end;
$$;

create trigger invoices_guard before update or delete on public.invoices
  for each row execute function public.invoices_guard();

-- ---------------------------------------------------------------------------
-- Costi della piattaforma
-- ---------------------------------------------------------------------------

create table public.costs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  category text not null default 'other'
    check (category in ('hosting', 'email', 'legal', 'marketing', 'commissions', 'other')),
  amount_cents integer not null check (amount_cents between 0 and 100000000),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  frequency text not null check (frequency in ('one_off', 'monthly', 'yearly')),
  starts_on date not null default current_date,
  ends_on date,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);

-- ---------------------------------------------------------------------------
-- Organizzazioni cancellate: solo un contatore per giorno, nessun dato identificativo.
-- ---------------------------------------------------------------------------

create table public.org_deletions (
  day date primary key,
  count integer not null default 0 check (count >= 0)
);

create or replace function public.count_org_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.org_deletions (day, count) values (current_date, 1)
  on conflict (day) do update set count = public.org_deletions.count + 1;
  return old;
end;
$$;
revoke all on function public.count_org_deletion() from public, anon, authenticated;

create trigger organizations_count_deletion after delete on public.organizations
  for each row execute function public.count_org_deletion();

-- ---------------------------------------------------------------------------
-- Permessi: solo l'admin con doppio fattore; registro delle modifiche.
-- ---------------------------------------------------------------------------

alter table public.billing_issuer enable row level security;
alter table public.billing_profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.costs enable row level security;
alter table public.org_deletions enable row level security;
revoke all on public.billing_issuer, public.billing_profiles, public.subscriptions,
  public.invoices, public.costs, public.org_deletions from public, anon, authenticated;

grant select, update on public.billing_issuer to authenticated;
grant select, insert, update, delete on public.billing_profiles, public.subscriptions, public.costs to authenticated;
grant select on public.invoices to authenticated;

create policy "admin: emittente" on public.billing_issuer
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy "admin: dati di fatturazione" on public.billing_profiles
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy "admin: abbonamenti" on public.subscriptions
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy "admin: costi" on public.costs
  for all to authenticated using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy "admin: fatture" on public.invoices
  for select to authenticated using (public.is_platform_admin());

create or replace function public.log_billing_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target text;
begin
  if (select auth.uid()) is null then
    return coalesce(new, old);
  end if;
  target := case tg_table_name
    when 'billing_issuer' then 'issuer'
    when 'billing_profiles' then to_jsonb(coalesce(new, old)) ->> 'organization_id'
    else to_jsonb(coalesce(new, old)) ->> 'id'
  end;
  perform public.admin_log(tg_table_name || '.' || lower(tg_op), tg_table_name, target, '{}'::jsonb);
  return coalesce(new, old);
end;
$$;
revoke all on function public.log_billing_change() from public, anon, authenticated;

create trigger billing_issuer_log after update on public.billing_issuer
  for each row execute function public.log_billing_change();
create trigger billing_profiles_log after insert or update or delete on public.billing_profiles
  for each row execute function public.log_billing_change();
create trigger subscriptions_log after insert or update or delete on public.subscriptions
  for each row execute function public.log_billing_change();
create trigger costs_log after insert or update or delete on public.costs
  for each row execute function public.log_billing_change();

create trigger billing_issuer_updated_at before update on public.billing_issuer
  for each row execute function public.set_updated_at();
create trigger billing_profiles_updated_at before update on public.billing_profiles
  for each row execute function public.set_updated_at();
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();
create trigger costs_updated_at before update on public.costs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Fatture: emissione, pagamento, annullamento
-- ---------------------------------------------------------------------------

-- Righe: 1–20, {description 1–200, quantity > 0, unit_cents intero}.
create or replace function public.is_valid_invoice_lines(p_lines jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_lines) = 'array'
    and jsonb_array_length(p_lines) between 1 and 20
    and not exists (
      select 1 from jsonb_array_elements(p_lines) l
      where jsonb_typeof(l) <> 'object'
        or jsonb_typeof(l -> 'description') <> 'string'
        or char_length(btrim(l ->> 'description')) not between 1 and 200
        or jsonb_typeof(l -> 'quantity') <> 'number'
        or (l ->> 'quantity')::numeric <= 0 or (l ->> 'quantity')::numeric > 10000
        or jsonb_typeof(l -> 'unit_cents') <> 'number'
        or (l ->> 'unit_cents')::numeric <> trunc((l ->> 'unit_cents')::numeric)
        or abs((l ->> 'unit_cents')::numeric) > 100000000
    )
$$;

create or replace function public.insert_invoice(
  p_kind text, p_series text, p_issued_on date, p_org uuid, p_customer jsonb, p_issuer jsonb,
  p_lines jsonb, p_tax_name text, p_tax_rate numeric, p_currency text, p_note text, p_corrects uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  y integer := extract(year from p_issued_on)::integer;
  n integer;
  last_day date;
  sub bigint;
  tax bigint;
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('invoice:' || p_series || ':' || y));
  select coalesce(max(number), 0) + 1, max(issued_on) into n, last_day
  from public.invoices where series = p_series and year = y;
  -- Numeri correlativi: una fattura non può avere una data prima dell'ultima della serie.
  if last_day is not null and p_issued_on < last_day then
    raise exception 'La data è prima dell''ultima fattura della serie' using errcode = 'DT011';
  end if;
  select coalesce(sum(round((l ->> 'quantity')::numeric * (l ->> 'unit_cents')::numeric)), 0)::bigint
    into sub from jsonb_array_elements(p_lines) l;
  tax := round(sub * p_tax_rate / 100)::bigint;
  insert into public.invoices (kind, series, year, number, code, issued_on, organization_id, customer,
    issuer, lines, tax_name, tax_rate, subtotal_cents, tax_cents, total_cents, currency, note, corrects)
  values (p_kind, p_series, y, n, p_series || '-' || y || '-' || lpad(n::text, 4, '0'), p_issued_on, p_org,
    p_customer, p_issuer, p_lines, p_tax_name, p_tax_rate, sub, tax, sub + tax, p_currency,
    coalesce(p_note, ''), p_corrects)
  returning id into new_id;
  perform public.admin_log('invoice.' || p_kind, 'invoice', new_id::text,
    jsonb_build_object('code', p_series || '-' || y || '-' || lpad(n::text, 4, '0'), 'total_cents', sub + tax));
  return new_id;
end;
$$;
revoke all on function public.insert_invoice(text, text, date, uuid, jsonb, jsonb, jsonb, text, numeric, text, text, uuid)
  from public, anon, authenticated;

create or replace function public.admin_issue_invoice(
  p_org uuid, p_issued_on date, p_lines jsonb, p_tax_name text, p_tax_rate numeric,
  p_currency text, p_note text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  iss public.billing_issuer;
  bp public.billing_profiles;
  org public.organizations;
begin
  perform public.require_admin();
  select * into iss from public.billing_issuer where id;
  if btrim(iss.name) = '' or btrim(iss.tax_id) = '' then
    raise exception 'Mancano i dati dell''emittente' using errcode = 'DT012';
  end if;
  select * into org from public.organizations where id = p_org;
  if org.id is null then
    raise exception 'Organizzazione non trovata' using errcode = 'no_data_found';
  end if;
  if not public.is_valid_invoice_lines(p_lines)
     or p_issued_on is null or p_issued_on > current_date + 1
     or p_tax_name is null or char_length(btrim(p_tax_name)) not between 1 and 20
     or p_tax_rate is null or p_tax_rate not between 0 and 50
     or p_currency is null or p_currency !~ '^[A-Z]{3}$'
     or char_length(coalesce(p_note, '')) > 600 then
    raise exception 'Fattura non valida' using errcode = 'check_violation';
  end if;
  select * into bp from public.billing_profiles where organization_id = p_org;
  return public.insert_invoice('invoice', iss.invoice_series, p_issued_on, p_org,
    jsonb_build_object(
      'name', coalesce(bp.legal_name, org.name), 'tax_id', coalesce(bp.tax_id, ''),
      'address', coalesce(bp.address, ''), 'postal_code', coalesce(bp.postal_code, ''),
      'city', coalesce(bp.city, ''), 'country', coalesce(bp.country, org.country),
      'email', coalesce(bp.email, '')),
    jsonb_build_object(
      'name', iss.name, 'tax_id', iss.tax_id, 'address', iss.address, 'postal_code', iss.postal_code,
      'city', iss.city, 'country', iss.country, 'email', iss.email, 'footer', iss.footer),
    (select jsonb_agg(jsonb_build_object('description', btrim(l ->> 'description'),
       'quantity', (l -> 'quantity'), 'unit_cents', (l -> 'unit_cents'))) from jsonb_array_elements(p_lines) l),
    btrim(p_tax_name), p_tax_rate, p_currency, btrim(coalesce(p_note, '')), null);
end;
$$;
revoke all on function public.admin_issue_invoice(uuid, date, jsonb, text, numeric, text, text) from public, anon;
grant execute on function public.admin_issue_invoice(uuid, date, jsonb, text, numeric, text, text) to authenticated;

create or replace function public.admin_set_invoice_paid(p_id uuid, p_paid_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invoices;
begin
  perform public.require_admin();
  select * into inv from public.invoices where id = p_id for update;
  if inv.id is null or inv.kind <> 'invoice' or inv.status = 'cancelled' then
    raise exception 'Fattura non modificabile' using errcode = 'DT010';
  end if;
  update public.invoices
  set status = case when p_paid_on is null then 'issued' else 'paid' end, paid_on = p_paid_on
  where id = p_id;
  perform public.admin_log(case when p_paid_on is null then 'invoice.unpaid' else 'invoice.paid' end,
    'invoice', p_id::text, jsonb_build_object('code', inv.code));
end;
$$;
revoke all on function public.admin_set_invoice_paid(uuid, date) from public, anon;
grant execute on function public.admin_set_invoice_paid(uuid, date) to authenticated;

-- Annulla: rettificativa con gli importi negativi (serie + «R») e originale «cancelled».
create or replace function public.admin_cancel_invoice(p_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invoices;
  new_id uuid;
begin
  perform public.require_admin();
  select * into inv from public.invoices where id = p_id for update;
  if inv.id is null or inv.kind <> 'invoice' or inv.status = 'cancelled' then
    raise exception 'Fattura non annullabile' using errcode = 'DT010';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 300 then
    raise exception 'Motivo mancante' using errcode = 'check_violation';
  end if;
  new_id := public.insert_invoice('credit', inv.series || 'R', greatest(current_date, inv.issued_on),
    inv.organization_id, inv.customer, inv.issuer,
    (select jsonb_agg(jsonb_build_object('description', l ->> 'description', 'quantity', l -> 'quantity',
       'unit_cents', -((l ->> 'unit_cents')::bigint))) from jsonb_array_elements(inv.lines) l),
    inv.tax_name, inv.tax_rate, inv.currency, btrim(p_reason), inv.id);
  update public.invoices set status = 'cancelled' where id = p_id;
  return new_id;
end;
$$;
revoke all on function public.admin_cancel_invoice(uuid, text) from public, anon;
grant execute on function public.admin_cancel_invoice(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Panoramica e clienti
-- ---------------------------------------------------------------------------

-- Costo di una voce in un periodo: una tantum se cade nel periodo; mensili e annuali
-- divisi per giorno (mensile × 12 / 365, annuale / 365) sui giorni in cui la voce vale.
create or replace function public.cost_in_period(c public.costs, p_from date, p_to date)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when c.frequency = 'one_off' then
      case when c.starts_on between p_from and p_to then c.amount_cents::numeric else 0 end
    else
      greatest(0, least(p_to, coalesce(c.ends_on, p_to)) - greatest(p_from, c.starts_on) + 1)
      * c.amount_cents::numeric * (case when c.frequency = 'monthly' then 12 else 1 end) / 365
  end
$$;

create or replace function public.admin_overview(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  f date := least(coalesce(p_from, current_date - 29), coalesce(p_to, current_date));
  t date := coalesce(p_to, current_date);
  active_since date := t - 29;
begin
  perform public.require_admin();
  return jsonb_build_object(
    'from', f, 'to', t,
    'economy', coalesce((
      select jsonb_agg(jsonb_build_object(
        'currency', cur,
        'invoiced', coalesce((select sum(subtotal_cents) from public.invoices where currency = cur and issued_on between f and t), 0),
        'tax', coalesce((select sum(tax_cents) from public.invoices where currency = cur and issued_on between f and t), 0),
        'total', coalesce((select sum(total_cents) from public.invoices where currency = cur and issued_on between f and t), 0),
        'collected', coalesce((select sum(total_cents) from public.invoices where currency = cur and status = 'paid' and paid_on between f and t), 0),
        'unpaid', coalesce((select sum(total_cents) from public.invoices where currency = cur and kind = 'invoice' and status = 'issued'), 0),
        'costs', coalesce((select round(sum(public.cost_in_period(c, f, t))) from public.costs c where c.currency = cur), 0),
        'mrr', coalesce((select round(sum(case when period = 'monthly' then amount_cents else amount_cents / 12.0 end))
                         from public.subscriptions where currency = cur and status = 'active'
                           and starts_on <= t and (ends_on is null or ends_on >= t)), 0)
      ) order by cur)
      from (
        select currency cur from public.invoices
        union select currency from public.costs
        union select currency from public.subscriptions where status = 'active'
      ) k
    ), '[]'::jsonb),
    'paying', (select count(distinct organization_id) from public.subscriptions
               where status = 'active' and starts_on <= t and (ends_on is null or ends_on >= t)),
    'owners', jsonb_build_object(
      'organizations', (select count(*) from public.organizations where created_at::date <= t),
      'new', (select count(*) from public.organizations where created_at::date between f and t),
      'deleted', (select coalesce(sum(count), 0) from public.org_deletions where day between f and t),
      'published', (select count(*) from public.profiles where status = 'published'),
      'draft', (select count(*) from public.profiles where status = 'draft'),
      'suspended', (select count(*) from public.profiles where status = 'suspended'),
      'active', (select count(distinct e.profile_id) from public.events e
                 where e.day between active_since and t and e.count > 0),
      'new_published', (select count(*) from public.profiles where first_published_at::date between f and t)
    ),
    'guests', jsonb_build_object(
      'accounts', (select count(*) from auth.users u
                   where not exists (select 1 from public.organization_members m where m.user_id = u.id)),
      'new', (select count(*) from auth.users u where u.created_at::date between f and t
                and not exists (select 1 from public.organization_members m where m.user_id = u.id)),
      'installs', (select coalesce(sum(count), 0) from public.app_stats where kind = 'install' and day between f and t),
      'saved', (select coalesce(sum(count), 0) from public.events where kind = 'save_account' and day between f and t)
    ),
    'usage', jsonb_build_object(
      'scans', (select coalesce(sum(count), 0) from public.events where kind = 'scan' and day between f and t),
      'taps', (select coalesce(sum(count), 0) from public.events where kind not in ('scan', 'save_account') and day between f and t),
      'weeks', coalesce((
        select jsonb_agg(jsonb_build_object('week', w, 'scans', s, 'taps', tp) order by w)
        from (
          select date_trunc('week', day)::date w,
            sum(count) filter (where kind = 'scan')::int s,
            sum(count) filter (where kind not in ('scan', 'save_account'))::int tp
          from public.events where day between f and t group by 1
        ) x
      ), '[]'::jsonb)
    ),
    'sources', jsonb_build_object(
      'signup', coalesce((
        select jsonb_agg(jsonb_build_object('key', signup_source, 'count', n) order by n desc, signup_source)
        from (select signup_source, count(*)::int n from public.organizations
              where created_at::date between f and t group by signup_source) x
      ), '[]'::jsonb),
      'came_from', coalesce((
        select jsonb_agg(jsonb_build_object('key', k, 'count', n) order by n desc, k)
        from (select coalesce(came_from, 'unknown') k, count(*)::int n from public.organizations
              where created_at::date between f and t group by 1) x
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.admin_overview(date, date) from public, anon;
grant execute on function public.admin_overview(date, date) to authenticated;

-- Clienti: filtro all / paying / free / inactive, ricerca per nome o email.
create or replace function public.admin_list_customers(p_filter text, p_search text, p_limit integer default 200)
returns table (
  id uuid, name text, owner_email text, created_at timestamptz, signup_source text,
  plan_key text, sub_amount_cents integer, sub_currency text, sub_period text,
  pages integer, published integer, profile_limit integer,
  scans_30 integer, taps_30 integer, first_published timestamptz, last_activity date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform public.require_admin();
  return query
  select * from (
    select o.id, o.name,
      (select u.email::text from public.organization_members m join auth.users u on u.id = m.user_id
       where m.organization_id = o.id and m.role = 'owner' order by m.created_at limit 1) as owner_email,
      o.created_at, o.signup_source,
      s.plan_key, s.amount_cents as sub_amount_cents, s.currency as sub_currency, s.period as sub_period,
      (select count(*)::int from public.profiles p where p.organization_id = o.id) as pages,
      (select count(*)::int from public.profiles p where p.organization_id = o.id and p.status = 'published') as published,
      o.profile_limit,
      (select coalesce(sum(e.count), 0)::int from public.events e join public.profiles p on p.id = e.profile_id
       where p.organization_id = o.id and e.kind = 'scan' and e.day > current_date - 30) as scans_30,
      (select coalesce(sum(e.count), 0)::int from public.events e join public.profiles p on p.id = e.profile_id
       where p.organization_id = o.id and e.kind not in ('scan', 'save_account') and e.day > current_date - 30) as taps_30,
      (select min(p.first_published_at) from public.profiles p where p.organization_id = o.id) as first_published,
      (select max(e.day) from public.events e join public.profiles p on p.id = e.profile_id
       where p.organization_id = o.id and e.count > 0) as last_activity
    from public.organizations o
    left join lateral (
      select x.plan_key, x.amount_cents, x.currency, x.period from public.subscriptions x
      where x.organization_id = o.id and x.status = 'active' and x.starts_on <= current_date
        and (x.ends_on is null or x.ends_on >= current_date)
      order by x.starts_on desc limit 1
    ) s on true
  ) c
  where (coalesce(p_filter, 'all') = 'all'
      or (p_filter = 'paying' and c.plan_key is not null)
      or (p_filter = 'free' and c.plan_key is null)
      or (p_filter = 'inactive' and (c.last_activity is null or c.last_activity <= current_date - 30)))
    and (q is null or c.name ilike '%' || q || '%' or coalesce(c.owner_email, '') ilike '%' || q || '%')
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
end;
$$;
revoke all on function public.admin_list_customers(text, text, integer) from public, anon;
grant execute on function public.admin_list_customers(text, text, integer) to authenticated;

-- Scheda del cliente: organizzazione, persone, pagine.
create or replace function public.admin_get_customer(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (
    select jsonb_build_object(
      'id', o.id, 'name', o.name, 'country', o.country, 'currency', o.currency,
      'created_at', o.created_at, 'signup_source', o.signup_source, 'came_from', o.came_from,
      'profile_limit', o.profile_limit,
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('email', u.email, 'role', m.role) order by m.role desc, u.email)
        from public.organization_members m join auth.users u on u.id = m.user_id where m.organization_id = o.id
      ), '[]'::jsonb),
      'pages', coalesce((
        select jsonb_agg(jsonb_build_object('id', p.id, 'slug', p.slug, 'name', p.name, 'status', p.status) order by p.created_at)
        from public.profiles p where p.organization_id = o.id
      ), '[]'::jsonb)
    )
    from public.organizations o where o.id = p_org
  );
end;
$$;
revoke all on function public.admin_get_customer(uuid) from public, anon;
grant execute on function public.admin_get_customer(uuid) to authenticated;
