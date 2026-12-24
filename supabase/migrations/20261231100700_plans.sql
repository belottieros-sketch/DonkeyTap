-- Piani e prezzi del sito (decisione di Eros del 2026-12-24, docs/PIANO-SITO.md).
-- Quattro piani: Free, Pro, Business, Enterprise. I prezzi sono dati, non
-- codice: si cambiano dall'admin (Impostazioni). Ogni prezzo è impostato per
-- valuta (nessuna conversione automatica): il visitatore sceglie la sua tra
-- quelle presenti. Prezzi in centesimi al mese, IVA esclusa.
-- Il pagamento online arriva con Stripe (Fase 2): oggi Pro e Business si
-- attivano scrivendo, e l'admin accende i moduli e il limite di pagine.

create table public.plans (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,30}$'),
  position integer not null default 0,
  -- Pagine (attività) comprese; null = nessun limite (Enterprise).
  max_profiles integer check (max_profiles is null or max_profiles between 1 and 1000),
  -- Prezzo su richiesta: niente cifre, pulsante «Contattaci».
  contact_only boolean not null default false,
  visible boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.plan_prices (
  plan_key text not null references public.plans (key) on delete cascade,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- Prezzo al mese pagando l'anno intero.
  yearly_monthly_cents integer not null check (yearly_monthly_cents between 0 and 10000000),
  -- Prezzo al mese pagando mese per mese.
  monthly_cents integer not null check (monthly_cents between 0 and 10000000),
  updated_at timestamptz not null default now(),
  primary key (plan_key, currency)
);

-- Nessuno legge o scrive direttamente: si passa dalle funzioni qui sotto.
alter table public.plans enable row level security;
alter table public.plan_prices enable row level security;

insert into public.plans (key, position, max_profiles, contact_only) values
  ('free', 1, 1, false),
  ('pro', 2, 1, false),
  ('business', 3, 3, false),
  ('enterprise', 4, null, true);

insert into public.plan_prices (plan_key, currency, yearly_monthly_cents, monthly_cents) values
  ('pro', 'EUR', 1000, 1200),
  ('business', 'EUR', 1200, 1500);

-- Lettura pubblica (pagina Prezzi): solo i piani visibili, con i loro prezzi.
create or replace function public.get_public_plans()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'key', p.key,
    'maxProfiles', p.max_profiles,
    'contactOnly', p.contact_only,
    'prices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'currency', pp.currency,
        'yearly', pp.yearly_monthly_cents,
        'monthly', pp.monthly_cents
      ) order by pp.currency)
      from public.plan_prices pp where pp.plan_key = p.key
    ), '[]'::jsonb)
  ) order by p.position, p.key), '[]'::jsonb)
  from public.plans p
  where p.visible;
$$;
revoke all on function public.get_public_plans() from public;
grant execute on function public.get_public_plans() to anon, authenticated;

-- Admin: tutti i piani, anche quelli nascosti.
create or replace function public.admin_get_plans()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'key', p.key,
      'maxProfiles', p.max_profiles,
      'contactOnly', p.contact_only,
      'visible', p.visible,
      'prices', coalesce((
        select jsonb_agg(jsonb_build_object(
          'currency', pp.currency,
          'yearly', pp.yearly_monthly_cents,
          'monthly', pp.monthly_cents
        ) order by pp.currency)
        from public.plan_prices pp where pp.plan_key = p.key
      ), '[]'::jsonb)
    ) order by p.position, p.key), '[]'::jsonb)
    from public.plans p
  );
end;
$$;
revoke all on function public.admin_get_plans() from public, anon;
grant execute on function public.admin_get_plans() to authenticated;

create or replace function public.admin_set_plan(p_key text, p_visible boolean, p_max_profiles integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.plans
     set visible = p_visible, max_profiles = p_max_profiles, updated_at = now()
   where key = p_key;
  if not found then
    raise exception 'Piano sconosciuto' using errcode = 'check_violation';
  end if;
  perform public.admin_log('plan.update', 'plan', p_key,
    jsonb_build_object('visible', p_visible, 'max_profiles', p_max_profiles));
end;
$$;
revoke all on function public.admin_set_plan(text, boolean, integer) from public, anon;
grant execute on function public.admin_set_plan(text, boolean, integer) to authenticated;

-- Aggiunge o cambia il prezzo di un piano in una valuta.
create or replace function public.admin_set_plan_price(p_key text, p_currency text, p_yearly integer, p_monthly integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if exists (select 1 from public.plans where key = p_key and contact_only) then
    raise exception 'Piano su richiesta: niente prezzi' using errcode = 'check_violation';
  end if;
  insert into public.plan_prices (plan_key, currency, yearly_monthly_cents, monthly_cents)
  values (p_key, upper(p_currency), p_yearly, p_monthly)
  on conflict (plan_key, currency) do update
    set yearly_monthly_cents = excluded.yearly_monthly_cents,
        monthly_cents = excluded.monthly_cents,
        updated_at = now();
  perform public.admin_log('plan.price', 'plan', p_key,
    jsonb_build_object('currency', upper(p_currency), 'yearly', p_yearly, 'monthly', p_monthly));
end;
$$;
revoke all on function public.admin_set_plan_price(text, text, integer, integer) from public, anon;
grant execute on function public.admin_set_plan_price(text, text, integer, integer) to authenticated;

create or replace function public.admin_delete_plan_price(p_key text, p_currency text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  delete from public.plan_prices where plan_key = p_key and currency = upper(p_currency);
  perform public.admin_log('plan.price_delete', 'plan', p_key, jsonb_build_object('currency', upper(p_currency)));
end;
$$;
revoke all on function public.admin_delete_plan_price(text, text) from public, anon;
grant execute on function public.admin_delete_plan_price(text, text) to authenticated;
