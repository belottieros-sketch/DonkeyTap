-- Borza Holidays sul sito vero (donkeytap.com), per mostrarla ai clienti.
-- Consenso di Eros del 2026-12-30. Da eseguire A MANO, una volta, nell'editor SQL
-- del progetto Supabase `donkeytap` (produzione); mai dal CI. Si può rieseguire.
-- Uguale a supabase/demo/borza.sql, tranne `founder` = false: queste pagine non
-- contano nelle 1.000 licenze gratuite. Wi-Fi e testi della guida sono inventati.
-- Per toglierla: delete from public.organizations where id = '00000000-0000-4000-8000-0000000b0001';

create temporary table seed_freed_slugs as
  select slug from public.profiles where organization_id = '00000000-0000-4000-8000-0000000b0001'
  union
  select h.old_slug from public.slug_history h
  join public.profiles p on p.id = h.profile_id
  where p.organization_id = '00000000-0000-4000-8000-0000000b0001';
delete from public.organizations where id = '00000000-0000-4000-8000-0000000b0001';
delete from public.slug_history where profile_id is null and old_slug in (select slug from seed_freed_slugs);
drop table seed_freed_slugs;
insert into public.organizations (id, name, country, timezone, currency)
values ('00000000-0000-4000-8000-0000000b0001', 'Borza Holidays (demo)', 'ES', 'Atlantic/Canary', 'EUR');

insert into public.profiles (id, organization_id, profile_type, category, template, slug, status,
  theme, default_language, languages, name, tagline, opening_hours, verified, founder)
