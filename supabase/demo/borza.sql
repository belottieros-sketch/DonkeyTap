-- Demo di un cliente reale: Borza Holidays (dati pubblici dal loro sito; consenso
-- di Eros del 2026-12-18 per la demo sul sito di prova, escluso da Google).
-- Wi-Fi e testi della guida sono inventati. Si può rieseguire.
-- Il CI la carica sul Supabase di prova dopo seed.sql (db-deploy.yml).
begin;
delete from public.organizations where id = '00000000-0000-4000-8000-0000000b0001';
insert into public.organizations (id, name, country, timezone, currency)
values ('00000000-0000-4000-8000-0000000b0001', 'Borza Holidays (demo)', 'ES', 'Atlantic/Canary', 'EUR');

insert into public.profiles (id, organization_id, profile_type, category, template, slug, status,
  theme, default_language, languages, name, tagline, opening_hours, verified, founder)
values
  ('00000000-0000-4000-8000-0000000b0101', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-holidays', 'published', 'mare', 'es',
   array['es','en','it'], '{"es":"Borza Holidays","en":"Borza Holidays","it":"Borza Holidays"}',
   '{"es":"Alquiler vacacional en Tenerife Sur","en":"Holiday rentals in South Tenerife","it":"Case vacanza a Tenerife Sud"}', null, false, true),
  ('00000000-0000-4000-8000-0000000b0102', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-casa-del-sol', 'published', 'mare', 'es',
   array['es','en','it'], '{"es":"Casa del Sol","en":"Casa del Sol","it":"Casa del Sol"}',
   '{"es":"Costa Adeje · 4 huéspedes · 1 dormitorio","en":"Costa Adeje · 4 guests · 1 bedroom","it":"Costa Adeje · 4 ospiti · 1 camera"}', null, false, true);

update public.profiles set background = 'mare-onde' where id = '00000000-0000-4000-8000-0000000b0101';
update public.profiles set background = 'spiaggia-tramonto' where id = '00000000-0000-4000-8000-0000000b0102';

insert into public.screens (id, profile_id, name, audience, access_token, notice) values
  ('00000000-0000-4000-8000-0000000b0201', '00000000-0000-4000-8000-0000000b0101', 'Principal', 'default', null, '{"es":"Ufficio a Los Cristianos · 40 alloggi","en":"Office in Los Cristianos · 40 homes","it":"Ufficio a Los Cristianos · 40 alloggi"}'),
  ('00000000-0000-4000-8000-0000000b0202', '00000000-0000-4000-8000-0000000b0102', 'Principal', 'default', null, null);

