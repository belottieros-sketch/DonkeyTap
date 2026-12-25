-- Menu «Per chi è» completo e Soluzioni su misura (decisioni di Eros del
-- 2026-12-25): nuove pagine del sito in inglese alla radice. Gli indirizzi
-- non si possono più usare come nome di una pagina DonkeyTap. Le altre lingue
-- stanno sotto /es, /it, /de, /ru e non toccano gli indirizzi dei clienti.
do $$
declare
  taken text;
begin
  select string_agg(slug, ', ') into taken
  from public.profiles
  where slug in ('town-halls', 'businesses', 'professionals', 'hotels', 'custom-software');
  if taken is not null then
    raise exception 'Indirizzi del sito già usati da una pagina: %', taken;
  end if;
end $$;

insert into public.reserved_slugs (slug) values
  ('town-halls'), ('businesses'), ('professionals'), ('hotels'), ('custom-software')
on conflict do nothing;
