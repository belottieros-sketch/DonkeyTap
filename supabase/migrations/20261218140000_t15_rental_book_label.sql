-- C3 (decisione di Eros, 2026-12-18): l'icona di prenotazione delle case
-- vacanza si chiama "Prenota", non "Prenota di nuovo": il proprietario può
-- avere altre case. Aggiorna il modello "rental".
update public.templates
set definition = replace(replace(replace(replace(replace(
  definition::text,
  '"Volver a reservar"', '"Reservar"'),
  '"Book again"', '"Book"'),
  '"Prenota di nuovo"', '"Prenota"'),
  '"Wieder buchen"', '"Buchen"'),
  '"Забронировать снова"', '"Забронировать"')::jsonb
where key = 'rental';