insert into public.tiles (screen_id, position, type, icon, service, in_action_bar, label, config) values
  ('00000000-0000-4000-8000-0000000b0201', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0201', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0201', 30, 'link', 'globe', null, false, '{"es":"Web","en":"Website","it":"Sito web"}', '{"url":"https://borzaholidays.com/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 40, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 50, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 60, 'link', 'camera', 'facebook', false, '{"es":"Facebook","en":"Facebook","it":"Facebook"}', '{"url":"https://www.facebook.com/luxuryHolidaysInTenerife"}'),
  ('00000000-0000-4000-8000-0000000b0201', 70, 'contact', 'map-pin', 'google_maps', false, '{"es":"Dónde estamos","en":"Find us","it":"Dove siamo"}', '{"kind":"map","value":"Calle Juan XXIII 29, Local L22, 38650 Los Cristianos"}'),
  ('00000000-0000-4000-8000-0000000b0201', 80, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b0201', 90, 'link', 'bed', null, false, '{"es":"Tiffany","en":"Tiffany","it":"Tiffany"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 100, 'link', 'bed', null, false, '{"es":"Sol del Sur","en":"Sol del Sur","it":"Sol del Sur"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 110, 'link', 'bed', null, false, '{"es":"Nice Mocan","en":"Nice Mocan","it":"Nice Mocan"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 120, 'link', 'bed', null, false, '{"es":"Ocean Touch","en":"Ocean Touch","it":"Ocean Touch"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 130, 'link', 'bed', null, false, '{"es":"Easy Love","en":"Easy Love","it":"Easy Love"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 140, 'link', 'bed', null, false, '{"es":"Golf del Sur","en":"Golf del Sur","it":"Golf del Sur"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 150, 'link', 'bed', null, false, '{"es":"Casa del Sol","en":"Casa del Sol","it":"Casa del Sol"}', '{"url":"https://donkeytap.vercel.app/p/borza-casa-del-sol"}'),
  ('00000000-0000-4000-8000-0000000b0201', 160, 'link', 'bed', null, false, '{"es":"Atlantic","en":"Atlantic","it":"Atlantic"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 170, 'link', 'bed', null, false, '{"es":"Zen","en":"Zen","it":"Zen"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 180, 'link', 'bed', null, false, '{"es":"Chayofa","en":"Chayofa","it":"Chayofa"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 190, 'link', 'bed', null, false, '{"es":"Wonderful","en":"Wonderful","it":"Wonderful"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 200, 'link', 'bed', null, false, '{"es":"Little Square","en":"Little Square","it":"Little Square"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 210, 'link', 'bed', null, false, '{"es":"Sun Mocan","en":"Sun Mocan","it":"Sun Mocan"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 220, 'link', 'bed', null, false, '{"es":"Green Studio","en":"Green Studio","it":"Green Studio"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 230, 'link', 'bed', null, false, '{"es":"Eureka","en":"Eureka","it":"Eureka"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 240, 'link', 'bed', null, false, '{"es":"MonteMar","en":"MonteMar","it":"MonteMar"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 250, 'link', 'bed', null, false, '{"es":"Dream","en":"Dream","it":"Dream"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 260, 'link', 'bed', null, false, '{"es":"Lovely Mocan","en":"Lovely Mocan","it":"Lovely Mocan"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 270, 'link', 'house', null, false, '{"es":"Todas las casas","en":"All homes","it":"Tutte le case"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0202', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0202', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0202', 30, 'panel', 'wifi', null, false, '{"es":"Wi‑Fi","en":"Wi‑Fi","it":"Wi‑Fi"}', '{"body":{"es":"EJEMPLO para la demo\nRed: CasaDelSol_5G\nContraseña: Sol-Adeje-2027\n\n1. Copia la contraseña\n2. Abre Ajustes › Wi‑Fi\n3. Elige CasaDelSol_5G y pégala","en":"EXAMPLE for the demo\nNetwork: CasaDelSol_5G\nPassword: Sol-Adeje-2027\n\n1. Copy the password\n2. Open Settings › Wi‑Fi\n3. Choose CasaDelSol_5G and paste it","it":"ESEMPIO per la demo\nRete: CasaDelSol_5G\nPassword: Sol-Adeje-2027\n\n1. Copia la password\n2. Apri Impostazioni › Wi‑Fi\n3. Scegli CasaDelSol_5G e incollala"}}'),
  ('00000000-0000-4000-8000-0000000b0202', 40, 'panel', 'key-round', null, false, '{"es":"Llegada","en":"Check-in","it":"Arrivo"}', '{"body":{"es":"Ejemplo\nEntrada desde las 15:00.\nLlaves en la caja junto a la puerta: el código llega por WhatsApp el día antes.","en":"Example\nCheck-in from 15:00.\nKeys in the box next to the door: the code arrives on WhatsApp the day before.","it":"Esempio\nArrivo dalle 15:00.\nChiavi nella cassetta accanto alla porta: il codice arriva su WhatsApp il giorno prima."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 50, 'panel', 'log-out', null, false, '{"es":"Salida","en":"Check-out","it":"Partenza"}', '{"body":{"es":"Ejemplo\nSalida antes de las 11:00.\nDeja las llaves en la caja.","en":"Example\nCheck-out by 11:00.\nLeave the keys in the box.","it":"Esempio\nPartenza entro le 11:00.\nLascia le chiavi nella cassetta."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 60, 'panel', 'scroll-text', null, false, '{"es":"Normas","en":"House rules","it":"Regole"}', '{"body":{"es":"Ejemplo\nSilencio de 22:00 a 08:00.\nNo se fuma dentro.\nPiscina de 9:00 a 20:00.","en":"Example\nQuiet hours 22:00–08:00.\nNo smoking inside.\nPool 9:00–20:00.","it":"Esempio\nSilenzio dalle 22:00 alle 8:00.\nNon si fuma all''interno.\nPiscina dalle 9:00 alle 20:00."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 70, 'panel', 'washing-machine', null, false, '{"es":"Aparatos","en":"Appliances","it":"Elettrodomestici"}', '{"body":{"es":"Ejemplo\nLavadora: programa 40°, detergente bajo el fregadero.\nAire acondicionado: mando en el cajón del salón.","en":"Example\nWashing machine: 40° programme, detergent under the sink.\nAir conditioning: remote in the living-room drawer.","it":"Esempio\nLavatrice: programma 40°, detersivo sotto il lavello.\nAria condizionata: telecomando nel cassetto del soggiorno."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 80, 'panel', 'siren', null, false, '{"es":"Emergencias","en":"Emergencies","it":"Emergenze"}', '{"body":{"es":"Emergencias: 112\nBorza Holidays: +34 603 292 153","en":"Emergencies: 112\nBorza Holidays: +34 603 292 153","it":"Emergenze: 112\nBorza Holidays: +34 603 292 153"}}'),
  ('00000000-0000-4000-8000-0000000b0202', 90, 'panel', 'compass', null, false, '{"es":"Consejos","en":"Local tips","it":"Consigli"}', '{"body":{"es":"Ejemplo\nPlaya del Duque a 10 minutos a pie.\nSupermercado al final de la calle.","en":"Example\nPlaya del Duque 10 minutes on foot.\nSupermarket at the end of the street.","it":"Esempio\nPlaya del Duque a 10 minuti a piedi.\nSupermercato in fondo alla via."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 100, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Costa Adeje, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b0202', 110, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/apartamento-costa-adeje-casa-del-sol-beautiful-terrace-fast-wi-fi-pool-512505.html"}'),
  ('00000000-0000-4000-8000-0000000b0202', 120, 'link', 'house', null, false, '{"es":"Todas las casas","en":"All homes","it":"Tutte le case"}', '{"url":"https://donkeytap.vercel.app/p/borza-holidays"}'),
  ('00000000-0000-4000-8000-0000000b0202', 130, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}');

-- Il cliente ha tutto gratis: niente marchio DonkeyTap.
insert into public.entitlements (profile_id, module_key, origin)
values ('00000000-0000-4000-8000-0000000b0101', 'no_branding', 'gift'), ('00000000-0000-4000-8000-0000000b0102', 'no_branding', 'gift');
commit;
