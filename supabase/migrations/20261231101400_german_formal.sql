-- Tedesco con «Sie» anche nei testi salvati nel database (decisione di Eros
-- del 2026-12-25: sito, app ed email usano tutti la forma di cortesia).
-- Cambia solo i modelli per le pagine nuove e la descrizione di un modulo:
-- le pagine già create restano come le ha scritte il titolare.

update public.templates
set definition = replace(replace(replace(replace(definition::text,
    'Check-in ab 15:00 Uhr. Schreib uns, wenn du unterwegs bist.', 'Check-in ab 15:00 Uhr. Schreiben Sie uns, wenn Sie unterwegs sind.'),
    'So kommst du rein', 'So kommen Sie hinein'),
    'Öffne die Schlüsselbox mit dem Code', 'Öffnen Sie die Schlüsselbox mit dem Code'),
    'Schreib hier, wie sie funktioniert.', 'Schreiben Sie hier, wie sie funktioniert.')::jsonb
where key = 'rental';

update public.modules
set descriptions = jsonb_set(descriptions, '{de}', '"Entfernt das DonkeyTap-Logo von Ihrem Bildschirm."')
where key = 'no_branding';
