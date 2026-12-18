-- G1 (primo pezzo): la casa o la sede indica la sua vetrina, cioè il profilo del
-- titolare con tutte le sedi. Il riquadro della casa mostra "di {vetrina}" e
-- porta lì. Schema confermato da Eros il 2026-12-18.

alter table public.profiles
  add column showcase_profile_id uuid references public.profiles (id) on delete set null,
  add constraint profiles_showcase_not_self check (showcase_profile_id is null or showcase_profile_id <> id);

grant insert (showcase_profile_id), update (showcase_profile_id) on public.profiles to authenticated;

-- La vetrina deve essere della stessa organizzazione.
create or replace function public.check_profile_showcase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.showcase_profile_id is not null and not exists (
    select 1 from public.profiles p
    where p.id = new.showcase_profile_id and p.organization_id = new.organization_id
  ) then
    raise exception 'La vetrina deve essere un profilo della stessa organizzazione'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_showcase_same_org
  before insert or update of showcase_profile_id, organization_id on public.profiles
  for each row execute function public.check_profile_showcase();
