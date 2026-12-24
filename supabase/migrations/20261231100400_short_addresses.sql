-- Fase A del sito (docs/PIANO-SITO.md, schema approvato da Eros il
-- 2026-12-24): le pagine si aprono da donkeytap.com/{nome}. Un indirizzo usato
-- una volta non si riassegna mai: né dopo 12 mesi, né se la pagina viene
-- eliminata. Si riusa lo storico del T1 (slug_history) invece di una tabella nuova.

-- Una pagina eliminata lascia i suoi indirizzi nello storico, senza pagina.
alter table public.slug_history alter column profile_id drop not null;
alter table public.slug_history drop constraint slug_history_profile_id_fkey;
alter table public.slug_history add constraint slug_history_profile_id_fkey
  foreign key (profile_id) references public.profiles (id) on delete set null;

create or replace function public.track_slug_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Un indirizzo già usato da un'altra pagina (anche eliminata) non si riprende mai.
  if exists (
    select 1 from public.slug_history h
    where h.old_slug = new.slug and h.profile_id is distinct from new.id
  ) then
    raise exception 'Lo slug % è già stato usato', new.slug using errcode = 'unique_violation';
  end if;

  -- La stessa pagina può tornare a un suo indirizzo di prima.
  delete from public.slug_history where old_slug = new.slug;

  if tg_op = 'UPDATE' and new.slug <> old.slug then
    insert into public.slug_history (old_slug, profile_id) values (old.slug, new.id)
    on conflict (old_slug) do update set profile_id = excluded.profile_id, changed_at = now();
  end if;
  return new;
end;
$$;

create or replace function public.retire_profile_slug()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.slug_history (old_slug, profile_id) values (old.slug, null)
  on conflict (old_slug) do update set profile_id = null, changed_at = now();
  return old;
end;
$$;
revoke all on function public.retire_profile_slug() from public, anon, authenticated;

create trigger profiles_retire_slug
  after delete on public.profiles
  for each row execute function public.retire_profile_slug();

create or replace function public.slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_slug ~ '^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$'
    and not public.is_reserved_slug(p_slug)
    and not exists (select 1 from public.profiles where slug = p_slug)
    and not exists (select 1 from public.slug_history where old_slug = p_slug)
$$;
revoke all on function public.slug_available(text) from public, anon;
grant execute on function public.slug_available(text) to authenticated;

-- Lingue e pagine del sito (fasi 2-4).
insert into public.reserved_slugs (slug) values
  ('es'), ('en'), ('it'), ('de'), ('ru'),
  ('prezzi'), ('ristoranti'), ('case-vacanza'), ('comuni'), ('generatore-qr'),
  ('domande'), ('faq'), ('contatti'), ('chi-siamo'), ('segnalatori'), ('agenti')
on conflict (slug) do nothing;
