-- Fase 4 del sito (docs/PIANO-SITO.md): pagine in 5 lingue. L'inglese sta alla
-- radice (donkeytap.com/prices…), quindi i suoi indirizzi non possono più
-- diventare nomi di pagine dei clienti. Le altre lingue stanno sotto
-- /es, /it, /de, /ru, già riservati dalla fase A.
--
-- Se una pagina di un cliente usasse già uno di questi nomi, la sua schermata
-- verrebbe coperta dalla pagina del sito: la migrazione si ferma e non cambia
-- nulla, così ce ne accorgiamo prima.
do $$
declare
  taken text;
begin
  select string_agg(slug, ', ') into taken
  from public.profiles
  where slug in ('prices', 'restaurants', 'holiday-rentals', 'qr-code-generator', 'faq', 'contact', 'legal-notice');
  if taken is not null then
    raise exception 'Indirizzi del sito già usati da pagine dei clienti: %', taken;
  end if;
end $$;

insert into public.reserved_slugs (slug) values
  ('prices'), ('restaurants'), ('holiday-rentals'), ('qr-code-generator'), ('faq'), ('contact'), ('legal-notice')
on conflict do nothing;