values
  ('00000000-0000-4000-8000-0000000b0101', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-holidays', 'published', 'mare', 'es',
   array['es','en','it'], '{"es":"Borza Holidays","en":"Borza Holidays","it":"Borza Holidays"}',
   '{"es":"Alquiler vacacional en Tenerife Sur","en":"Holiday rentals in South Tenerife","it":"Case vacanza a Tenerife Sud"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b0102', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-casa-del-sol', 'published', 'mare', 'es',
   array['es','en','it'], '{"es":"Casa del Sol","en":"Casa del Sol","it":"Casa del Sol"}',
   '{"es":"Costa Adeje · 4 huéspedes · 1 dormitorio","en":"Costa Adeje · 4 guests · 1 bedroom","it":"Costa Adeje · 4 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1100', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-tiffany-breeze', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Tiffany Breeze","en":"Tiffany Breeze","it":"Tiffany Breeze"}', '{"es":"Palm-Mar · 2 huéspedes · 1 dormitorio","en":"Palm-Mar · 2 guests · 1 bedroom","it":"Palm-Mar · 2 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1101', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-el-sol-del-sur', 'published', 'mare', 'es', array['es','en','it'], '{"es":"El Sol del Sur","en":"El Sol del Sur","it":"El Sol del Sur"}', '{"es":"Costa Adeje · 4 huéspedes · 2 dormitorios","en":"Costa Adeje · 4 guests · 2 bedrooms","it":"Costa Adeje · 4 ospiti · 2 camere"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1102', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-nice-mocan', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Nice Mocan","en":"Nice Mocan","it":"Nice Mocan"}', '{"es":"Palm-Mar · 4 huéspedes · 1 dormitorio","en":"Palm-Mar · 4 guests · 1 bedroom","it":"Palm-Mar · 4 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1103', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-ocean-touch-studio', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Ocean Touch Studio","en":"Ocean Touch Studio","it":"Ocean Touch Studio"}', '{"es":"Playa de Las Américas · 2 huéspedes · estudio","en":"Playa de Las Américas · 2 guests · studio","it":"Playa de Las Américas · 2 ospiti · monolocale"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1104', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-easy-love', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Easy Love","en":"Easy Love","it":"Easy Love"}', '{"es":"Puerto de Santiago · 2 huéspedes · 1 dormitorio","en":"Puerto de Santiago · 2 guests · 1 bedroom","it":"Puerto de Santiago · 2 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1105', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-golf-del-sur', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Golf del Sur","en":"Golf del Sur","it":"Golf del Sur"}', '{"es":"San Miguel de Abona · 2 huéspedes · estudio","en":"San Miguel de Abona · 2 guests · studio","it":"San Miguel de Abona · 2 ospiti · monolocale"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1106', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-the-atlantic-holidays', 'published', 'mare', 'es', array['es','en','it'], '{"es":"The Atlantic Holidays","en":"The Atlantic Holidays","it":"The Atlantic Holidays"}', '{"es":"Los Cristianos · 4 huéspedes · 1 dormitorio","en":"Los Cristianos · 4 guests · 1 bedroom","it":"Los Cristianos · 4 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1107', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-zen-holidays', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Zen Holidays","en":"Zen Holidays","it":"Zen Holidays"}', '{"es":"San Miguel de Abona · 3 huéspedes · 1 dormitorio","en":"San Miguel de Abona · 3 guests · 1 bedroom","it":"San Miguel de Abona · 3 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1108', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-little-chayofa', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Little Chayofa","en":"Little Chayofa","it":"Little Chayofa"}', '{"es":"Arona · 2 huéspedes · 1 dormitorio","en":"Arona · 2 guests · 1 bedroom","it":"Arona · 2 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1109', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-wonderful-holidays', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Wonderful Holidays","en":"Wonderful Holidays","it":"Wonderful Holidays"}', '{"es":"Playa de Las Américas · 2 huéspedes · estudio","en":"Playa de Las Américas · 2 guests · studio","it":"Playa de Las Américas · 2 ospiti · monolocale"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b110a', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-the-little-square', 'published', 'mare', 'es', array['es','en','it'], '{"es":"The Little Square","en":"The Little Square","it":"The Little Square"}', '{"es":"Puerto de Santiago · 2 huéspedes · 1 dormitorio","en":"Puerto de Santiago · 2 guests · 1 bedroom","it":"Puerto de Santiago · 2 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b110b', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-sun-mocan', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Sun Mocan","en":"Sun Mocan","it":"Sun Mocan"}', '{"es":"Palm-Mar · 3 huéspedes · 1 dormitorio","en":"Palm-Mar · 3 guests · 1 bedroom","it":"Palm-Mar · 3 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b110c', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-green-studio', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Green Studio","en":"Green Studio","it":"Green Studio"}', '{"es":"San Miguel de Abona · 2 huéspedes · estudio","en":"San Miguel de Abona · 2 guests · studio","it":"San Miguel de Abona · 2 ospiti · monolocale"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b110d', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-studio-eureka', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Studio Eureka","en":"Studio Eureka","it":"Studio Eureka"}', '{"es":"Arona · 2 huéspedes · estudio","en":"Arona · 2 guests · studio","it":"Arona · 2 ospiti · monolocale"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b110e', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-montemaradeje', 'published', 'mare', 'es', array['es','en','it'], '{"es":"MonteMarAdeje","en":"MonteMarAdeje","it":"MonteMarAdeje"}', '{"es":"Adeje · 4 huéspedes · 2 dormitorios","en":"Adeje · 4 guests · 2 bedrooms","it":"Adeje · 4 ospiti · 2 camere"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b110f', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-dream-holidays', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Dream Holidays","en":"Dream Holidays","it":"Dream Holidays"}', '{"es":"Palm-Mar · 2 huéspedes · 1 dormitorio","en":"Palm-Mar · 2 guests · 1 bedroom","it":"Palm-Mar · 2 ospiti · 1 camera"}', null, false, false),
  ('00000000-0000-4000-8000-0000000b1110', '00000000-0000-4000-8000-0000000b0001', 'rental', 'apartment', null, 'borza-lovely-mocan', 'published', 'mare', 'es', array['es','en','it'], '{"es":"Lovely Mocan","en":"Lovely Mocan","it":"Lovely Mocan"}', '{"es":"Palm-Mar · 4 huéspedes · 1 dormitorio","en":"Palm-Mar · 4 guests · 1 bedroom","it":"Palm-Mar · 4 ospiti · 1 camera"}', null, false, false);

update public.profiles set background = 'mare-onde' where id = '00000000-0000-4000-8000-0000000b0101';
update public.profiles set background = 'spiaggia-tramonto', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b0102';

insert into public.screens (id, profile_id, name, notice) values
  ('00000000-0000-4000-8000-0000000b0201', '00000000-0000-4000-8000-0000000b0101', 'Principal', '{"es":"Ufficio a Los Cristianos · 40 alloggi","en":"Office in Los Cristianos · 40 homes","it":"Ufficio a Los Cristianos · 40 alloggi"}'),
  ('00000000-0000-4000-8000-0000000b0202', '00000000-0000-4000-8000-0000000b0102', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2100', '00000000-0000-4000-8000-0000000b1100', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2101', '00000000-0000-4000-8000-0000000b1101', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2102', '00000000-0000-4000-8000-0000000b1102', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2103', '00000000-0000-4000-8000-0000000b1103', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2104', '00000000-0000-4000-8000-0000000b1104', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2105', '00000000-0000-4000-8000-0000000b1105', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2106', '00000000-0000-4000-8000-0000000b1106', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2107', '00000000-0000-4000-8000-0000000b1107', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2108', '00000000-0000-4000-8000-0000000b1108', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2109', '00000000-0000-4000-8000-0000000b1109', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b210a', '00000000-0000-4000-8000-0000000b110a', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b210b', '00000000-0000-4000-8000-0000000b110b', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b210c', '00000000-0000-4000-8000-0000000b110c', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b210d', '00000000-0000-4000-8000-0000000b110d', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b210e', '00000000-0000-4000-8000-0000000b110e', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b210f', '00000000-0000-4000-8000-0000000b110f', 'Principal', null),
  ('00000000-0000-4000-8000-0000000b2110', '00000000-0000-4000-8000-0000000b1110', 'Principal', null);

update public.profiles set background = 'spiaggia-tramonto', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1100';
update public.profiles set background = 'mare-scogli', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1101';
update public.profiles set background = 'mare-onde', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1102';
update public.profiles set background = 'mare-di-nuvole', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1103';
update public.profiles set background = 'spiaggia-tramonto', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1104';
update public.profiles set background = 'mare-scogli', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1105';
update public.profiles set background = 'mare-onde', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1106';
update public.profiles set background = 'mare-di-nuvole', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1107';
update public.profiles set background = 'spiaggia-tramonto', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1108';
update public.profiles set background = 'mare-scogli', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1109';
update public.profiles set background = 'mare-onde', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b110a';
update public.profiles set background = 'mare-di-nuvole', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b110b';
update public.profiles set background = 'spiaggia-tramonto', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b110c';
update public.profiles set background = 'mare-scogli', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b110d';
update public.profiles set background = 'mare-onde', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b110e';
update public.profiles set background = 'mare-di-nuvole', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b110f';
update public.profiles set background = 'spiaggia-tramonto', showcase_profile_id = '00000000-0000-4000-8000-0000000b0101' where id = '00000000-0000-4000-8000-0000000b1110';

insert into public.tiles (screen_id, position, type, icon, service, in_action_bar, label, config) values
  ('00000000-0000-4000-8000-0000000b0201', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0201', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0201', 30, 'link', 'globe', null, false, '{"es":"Web","en":"Website","it":"Sito web"}', '{"url":"https://borzaholidays.com/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 40, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 50, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b0201', 60, 'link', 'camera', 'facebook', false, '{"es":"Facebook","en":"Facebook","it":"Facebook"}', '{"url":"https://www.facebook.com/luxuryHolidaysInTenerife"}'),
  ('00000000-0000-4000-8000-0000000b0201', 70, 'contact', 'map-pin', 'google_maps', false, '{"es":"Dónde estamos","en":"Find us","it":"Dove siamo"}', '{"kind":"map","value":"Calle Juan XXIII 29, Local L22, 38650 Los Cristianos"}'),
  ('00000000-0000-4000-8000-0000000b0201', 80, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b0201', 90, 'link', 'bed', null, false, '{"es":"Tiffany","en":"Tiffany","it":"Tiffany"}', '{"url":"/p/borza-tiffany-breeze"}'),
  ('00000000-0000-4000-8000-0000000b0201', 100, 'link', 'bed', null, false, '{"es":"Sol del Sur","en":"Sol del Sur","it":"Sol del Sur"}', '{"url":"/p/borza-el-sol-del-sur"}'),
  ('00000000-0000-4000-8000-0000000b0201', 110, 'link', 'bed', null, false, '{"es":"Nice Mocan","en":"Nice Mocan","it":"Nice Mocan"}', '{"url":"/p/borza-nice-mocan"}'),
  ('00000000-0000-4000-8000-0000000b0201', 120, 'link', 'bed', null, false, '{"es":"Ocean Touch","en":"Ocean Touch","it":"Ocean Touch"}', '{"url":"/p/borza-ocean-touch-studio"}'),
  ('00000000-0000-4000-8000-0000000b0201', 130, 'link', 'bed', null, false, '{"es":"Easy Love","en":"Easy Love","it":"Easy Love"}', '{"url":"/p/borza-easy-love"}'),
  ('00000000-0000-4000-8000-0000000b0201', 140, 'link', 'bed', null, false, '{"es":"Golf del Sur","en":"Golf del Sur","it":"Golf del Sur"}', '{"url":"/p/borza-golf-del-sur"}'),
  ('00000000-0000-4000-8000-0000000b0201', 150, 'link', 'bed', null, false, '{"es":"Casa del Sol","en":"Casa del Sol","it":"Casa del Sol"}', '{"url":"/p/borza-casa-del-sol"}'),
  ('00000000-0000-4000-8000-0000000b0201', 160, 'link', 'bed', null, false, '{"es":"Atlantic","en":"Atlantic","it":"Atlantic"}', '{"url":"/p/borza-the-atlantic-holidays"}'),
  ('00000000-0000-4000-8000-0000000b0201', 170, 'link', 'bed', null, false, '{"es":"Zen","en":"Zen","it":"Zen"}', '{"url":"/p/borza-zen-holidays"}'),
  ('00000000-0000-4000-8000-0000000b0201', 180, 'link', 'bed', null, false, '{"es":"Chayofa","en":"Chayofa","it":"Chayofa"}', '{"url":"/p/borza-little-chayofa"}'),
  ('00000000-0000-4000-8000-0000000b0201', 190, 'link', 'bed', null, false, '{"es":"Wonderful","en":"Wonderful","it":"Wonderful"}', '{"url":"/p/borza-wonderful-holidays"}'),
  ('00000000-0000-4000-8000-0000000b0201', 200, 'link', 'bed', null, false, '{"es":"Little Square","en":"Little Square","it":"Little Square"}', '{"url":"/p/borza-the-little-square"}'),
  ('00000000-0000-4000-8000-0000000b0201', 210, 'link', 'bed', null, false, '{"es":"Sun Mocan","en":"Sun Mocan","it":"Sun Mocan"}', '{"url":"/p/borza-sun-mocan"}'),
  ('00000000-0000-4000-8000-0000000b0201', 220, 'link', 'bed', null, false, '{"es":"Green Studio","en":"Green Studio","it":"Green Studio"}', '{"url":"/p/borza-green-studio"}'),
  ('00000000-0000-4000-8000-0000000b0201', 230, 'link', 'bed', null, false, '{"es":"Eureka","en":"Eureka","it":"Eureka"}', '{"url":"/p/borza-studio-eureka"}'),
  ('00000000-0000-4000-8000-0000000b0201', 240, 'link', 'bed', null, false, '{"es":"MonteMar","en":"MonteMar","it":"MonteMar"}', '{"url":"/p/borza-montemaradeje"}'),
  ('00000000-0000-4000-8000-0000000b0201', 250, 'link', 'bed', null, false, '{"es":"Dream","en":"Dream","it":"Dream"}', '{"url":"/p/borza-dream-holidays"}'),
  ('00000000-0000-4000-8000-0000000b0201', 260, 'link', 'bed', null, false, '{"es":"Lovely Mocan","en":"Lovely Mocan","it":"Lovely Mocan"}', '{"url":"/p/borza-lovely-mocan"}'),
  ('00000000-0000-4000-8000-0000000b0201', 270, 'link', 'house', null, false, '{"es":"Todas las casas","en":"All homes","it":"Tutte le case"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b0202', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0202', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b0202', 30, 'wifi', 'wifi', null, false, '{"es":"Wi‑Fi","en":"Wi‑Fi","it":"Wi‑Fi"}', '{"ssid":"CasaDelSol_Ejemplo","password":"Sol-Adeje-2027","security":"WPA"}'),
  ('00000000-0000-4000-8000-0000000b0202', 40, 'panel', 'key-round', null, false, '{"es":"Llegada","en":"Check-in","it":"Arrivo"}', '{"body":{"es":"Ejemplo\nEntrada desde las 15:00.\nLlaves en la caja junto a la puerta: el código llega por WhatsApp el día antes.","en":"Example\nCheck-in from 15:00.\nKeys in the box next to the door: the code arrives on WhatsApp the day before.","it":"Esempio\nArrivo dalle 15:00.\nChiavi nella cassetta accanto alla porta: il codice arriva su WhatsApp il giorno prima."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 50, 'panel', 'log-out', null, false, '{"es":"Salida","en":"Check-out","it":"Partenza"}', '{"body":{"es":"Ejemplo\nSalida antes de las 11:00.\nDeja las llaves en la caja.","en":"Example\nCheck-out by 11:00.\nLeave the keys in the box.","it":"Esempio\nPartenza entro le 11:00.\nLascia le chiavi nella cassetta."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 60, 'panel', 'scroll-text', null, false, '{"es":"Normas","en":"House rules","it":"Regole"}', '{"body":{"es":"Ejemplo\nSilencio de 22:00 a 08:00.\nNo se fuma dentro.\nPiscina de 9:00 a 20:00.","en":"Example\nQuiet hours 22:00–08:00.\nNo smoking inside.\nPool 9:00–20:00.","it":"Esempio\nSilenzio dalle 22:00 alle 8:00.\nNon si fuma all''interno.\nPiscina dalle 9:00 alle 20:00."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 70, 'panel', 'washing-machine', null, false, '{"es":"Aparatos","en":"Appliances","it":"Elettrodomestici"}', '{"body":{"es":"Ejemplo\nLavadora: programa 40°, detergente bajo el fregadero.\nAire acondicionado: mando en el cajón del salón.","en":"Example\nWashing machine: 40° programme, detergent under the sink.\nAir conditioning: remote in the living-room drawer.","it":"Esempio\nLavatrice: programma 40°, detersivo sotto il lavello.\nAria condizionata: telecomando nel cassetto del soggiorno."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 80, 'panel', 'siren', null, false, '{"es":"Emergencias","en":"Emergencies","it":"Emergenze"}', '{"blocks":[{"type":"contacts","items":[{"label":{"es":"Emergencias","en":"Emergencies","it":"Emergenze"},"kind":"phone","value":"112"},{"label":{"es":"Borza Holidays","en":"Borza Holidays","it":"Borza Holidays"},"kind":"phone","value":"+34603292153"},{"label":{"es":"Borza Holidays","en":"Borza Holidays","it":"Borza Holidays"},"kind":"whatsapp","value":"+34603292153"}]}]}'),
  ('00000000-0000-4000-8000-0000000b0202', 90, 'panel', 'compass', null, false, '{"es":"Consejos","en":"Local tips","it":"Consigli"}', '{"body":{"es":"Ejemplo\nPlaya del Duque a 10 minutos a pie.\nSupermercado al final de la calle.","en":"Example\nPlaya del Duque 10 minutes on foot.\nSupermarket at the end of the street.","it":"Esempio\nPlaya del Duque a 10 minuti a piedi.\nSupermercato in fondo alla via."}}'),
  ('00000000-0000-4000-8000-0000000b0202', 100, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Costa Adeje, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b0202', 110, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/apartamento-costa-adeje-casa-del-sol-beautiful-terrace-fast-wi-fi-pool-512505.html"}'),
  ('00000000-0000-4000-8000-0000000b0202', 120, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2100', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2100', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2100', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2100', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Palm-Mar, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2100', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2100', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2101', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2101', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2101', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2101', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Costa Adeje, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2101', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2101', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2102', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2102', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2102', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2102', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Palm-Mar, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2102', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2102', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2103', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2103', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2103', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2103', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Playa de Las Américas, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2103', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2103', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2104', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2104', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2104', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2104', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Puerto de Santiago, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2104', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2104', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2105', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2105', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2105', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2105', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"San Miguel de Abona, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2105', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2105', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2106', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2106', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2106', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2106', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Los Cristianos, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2106', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2106', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2107', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2107', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2107', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2107', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"San Miguel de Abona, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2107', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2107', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2108', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2108', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2108', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2108', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Arona, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2108', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2108', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2109', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2109', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2109', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2109', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Playa de Las Américas, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2109', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2109', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b210a', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210a', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210a', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b210a', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Puerto de Santiago, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b210a', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b210a', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b210b', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210b', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210b', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b210b', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Palm-Mar, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b210b', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b210b', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b210c', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210c', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210c', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b210c', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"San Miguel de Abona, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b210c', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b210c', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b210d', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210d', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210d', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b210d', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Arona, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b210d', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b210d', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b210e', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210e', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210e', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b210e', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Adeje, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b210e', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b210e', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b210f', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210f', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b210f', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b210f', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Palm-Mar, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b210f', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b210f', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}'),
  ('00000000-0000-4000-8000-0000000b2110', 10, 'contact', 'phone', null, true, '{"es":"Llamar","en":"Call","it":"Chiama"}', '{"kind":"phone","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2110', 20, 'contact', 'message-circle', 'whatsapp', true, '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp"}', '{"kind":"whatsapp","value":"+34603292153"}'),
  ('00000000-0000-4000-8000-0000000b2110', 30, 'link', 'calendar-check', null, false, '{"es":"Reservar","en":"Book","it":"Prenota"}', '{"url":"https://booking.borzaholidays.com/alquiler/alquiler-alquileres-d0/"}'),
  ('00000000-0000-4000-8000-0000000b2110', 40, 'contact', 'map-pin', 'google_maps', false, '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare"}', '{"kind":"map","value":"Palm-Mar, Tenerife"}'),
  ('00000000-0000-4000-8000-0000000b2110', 50, 'contact', 'mail', 'gmail', false, '{"es":"Email","en":"Email","it":"Email"}', '{"kind":"email","value":"booking@borzaholiday.com"}'),
  ('00000000-0000-4000-8000-0000000b2110', 60, 'link', 'camera', 'instagram', false, '{"es":"Instagram","en":"Instagram","it":"Instagram"}', '{"url":"https://www.instagram.com/borzaholiday/"}');

-- Il cliente ha tutto gratis: niente marchio DonkeyTap.
insert into public.entitlements (profile_id, module_key, origin)
select id, 'no_branding', 'gift' from public.profiles where organization_id = '00000000-0000-4000-8000-0000000b0001';
