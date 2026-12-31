-- Provvigioni libere (decisione di Eros del 2026-12-31, docs/PIANO-TERRITORI.md):
-- la percentuale di chi porta il cliente non è più fissa. Il tipo di partner
-- (partner_kinds) dà solo la proposta; l'admin la cambia per ogni partner e,
-- per accordi particolari, per ogni singolo cliente. La durata resta quella
-- del tipo (agente: finché il cliente paga). Le quote di zona erano già per agente.

alter table public.partners
  add column referral_percent numeric(5, 2) check (referral_percent >= 0 and referral_percent <= 50);
comment on column public.partners.referral_percent is
  'Percentuale sui clienti portati; null = proposta del tipo (partner_kinds.percent).';
alter table public.referrals
  add column percent numeric(5, 2) check (percent >= 0 and percent <= 50);
comment on column public.referrals.percent is
  'Accordo particolare per questo cliente; null = percentuale del partner.';

create or replace function public.compute_commissions(p_invoice uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invoices;
  total integer;
begin
  select * into inv from public.invoices where id = p_invoice;
  if inv.id is null or inv.kind <> 'invoice' or inv.organization_id is null or inv.subtotal_cents <= 0 then
    return;
  end if;

  -- Chi ha portato il cliente (un solo livello): percentuale dell'accordo, durata del tipo.
  insert into public.commissions (invoice_id, organization_id, partner_id, role, percent, base_cents, amount_cents, currency)
  select inv.id, inv.organization_id, r.partner_id, 'referral', x.pct, inv.subtotal_cents,
         round(inv.subtotal_cents * x.pct / 100), inv.currency
  from public.referrals r
  join public.partner_kinds k on k.kind = r.partner_kind
  join public.partners p on p.id = r.partner_id and p.active
  -- Accordo per questo cliente, poi accordo del partner, poi la proposta del tipo.
  cross join lateral (select coalesce(r.percent, p.referral_percent, k.percent) as pct) x
  where r.organization_id = inv.organization_id
    and x.pct > 0
    and (k.months is null or inv.issued_on < (r.created_at::date + make_interval(months => k.months))::date)
    and round(inv.subtotal_cents * x.pct / 100) <> 0;

  -- Quote di zona: per ogni provincia delle pagine pubblicate, la sua parte, e
  -- per ognuno dei suoi livelli con un agente attivo alla data della fattura.
  select count(*) into total from public.profiles
  where organization_id = inv.organization_id and status = 'published';
  if total = 0 then
    return;
  end if;
  insert into public.commissions (invoice_id, organization_id, partner_id, role, territory_id, percent, share,
                                  base_cents, amount_cents, currency)
  select inv.id, inv.organization_id, a.partner_id, 'territory', z.zone, a.percent, z.pages::numeric / total,
         inv.subtotal_cents, round(inv.subtotal_cents * (z.pages::numeric / total) * a.percent / 100), inv.currency
  from (
    select tp.id as zone, sum(pg.n)::integer as pages
    from (
      select territory_id, count(*) as n from public.profiles
      where organization_id = inv.organization_id and status = 'published' and territory_id is not null
      group by territory_id
    ) pg
    cross join lateral public.territory_path(pg.territory_id) tp
    group by tp.id
  ) z
  join public.territory_agents a on a.territory_id = z.zone
    and a.starts_on <= inv.issued_on and (a.ends_on is null or a.ends_on >= inv.issued_on)
  join public.partners p on p.id = a.partner_id and p.active
  where round(inv.subtotal_cents * (z.pages::numeric / total) * a.percent / 100) <> 0;
end;
$$;
revoke all on function public.compute_commissions(uuid) from public, anon, authenticated;

-- Percentuale di un partner sui clienti che porta: null torna alla proposta del tipo.
create or replace function public.admin_set_partner_percent(p_partner uuid, p_percent numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.partners set referral_percent = p_percent where id = p_partner;
  if not found then
    raise exception 'Partner sconosciuto' using errcode = 'no_data_found';
  end if;
  perform public.admin_log('partner.percent', 'partner', p_partner::text, jsonb_build_object('percent', p_percent));
end;
$$;
revoke all on function public.admin_set_partner_percent(uuid, numeric) from public, anon;
grant execute on function public.admin_set_partner_percent(uuid, numeric) to authenticated;

-- Accordo per un solo cliente: null torna alla percentuale del partner.
create or replace function public.admin_set_referral_percent(p_organization uuid, p_percent numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.referrals set percent = p_percent where organization_id = p_organization;
  if not found then
    raise exception 'Cliente senza partner' using errcode = 'no_data_found';
  end if;
  perform public.admin_log('referral.percent', 'organization', p_organization::text, jsonb_build_object('percent', p_percent));
end;
$$;
revoke all on function public.admin_set_referral_percent(uuid, numeric) from public, anon;
grant execute on function public.admin_set_referral_percent(uuid, numeric) to authenticated;

-- Chi ha portato il cliente e con quale accordo (scheda del cliente).
create or replace function public.admin_customer_referral(p_organization uuid)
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
      'partner_code', p.code, 'partner_email', u.email, 'partner_kind', r.partner_kind, 'source', r.source,
      'created_at', r.created_at, 'kind_percent', k.percent, 'kind_months', k.months,
      'partner_percent', p.referral_percent, 'percent', r.percent,
      'effective', coalesce(r.percent, p.referral_percent, k.percent)
    )
    from public.referrals r
    join public.partner_kinds k on k.kind = r.partner_kind
    left join public.partners p on p.id = r.partner_id
    left join auth.users u on u.id = p.user_id
    where r.organization_id = p_organization
  );
end;
$$;
revoke all on function public.admin_customer_referral(uuid) from public, anon;
grant execute on function public.admin_customer_referral(uuid) to authenticated;

-- Elenco dei partner con la percentuale dell'accordo e la proposta del tipo.
create or replace function public.admin_list_partners()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'email', u.email, 'kind', p.kind, 'code', p.code, 'active', p.active,
      'created_at', p.created_at,
      'clients', (select count(*) from public.referrals r where r.partner_id = p.id),
      'referral_percent', p.referral_percent, 'kind_percent', k.percent, 'kind_months', k.months
    ) order by p.created_at desc)
    from public.partners p
    join auth.users u on u.id = p.user_id
    join public.partner_kinds k on k.kind = p.kind
  ), '[]'::jsonb);
end;
$$;
