-- Fase 3 del sito (docs/PIANO-SITO.md): pagina /aviso-legal (LSSI).
-- 1. L'indirizzo diventa riservato: nessuna pagina nuova può prenderlo.
-- 2. Testo SEGNAPOSTO in legal_documents: lo scriverà un professionista.

insert into public.reserved_slugs (slug) values ('aviso-legal'), ('aviso'), ('note-legali')
on conflict (slug) do nothing;

insert into public.legal_documents (key, version, title, body) values
  ('legal_notice', 1,
   '{"es":"Aviso legal","en":"Legal notice","it":"Note legali","de":"Impressum","ru":"Правовая информация"}',
   '{"es":"[TEXTO PROVISIONAL – lo redactará un profesional antes del lanzamiento]\n\nTitular del sitio: [RAZÓN SOCIAL]\nNIF: [NIF]\nDomicilio: [DIRECCIÓN]\nEmail: info@donkeytap.com\nDatos registrales: [REGISTRO MERCANTIL, TOMO, FOLIO, HOJA]\n\nDonkeyTap es un producto de Donkey Lab.",
     "en":"[PLACEHOLDER TEXT – to be written by a professional before launch]\n\nSite owner: [COMPANY NAME]\nTax ID: [NIF]\nAddress: [ADDRESS]\nEmail: info@donkeytap.com\nRegistry details: [COMPANY REGISTRY]\n\nDonkeyTap is a Donkey Lab product.",
     "it":"[TESTO SEGNAPOSTO – lo scriverà un professionista prima del lancio]\n\nTitolare del sito: [RAGIONE SOCIALE]\nNIF: [NIF]\nSede: [INDIRIZZO]\nEmail: info@donkeytap.com\nDati del registro: [REGISTRO MERCANTIL, TOMO, FOLIO, HOJA]\n\nDonkeyTap è un prodotto Donkey Lab.",
     "de":"[PLATZHALTERTEXT – wird vor dem Start von einer Fachperson verfasst]\n\nBetreiber: [FIRMENNAME]\nSteuernummer: [NIF]\nAnschrift: [ADRESSE]\nE-Mail: info@donkeytap.com\nRegisterangaben: [HANDELSREGISTER]\n\nDonkeyTap ist ein Produkt von Donkey Lab.",
     "ru":"[ВРЕМЕННЫЙ ТЕКСТ – перед запуском его подготовит юрист]\n\nВладелец сайта: [НАЗВАНИЕ КОМПАНИИ]\nNIF: [NIF]\nАдрес: [АДРЕС]\nЭл. почта: info@donkeytap.com\nРегистрационные данные: [ТОРГОВЫЙ РЕЕСТР]\n\nDonkeyTap — продукт Donkey Lab."}')
on conflict (key, version) do nothing;
