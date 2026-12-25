-- Dati di ESEMPIO per la schermata pubblica (T1). Tutto inventato: nessun
-- locale, persona o numero reale. Domini example.com riservati; numeri di
-- telefono fittizi della serie +34 600 000 0xx.
--
-- Il file si può rieseguire: cancella e ricrea l'organizzazione degli esempi
-- (la cancellazione si propaga a profili, schermate, icone e storico slug).

-- Gli indirizzi di una pagina eliminata non si riassegnano mai (fase A del sito):
-- gli esempi liberano i propri prima di ricrearsi con gli stessi.
create temporary table seed_freed_slugs as
  select slug from public.profiles where organization_id = '00000000-0000-4000-8000-000000000001'
  union
  select h.old_slug from public.slug_history h
  join public.profiles p on p.id = h.profile_id
  where p.organization_id = '00000000-0000-4000-8000-000000000001';
delete from public.organizations where id = '00000000-0000-4000-8000-000000000001';
delete from public.slug_history where profile_id is null and old_slug in (select slug from seed_freed_slugs);
drop table seed_freed_slugs;

insert into public.organizations (id, name, country, timezone, currency)
values ('00000000-0000-4000-8000-000000000001', 'DonkeyLab · esempi', 'ES', 'Atlantic/Canary', 'EUR');

-- ---------------------------------------------------------------------------
-- Profili
-- ---------------------------------------------------------------------------

insert into public.profiles (id, organization_id, profile_type, category, template, slug, status,
  theme, default_language, languages, name, tagline, opening_hours, verified, founder)
values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001',
   'restaurant', 'restaurant', 'restaurant', 'trattoria-del-molo', 'published', 'lava', 'es',
   array['es', 'en', 'it', 'de', 'ru'],
   '{"es":"Trattoria del Molo (ejemplo)","en":"Trattoria del Molo (example)","it":"Trattoria del Molo (esempio)","de":"Trattoria del Molo (Beispiel)","ru":"Траттория дель Моло (пример)"}',
   '{"es":"Cocina italiana frente al mar, pasta fresca cada día","en":"Italian seaside cooking, fresh pasta every day","it":"Cucina italiana sul mare, pasta fresca ogni giorno","de":"Italienische Küche am Meer, täglich frische Pasta","ru":"Итальянская кухня у моря, свежая паста каждый день"}',
   '{"tue":[["12:30","16:00"],["19:00","23:30"]],"wed":[["12:30","16:00"],["19:00","23:30"]],"thu":[["12:30","16:00"],["19:00","23:30"]],"fri":[["12:30","16:00"],["19:00","00:30"]],"sat":[["12:30","00:30"]],"sun":[["12:30","17:00"]]}',
   true, true),

  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001',
   'rental', 'apartment', 'rental', 'casa-atlantico', 'published', 'mare', 'en',
   array['en', 'es', 'it', 'de', 'ru'],
   '{"es":"Casa Atlántico (ejemplo)","en":"Casa Atlántico (example)","it":"Casa Atlántico (esempio)","de":"Casa Atlántico (Beispiel)","ru":"Каса Атлантико (пример)"}',
   '{"es":"Guía de la casa para tu estancia","en":"House guide for your stay","it":"Guida della casa per il tuo soggiorno","de":"Hausführer für Ihren Aufenthalt","ru":"Путеводитель по дому на время отдыха"}',
   null, false, false),

  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000001',
   'municipality', 'town_hall', 'municipality', 'comune-di-esempio', 'published', 'ardesia', 'es',
   array['es', 'en', 'de'],
   '{"es":"Ayuntamiento de Ejemplo","en":"Example Town Council","de":"Gemeinde Beispiel"}',
   '{"es":"Servicios municipales al alcance de la mano","en":"Town services at your fingertips","de":"Gemeindedienste auf einen Blick"}',
   '{"mon":[["08:00","14:00"]],"tue":[["08:00","14:00"]],"wed":[["08:00","14:00"]],"thu":[["08:00","14:00"],["16:00","18:30"]],"fri":[["08:00","14:00"]]}',
   true, false),

  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000001',
   'person', 'professional', 'person', 'laura-esempio', 'published', 'fiore', 'it',
   array['it', 'es', 'en'],
   '{"it":"Laura Esempio","es":"Laura Ejemplo","en":"Laura Example"}',
   '{"it":"Fotografa di matrimoni ed eventi a Tenerife","es":"Fotógrafa de bodas y eventos en Tenerife","en":"Wedding and event photographer in Tenerife"}',
   null, false, false),

  ('00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000001',
   'business', 'services', 'business', 'solar-esempio', 'published', 'bosco', 'es',
   array['es', 'en', 'de', 'ru'],
   '{"es":"Solar Ejemplo S.L.","en":"Solar Example Ltd","de":"Solar Beispiel GmbH","ru":"Солар Пример"}',
   '{"es":"Instalación de placas solares para casas y empresas","en":"Solar panel installation for homes and businesses","de":"Solaranlagen für Häuser und Unternehmen","ru":"Установка солнечных панелей для домов и компаний"}',
   '{"mon":[["09:00","18:00"]],"tue":[["09:00","18:00"]],"wed":[["09:00","18:00"]],"thu":[["09:00","18:00"]],"fri":[["09:00","15:00"]]}',
   false, false),

  -- Profili per gli stati della schermata.
  ('00000000-0000-4000-8000-000000000106', '00000000-0000-4000-8000-000000000001',
   'restaurant', 'bar', null, 'sospeso-esempio', 'suspended', 'mare', 'es', array['es'],
   '{"es":"Bar suspendido (ejemplo)"}', '{}', null, false, false),

  ('00000000-0000-4000-8000-000000000107', '00000000-0000-4000-8000-000000000001',
   'business', 'shop', null, 'vuoto-esempio', 'published', 'notte', 'es', array['es', 'en'],
   '{"es":"Tienda en preparación (ejemplo)","en":"Shop coming soon (example)"}',
   '{"es":"Pronto con todos los contenidos","en":"All content coming soon"}', null, false, false),

  ('00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000001',
   'person', 'creator', null, 'bozza-esempio', 'draft', 'sabbia', 'es', array['es'],
   '{"es":"Borrador (ejemplo)"}', '{}', null, false, false);

-- Vecchio slug della trattoria: l'indirizzo precedente porta a quello nuovo.
insert into public.slug_history (old_slug, profile_id)
values ('vecchia-trattoria', '00000000-0000-4000-8000-000000000101');

-- ---------------------------------------------------------------------------
-- Schermate
-- ---------------------------------------------------------------------------

insert into public.screens (id, profile_id, name, notice) values
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000101', 'Principal',
   '{"es":"Hoy: risotto de marisco y tiramisú casero","en":"Today: seafood risotto and homemade tiramisu","it":"Oggi: risotto ai frutti di mare e tiramisù della casa","de":"Heute: Meeresfrüchte-Risotto und hausgemachtes Tiramisu","ru":"Сегодня: ризотто с морепродуктами и домашний тирамису"}'),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000102', 'Plataformas', null),
  ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000103', 'Principal',
   '{"es":"Corte de agua programado el martes de 9:00 a 12:00 en el centro","en":"Planned water outage on Tuesday 9:00–12:00 in the centre","de":"Geplante Wasserabschaltung am Dienstag 9–12 Uhr im Zentrum"}'),
  ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000104', 'Principale', null),
  ('00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000105', 'Principal', null),
  ('00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-000000000106', 'Principal', null),
  ('00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000107', 'Principal', null),
  ('00000000-0000-4000-8000-000000000209', '00000000-0000-4000-8000-000000000108', 'Principal', null);

-- ---------------------------------------------------------------------------
-- Icone
-- ---------------------------------------------------------------------------

-- Trattoria del Molo
insert into public.tiles (screen_id, position, type, icon, color, in_action_bar, label, config) values
  ('00000000-0000-4000-8000-000000000201', 10, 'menu', 'utensils', null, false,
   '{"es":"Menú","en":"Menu","it":"Menù","de":"Speisekarte","ru":"Меню"}',
   '{}'),
  ('00000000-0000-4000-8000-000000000201', 20, 'contact', 'phone', null, true,
   '{"es":"Reservar","en":"Book","it":"Prenota","de":"Reservieren","ru":"Бронирование"}',
   '{"kind":"phone","value":"+34600000001"}'),
  ('00000000-0000-4000-8000-000000000201', 30, 'contact', 'message-circle', '#15803d', true,
   '{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp","de":"WhatsApp","ru":"WhatsApp"}',
   '{"kind":"whatsapp","value":"+34600000001"}'),
  ('00000000-0000-4000-8000-000000000201', 40, 'link', 'shopping-bag', '#b45309', false,
   '{"es":"Para llevar","en":"Takeaway","it":"Asporto","de":"Zum Mitnehmen","ru":"Еда с собой"}',
   '{"url":"https://example.com/asporto"}'),
  ('00000000-0000-4000-8000-000000000201', 50, 'contact', 'map-pin', '#0e7490', false,
   '{"es":"Cómo llegar","en":"Directions","it":"Come arrivare","de":"Anfahrt","ru":"Как добраться"}',
   '{"kind":"map","value":"Paseo de Ejemplo 1, Los Cristianos"}'),
  ('00000000-0000-4000-8000-000000000201', 60, 'link', 'camera', '#be185d', false,
   '{"es":"Instagram","en":"Instagram","it":"Instagram","de":"Instagram","ru":"Instagram"}',
   '{"url":"https://example.com/instagram"}'),
  ('00000000-0000-4000-8000-000000000201', 70, 'link', 'star', '#4338ca', false,
   '{"es":"Reseñas","en":"Reviews","it":"Recensioni","de":"Bewertungen","ru":"Отзывы"}',
   '{"url":"https://example.com/recensioni"}'),
  ('00000000-0000-4000-8000-000000000201', 80, 'link', 'calendar-check', '#334155', false,
   '{"es":"Reservar online","en":"Book online","it":"Prenota online","de":"Online reservieren","ru":"Онлайн-бронирование"}',
   '{"url":"https://example.com/prenota"}');

-- Menù della Trattoria (T4): sezioni con categoria, prezzi e allergeni; stile «icone per categoria».
insert into public.menu_sections (id, tile_id, name, category, position)
  select '00000000-0000-4000-8000-000000000901'::uuid, t.id, '{"es":"Entrantes","en":"Starters","it":"Antipasti","de":"Vorspeisen","ru":"Закуски"}'::jsonb, 'starters', 10 from public.tiles t where t.screen_id = '00000000-0000-4000-8000-000000000201' and t.type = 'menu'
  union all
  select '00000000-0000-4000-8000-000000000902'::uuid, t.id, '{"es":"Pasta fresca","en":"Fresh pasta","it":"Pasta fresca","de":"Frische Pasta","ru":"Свежая паста"}'::jsonb, 'pasta', 20 from public.tiles t where t.screen_id = '00000000-0000-4000-8000-000000000201' and t.type = 'menu'
  union all
  select '00000000-0000-4000-8000-000000000903'::uuid, t.id, '{"es":"Pescado","en":"Fish","it":"Pesce","de":"Fisch","ru":"Рыба"}'::jsonb, 'fish', 30 from public.tiles t where t.screen_id = '00000000-0000-4000-8000-000000000201' and t.type = 'menu'
  union all
  select '00000000-0000-4000-8000-000000000904'::uuid, t.id, '{"es":"Postres","en":"Desserts","it":"Dolci","de":"Desserts","ru":"Десерты"}'::jsonb, 'desserts', 40 from public.tiles t where t.screen_id = '00000000-0000-4000-8000-000000000201' and t.type = 'menu';
insert into public.menu_items (section_id, name, description, price_cents, allergens, available, position) values
  ('00000000-0000-4000-8000-000000000901', '{"es":"Burrata con tomates de la isla","en":"Burrata with island tomatoes","it":"Burrata con pomodori dell''isola","de":"Burrata mit Inseltomaten","ru":"Буррата с островными томатами"}', '{"es":"Tomates de Tenerife, albahaca, aceite de oliva","en":"Tenerife tomatoes, basil, olive oil","it":"Pomodori di Tenerife, basilico, olio d''oliva","de":"Tomaten aus Teneriffa, Basilikum, Olivenöl","ru":"Томаты с Тенерифе, базилик, оливковое масло"}', 1200, '{7}', true, 10),
  ('00000000-0000-4000-8000-000000000901', '{"es":"Carpaccio de pulpo","en":"Octopus carpaccio","it":"Carpaccio di polpo","de":"Oktopus-Carpaccio","ru":"Карпаччо из осьминога"}', '{"es":"Con limón y pimentón","en":"With lemon and paprika","it":"Con limone e paprica","de":"Mit Zitrone und Paprika","ru":"С лимоном и паприкой"}', 1400, '{14}', true, 20),
  ('00000000-0000-4000-8000-000000000902', '{"es":"Tagliatelle al ragú","en":"Tagliatelle with ragù","it":"Tagliatelle al ragù","de":"Tagliatelle mit Ragù","ru":"Тальятелле с рагу"}', '{"es":"Ragú de ternera cocinado 6 horas","en":"Beef ragù slow-cooked for 6 hours","it":"Ragù di manzo cotto 6 ore","de":"6 Stunden geschmortes Rinderragù","ru":"Говяжье рагу, томлённое 6 часов"}', 1500, '{1,3,9}', true, 10),
  ('00000000-0000-4000-8000-000000000902', '{"es":"Linguine con almejas","en":"Linguine with clams","it":"Linguine alle vongole","de":"Linguine mit Venusmuscheln","ru":"Лингвини с вонголе"}', '{"es":"Almejas, ajo, perejil, vino blanco","en":"Clams, garlic, parsley, white wine","it":"Vongole, aglio, prezzemolo, vino bianco","de":"Venusmuscheln, Knoblauch, Petersilie, Weißwein","ru":"Вонголе, чеснок, петрушка, белое вино"}', 1800, '{1,14,12}', false, 20),
  ('00000000-0000-4000-8000-000000000903', '{"es":"Vieja a la plancha","en":"Grilled parrotfish","it":"Vieja alla piastra","de":"Gegrillter Papageifisch","ru":"Рыба-попугай на гриле"}', '{"es":"Pescado del día con papas arrugadas y mojo verde","en":"Catch of the day with wrinkled potatoes and green mojo","it":"Pesce del giorno con papas arrugadas e mojo verde","de":"Tagesfang mit Runzelkartoffeln und grüner Mojo","ru":"Улов дня с картофелем папас и зелёным мохо"}', 1900, '{4}', true, 10),
  ('00000000-0000-4000-8000-000000000904', '{"es":"Tiramisú de la casa","en":"Homemade tiramisu","it":"Tiramisù della casa","de":"Hausgemachtes Tiramisu","ru":"Домашний тирамису"}', '{}', 600, '{1,3,7}', true, 10),
  ('00000000-0000-4000-8000-000000000904', '{"es":"Helado artesano","en":"Artisan ice cream","it":"Gelato artigianale","de":"Hausgemachtes Eis","ru":"Мороженое ручной работы"}', '{"es":"Dos bolas a elegir","en":"Two scoops of your choice","it":"Due gusti a scelta","de":"Zwei Kugeln nach Wahl","ru":"Два шарика на выбор"}', 500, '{7}', true, 20);
update public.menus set note = '{"es":"Pan y cubierto 1,50 € por persona. IVA incluido.","en":"Bread and cover €1.50 per person. VAT included.","it":"Pane e coperto 1,50 € a persona. IVA inclusa.","de":"Brot und Gedeck 1,50 € pro Person. Inkl. MwSt.","ru":"Хлеб и сервировка 1,50 € с человека. НДС включён."}' where tile_id = (select id from public.tiles where screen_id = '00000000-0000-4000-8000-000000000201' and type = 'menu');

-- Casa Atlántico: schermata Piattaforme (C3: niente prenotazione diretta,
-- niente dati personali, niente registrazione o installazioni).
insert into public.tiles (screen_id, position, type, icon, color, in_action_bar, label, config) values
  ('00000000-0000-4000-8000-000000000202', 10, 'panel', 'key-round', null, false,
   '{"es":"Llegada","en":"Check-in","it":"Arrivo","de":"Anreise","ru":"Заезд"}',
   '{"body":{"en":"Check-in from 15:00.\nThe key box is to the right of the door; the code is in your booking app.\nParking space number 12.","es":"Entrada a partir de las 15:00.\nLa caja de llaves está a la derecha de la puerta; el código está en la app de tu reserva.\nPlaza de aparcamiento número 12.","it":"Arrivo dalle 15:00.\nLa cassetta delle chiavi è a destra della porta; il codice è nell''app della prenotazione.\nPosto auto numero 12.","de":"Anreise ab 15:00 Uhr.\nDer Schlüsselkasten befindet sich rechts neben der Tür; den Code finden Sie in Ihrer Buchungs-App.\nStellplatz Nummer 12.","ru":"Заезд с 15:00.\nКлючница справа от двери; код указан в приложении, где вы бронировали.\nПарковочное место № 12."}}'),
  ('00000000-0000-4000-8000-000000000202', 20, 'panel', 'log-out', null, false,
   '{"es":"Salida","en":"Check-out","it":"Partenza","de":"Abreise","ru":"Выезд"}',
   '{"body":{"en":"Check-out by 11:00.\nLeave the keys in the key box and close the windows.","es":"Salida antes de las 11:00.\nDeja las llaves en la caja y cierra las ventanas.","it":"Partenza entro le 11:00.\nLascia le chiavi nella cassetta e chiudi le finestre.","de":"Abreise bis 11:00 Uhr.\nBitte Schlüssel in den Kasten legen und Fenster schließen.","ru":"Выезд до 11:00.\nОставьте ключи в ключнице и закройте окна."}}'),
  ('00000000-0000-4000-8000-000000000202', 30, 'panel', 'scroll-text', null, false,
   '{"es":"Normas","en":"House rules","it":"Regole","de":"Hausregeln","ru":"Правила"}',
   '{"body":{"en":"No smoking inside.\nQuiet hours from 22:00 to 08:00.\nNo parties.","es":"No se fuma dentro.\nSilencio de 22:00 a 08:00.\nNo se permiten fiestas.","it":"Vietato fumare all''interno.\nSilenzio dalle 22:00 alle 08:00.\nNiente feste.","de":"Rauchen im Haus verboten.\nNachtruhe von 22:00 bis 08:00 Uhr.\nKeine Partys.","ru":"Курение в помещении запрещено.\nТишина с 22:00 до 08:00.\nВечеринки запрещены."}}'),
  ('00000000-0000-4000-8000-000000000202', 40, 'panel', 'washing-machine', null, false,
   '{"es":"Aparatos","en":"Appliances","it":"Elettrodomestici","de":"Haushaltsgeräte","ru":"Бытовая техника"}',
   '{"body":{"en":"Washing machine: programme 3 (40°), detergent under the sink.\nAir conditioning: remote in the bedroom drawer.","es":"Lavadora: programa 3 (40°), detergente bajo el fregadero.\nAire acondicionado: mando en el cajón del dormitorio.","it":"Lavatrice: programma 3 (40°), detersivo sotto il lavello.\nAria condizionata: telecomando nel cassetto della camera.","de":"Waschmaschine: Programm 3 (40°), Waschmittel unter der Spüle.\nKlimaanlage: Fernbedienung in der Schlafzimmerschublade.","ru":"Стиральная машина: программа 3 (40°), средство под раковиной.\nКондиционер: пульт в ящике в спальне."}}'),
  ('00000000-0000-4000-8000-000000000202', 50, 'panel', 'siren', '#c2410c', false,
   '{"es":"Emergencias","en":"Emergencies","it":"Emergenze","de":"Notfälle","ru":"Экстренные службы"}',
   '{"body":{"en":"General emergencies: 112\nNearest pharmacy: Calle de Ejemplo 5 (example)","es":"Emergencias: 112\nFarmacia más cercana: Calle de Ejemplo 5 (ejemplo)","it":"Emergenze: 112\nFarmacia più vicina: Calle de Ejemplo 5 (esempio)","de":"Notruf: 112\nNächste Apotheke: Calle de Ejemplo 5 (Beispiel)","ru":"Экстренные службы: 112\nБлижайшая аптека: Calle de Ejemplo 5 (пример)"}}'),
  ('00000000-0000-4000-8000-000000000202', 60, 'panel', 'compass', '#15803d', false,
   '{"es":"Consejos","en":"Local tips","it":"Consigli","de":"Ausflugstipps","ru":"Достопримечательности"}',
   '{"body":{"en":"Beach 5 minutes on foot.\nSupermarket open until 22:00.\nSunset viewpoint: 15 minutes by car.","es":"Playa a 5 minutos a pie.\nSupermercado abierto hasta las 22:00.\nMirador para el atardecer: 15 minutos en coche.","it":"Spiaggia a 5 minuti a piedi.\nSupermercato aperto fino alle 22:00.\nBelvedere per il tramonto: 15 minuti in auto.","de":"Strand 5 Minuten zu Fuß.\nSupermarkt bis 22:00 Uhr geöffnet.\nAussichtspunkt für den Sonnenuntergang: 15 Minuten mit dem Auto.","ru":"Пляж в 5 минутах пешком.\nСупермаркет открыт до 22:00.\nСмотровая площадка для заката: 15 минут на машине."}}');

-- Comune di Esempio (T5: schede a blocchi, C1)
insert into public.tiles (screen_id, position, type, icon, color, in_action_bar, label, config) values
  ('00000000-0000-4000-8000-000000000204', 10, 'panel', 'landmark', null, false,
   '{"es":"Oficinas","en":"Offices","de":"Ämter"}',
   '{"blocks":[{"type":"contacts","title":{"es":"Ayuntamiento","en":"Town hall","de":"Rathaus"},"items":[{"label":{"es":"Centralita","en":"Switchboard","de":"Zentrale"},"kind":"phone","value":"+34600000003","note":{"es":"Plaza de Ejemplo 1","en":"Plaza de Ejemplo 1","de":"Plaza de Ejemplo 1"}},{"label":{"es":"Correo","en":"Email","de":"E-Mail"},"kind":"email","value":"info@example.com"}]},{"type":"hours","title":{"es":"Registro","en":"Registry","de":"Bürgerbüro"},"periods":[{"days":{"mon":[["08:00","14:00"]],"tue":[["08:00","14:00"]],"wed":[["08:00","14:00"]],"thu":[["08:00","14:00"],["16:00","18:30"]],"fri":[["08:00","14:00"]],"sat":[],"sun":[]}}]},{"type":"hours","title":{"es":"Punto limpio","en":"Recycling centre","de":"Wertstoffhof"},"periods":[{"label":{"es":"Verano","en":"Summer","de":"Sommer"},"from":"04-01","to":"09-30","days":{"mon":[["15:00","19:00"]],"tue":[["15:00","19:00"]],"wed":[["15:00","19:00"]],"thu":[["15:00","19:00"]],"fri":[["15:00","19:00"]],"sat":[["09:00","12:00"],["15:00","19:00"]],"sun":[]}},{"label":{"es":"Invierno","en":"Winter","de":"Winter"},"from":"10-01","to":"03-31","days":{"mon":[["13:00","17:00"]],"tue":[["13:00","17:00"]],"wed":[["13:00","17:00"]],"thu":[["13:00","17:00"]],"fri":[["13:00","17:00"]],"sat":[["09:00","12:00"],["14:00","17:00"]],"sun":[]}}]}]}'),
  ('00000000-0000-4000-8000-000000000204', 20, 'panel', 'phone-call', null, false,
   '{"es":"Teléfonos útiles","en":"Useful numbers","de":"Wichtige Nummern"}',
   '{"blocks":[{"type":"contacts","items":[{"label":{"es":"Emergencias","en":"Emergencies","de":"Notruf"},"kind":"phone","value":"112"},{"label":{"es":"Policía local","en":"Local police","de":"Ortspolizei"},"kind":"phone","value":"+34600000007","note":{"es":"Número de ejemplo","en":"Example number","de":"Beispielnummer"}},{"label":{"es":"Farmacia de guardia","en":"Pharmacy on duty","de":"Notdienst-Apotheke"},"kind":"phone","value":"+34600000006","note":{"es":"Número de ejemplo","en":"Example number","de":"Beispielnummer"}}]}]}'),
  ('00000000-0000-4000-8000-000000000204', 30, 'panel', 'megaphone', '#b45309', false,
   '{"es":"Avisos","en":"Notices","de":"Bekanntmachungen"}',
   '{"blocks":[{"type":"notice","tone":"warning","title":{"es":"Corte de agua","en":"Water outage","de":"Wasserabschaltung"},"body":{"es":"Martes de 9:00 a 12:00 en la calle de Ejemplo (aviso de ejemplo).","en":"Tuesday 9:00–12:00 on Calle de Ejemplo (example notice).","de":"Dienstag 9–12 Uhr in der Calle de Ejemplo (Beispielhinweis)."}},{"type":"notice","tone":"info","body":{"es":"Fiestas patronales del 10 al 15 de agosto.","en":"Town festival from 10 to 15 August.","de":"Stadtfest vom 10. bis 15. August."}}]}'),
  ('00000000-0000-4000-8000-000000000204', 35, 'panel', 'recycle', '#15803d', false,
   '{"es":"Residuos","en":"Waste","de":"Abfall"}',
   '{"blocks":[{"type":"weekly","title":{"es":"Recogida puerta a puerta","en":"Door-to-door collection","de":"Abholung an der Haustür"},"items":[{"day":"mon","label":{"es":"Orgánico","en":"Organic","de":"Bioabfall"},"color":"brown"},{"day":"wed","label":{"es":"Resto","en":"General waste","de":"Restmüll"},"color":"grey"},{"day":"thu","label":{"es":"Vidrio","en":"Glass","de":"Glas"},"color":"green"},{"day":"thu","label":{"es":"Envases","en":"Packaging","de":"Verpackungen"},"color":"yellow"},{"day":"thu","label":{"es":"Papel","en":"Paper","de":"Papier"},"color":"blue"},{"day":"fri","label":{"es":"Orgánico","en":"Organic","de":"Bioabfall"},"color":"brown"}]},{"type":"list","title":{"es":"Al punto limpio","en":"To the recycling centre","de":"Zum Wertstoffhof"},"items":[{"es":"Muebles y colchones","en":"Furniture and mattresses","de":"Möbel und Matratzen"},{"es":"Aparatos eléctricos","en":"Electrical appliances","de":"Elektrogeräte"},{"es":"Aceite usado","en":"Used oil","de":"Altöl"}]},{"type":"text","body":{"es":"Saca los cubos la noche anterior, después de las 20:00.","en":"Put the bins out the evening before, after 20:00.","de":"Tonnen am Vorabend nach 20 Uhr hinausstellen."}}]}'),
  ('00000000-0000-4000-8000-000000000204', 40, 'link', 'globe', null, false,
   '{"es":"Web","en":"Website","de":"Website"}',
   '{"url":"https://example.com/comune"}'),
  ('00000000-0000-4000-8000-000000000204', 50, 'contact', 'phone', null, true,
   '{"es":"Llamar","en":"Call","de":"Anrufen"}',
   '{"kind":"phone","value":"+34600000003"}');

-- Laura Esempio
insert into public.tiles (screen_id, position, type, icon, color, in_action_bar, label, config) values
  ('00000000-0000-4000-8000-000000000205', 10, 'contact', 'phone', null, true,
   '{"it":"Chiama","es":"Llamar","en":"Call"}', '{"kind":"phone","value":"+34600000004"}'),
  ('00000000-0000-4000-8000-000000000205', 20, 'contact', 'message-circle', '#15803d', true,
   '{"it":"WhatsApp","es":"WhatsApp","en":"WhatsApp"}', '{"kind":"whatsapp","value":"+34600000004"}'),
  ('00000000-0000-4000-8000-000000000205', 30, 'contact', 'mail', '#0e7490', false,
   '{"it":"Email","es":"Email","en":"Email"}', '{"kind":"email","value":"laura@example.com"}'),
  ('00000000-0000-4000-8000-000000000205', 40, 'link', 'briefcase', '#334155', false,
   '{"it":"LinkedIn","es":"LinkedIn","en":"LinkedIn"}', '{"url":"https://example.com/linkedin"}'),
  ('00000000-0000-4000-8000-000000000205', 50, 'link', 'camera', null, false,
   '{"it":"Portfolio","es":"Portafolio","en":"Portfolio"}', '{"url":"https://example.com/portfolio"}');

-- Solar Esempio S.L.
insert into public.tiles (screen_id, position, type, icon, color, in_action_bar, label, config) values
  ('00000000-0000-4000-8000-000000000206', 10, 'file', 'file-text', null, false,
   '{"es":"Catálogo","en":"Brochure","de":"Broschüre","ru":"Буклет"}',
   '{"url":"/esempi/brochure-esempio.pdf"}'),
  ('00000000-0000-4000-8000-000000000206', 20, 'link', 'globe', '#0e7490', false,
   '{"es":"Web","en":"Website","de":"Website","ru":"Сайт"}', '{"url":"https://example.com/solar"}'),
  ('00000000-0000-4000-8000-000000000206', 30, 'contact', 'mail', '#b45309', false,
   '{"es":"Presupuesto","en":"Get a quote","de":"Angebot anfordern","ru":"Рассчитать стоимость"}',
   '{"kind":"email","value":"preventivi@example.com"}'),
  ('00000000-0000-4000-8000-000000000206', 40, 'contact', 'map-pin', '#4338ca', false,
   '{"es":"Dónde estamos","en":"Find us","de":"Standort","ru":"Где мы находимся"}',
   '{"kind":"map","value":"Polígono de Ejemplo 7, Granadilla"}'),
  ('00000000-0000-4000-8000-000000000206', 50, 'contact', 'phone', null, true,
   '{"es":"Llamar","en":"Call","de":"Anrufen","ru":"Позвонить"}', '{"kind":"phone","value":"+34600000005"}'),
  ('00000000-0000-4000-8000-000000000206', 60, 'panel', 'sun', '#b45309', false,
   '{"es":"Ahorro","en":"Savings","de":"Ersparnis","ru":"Экономия"}',
   '{"body":{"es":"Una instalación de 4 kW cubre de media el 70 % del consumo de una casa (dato de ejemplo).","en":"A 4 kW system covers on average 70% of a home''s consumption (example figure).","de":"Eine 4-kW-Anlage deckt im Schnitt 70 % des Verbrauchs eines Hauses (Beispielwert).","ru":"Установка на 4 кВт в среднем покрывает 70 % потребления дома (пример)."}}');

-- ---------------------------------------------------------------------------
-- T1.5: sfondi e loghi dei servizi
-- ---------------------------------------------------------------------------

update public.profiles p set background = v.bg
from (values
  ('trattoria-del-molo', 'bistrot-giardino'),
  ('casa-atlantico', 'spiaggia-tramonto'),
  ('comune-di-esempio', 'citta-viale'),
  ('laura-esempio', 'valle-tramonto'),
  ('solar-esempio', 'montagne-alba'),
  ('vuoto-esempio', 'mare-scogli')
) as v (slug, bg)
where p.slug = v.slug;

-- Icone con il logo del servizio (la configurazione resta quella di T1).
update public.tiles t set service = 'whatsapp'
where t.config ->> 'kind' = 'whatsapp'
  and t.screen_id in (select s.id from public.screens s join public.profiles p on p.id = s.profile_id
                      where p.organization_id = '00000000-0000-4000-8000-000000000001');

update public.tiles t set service = v.service
from (values
  ('00000000-0000-4000-8000-000000000201'::uuid, 50, 'google_maps'),
  ('00000000-0000-4000-8000-000000000201'::uuid, 60, 'instagram'),
  ('00000000-0000-4000-8000-000000000201'::uuid, 70, 'google_reviews'),
  ('00000000-0000-4000-8000-000000000205'::uuid, 40, 'linkedin'),
  ('00000000-0000-4000-8000-000000000206'::uuid, 40, 'google_maps')
) as v (screen_id, position, service)
where t.screen_id = v.screen_id and t.position = v.position;

-- La Trattoria ha più di 24 icone: la griglia va su due pagine (4×6, prima pagina piena).
insert into public.tiles (screen_id, position, type, icon, service, label, config) values
  ('00000000-0000-4000-8000-000000000201', 90,  'link', 'star',         'tripadvisor', '{"es":"Tripadvisor","en":"Tripadvisor","it":"Tripadvisor","de":"Tripadvisor","ru":"Tripadvisor"}', '{"url":"https://example.com/tripadvisor"}'),
  ('00000000-0000-4000-8000-000000000201', 100, 'link', 'calendar-check','thefork',    '{"es":"TheFork","en":"TheFork","it":"TheFork","de":"TheFork","ru":"TheFork"}', '{"url":"https://example.com/thefork"}'),
  ('00000000-0000-4000-8000-000000000201', 110, 'link', 'shopping-bag', 'ubereats',    '{"es":"Uber Eats","en":"Uber Eats","it":"Uber Eats","de":"Uber Eats","ru":"Uber Eats"}', '{"url":"https://example.com/ubereats"}'),
  ('00000000-0000-4000-8000-000000000201', 120, 'link', 'shopping-bag', 'glovo',       '{"es":"Glovo","en":"Glovo","it":"Glovo","de":"Glovo","ru":"Glovo"}', '{"url":"https://example.com/glovo"}'),
  ('00000000-0000-4000-8000-000000000201', 130, 'link', 'shopping-bag', 'justeat',     '{"es":"Just Eat","en":"Just Eat","it":"Just Eat","de":"Just Eat","ru":"Just Eat"}', '{"url":"https://example.com/justeat"}'),
  ('00000000-0000-4000-8000-000000000201', 140, 'link', 'camera',       'facebook',    '{"es":"Facebook","en":"Facebook","it":"Facebook","de":"Facebook","ru":"Facebook"}', '{"url":"https://example.com/facebook"}'),
  ('00000000-0000-4000-8000-000000000201', 150, 'link', 'camera',       'tiktok',      '{"es":"TikTok","en":"TikTok","it":"TikTok","de":"TikTok","ru":"TikTok"}', '{"url":"https://example.com/tiktok"}'),
  ('00000000-0000-4000-8000-000000000201', 160, 'link', 'globe',        null,          '{"es":"Web","en":"Website","it":"Sito web","de":"Website","ru":"Сайт"}', '{"url":"https://example.com/trattoria"}'),
  ('00000000-0000-4000-8000-000000000201', 170, 'link', 'camera',       'youtube',     '{"es":"YouTube","en":"YouTube","it":"YouTube","de":"YouTube","ru":"YouTube"}', '{"url":"https://example.com/youtube"}'),
  ('00000000-0000-4000-8000-000000000201', 180, 'link', 'link',         'paypal',      '{"es":"Propina","en":"Tip","it":"Mancia","de":"Trinkgeld","ru":"Чаевые"}', '{"url":"https://example.com/paypal"}'),
  ('00000000-0000-4000-8000-000000000201', 190, 'link', 'utensils', null, '{"es":"Vinos","en":"Wines","it":"Vini","de":"Weine","ru":"Вина"}', '{"url":"https://example.com/vini"}'),
  ('00000000-0000-4000-8000-000000000201', 200, 'link', 'calendar-check', null, '{"es":"Eventos","en":"Events","it":"Eventi","de":"Events","ru":"События"}', '{"url":"https://example.com/eventi"}'),
  ('00000000-0000-4000-8000-000000000201', 210, 'link', 'images', null, '{"es":"Galería","en":"Gallery","it":"Galleria","de":"Galerie","ru":"Галерея"}', '{"url":"https://example.com/galleria"}'),
  ('00000000-0000-4000-8000-000000000201', 220, 'link', 'star', null, '{"es":"Tarjeta regalo","en":"Gift card","it":"Buono regalo","de":"Gutschein","ru":"Подарочная карта"}', '{"url":"https://example.com/buono"}'),
  ('00000000-0000-4000-8000-000000000201', 230, 'link', 'globe', null, '{"es":"Quiénes somos","en":"About us","it":"Chi siamo","de":"Über uns","ru":"О нас"}', '{"url":"https://example.com/chi-siamo"}'),
  ('00000000-0000-4000-8000-000000000201', 240, 'link', 'shopping-bag', null, '{"es":"Catering","en":"Catering","it":"Catering","de":"Catering","ru":"Кейтеринг"}', '{"url":"https://example.com/catering"}'),
  ('00000000-0000-4000-8000-000000000201', 250, 'link', 'map-pin', null, '{"es":"Aparcamiento","en":"Parking","it":"Parcheggio","de":"Parken","ru":"Парковка"}', '{"url":"https://example.com/parcheggio"}'),
  ('00000000-0000-4000-8000-000000000201', 260, 'link', 'link', null, '{"es":"Boletín","en":"Newsletter","it":"Newsletter","de":"Newsletter","ru":"Рассылка"}', '{"url":"https://example.com/newsletter"}'),
  ('00000000-0000-4000-8000-000000000201', 270, 'link', 'calendar-check', null, '{"es":"Grupos","en":"Groups","it":"Gruppi","de":"Gruppen","ru":"Группы"}', '{"url":"https://example.com/gruppi"}'),
  ('00000000-0000-4000-8000-000000000201', 280, 'link', 'images', null, '{"es":"Terraza","en":"Terrace","it":"Terrazza","de":"Terrasse","ru":"Терраса"}', '{"url":"https://example.com/terrazza"}'),
  ('00000000-0000-4000-8000-000000000201', 290, 'link', 'globe', null, '{"es":"Trabaja con nosotros","en":"Jobs","it":"Lavora con noi","de":"Jobs","ru":"Вакансии"}', '{"url":"https://example.com/lavoro"}'),
  ('00000000-0000-4000-8000-000000000201', 300, 'link', 'star', null, '{"es":"Opiniones","en":"Feedback","it":"Opinioni","de":"Feedback","ru":"Мнения"}', '{"url":"https://example.com/opinioni"}');

-- Laura: servizi del portfolio (catalogo completo T1.5).
insert into public.tiles (screen_id, position, type, icon, service, label, config) values
  ('00000000-0000-4000-8000-000000000205', 60, 'link', 'images', 'behance',   '{"it":"Behance","es":"Behance","en":"Behance"}',   '{"url":"https://example.com/behance"}'),
  ('00000000-0000-4000-8000-000000000205', 70, 'link', 'camera', 'vsco',      '{"it":"VSCO","es":"VSCO","en":"VSCO"}',            '{"url":"https://example.com/vsco"}'),
  ('00000000-0000-4000-8000-000000000205', 80, 'link', 'images', 'pinterest', '{"it":"Pinterest","es":"Pinterest","en":"Pinterest"}', '{"url":"https://example.com/pinterest"}');

-- T1.5: Solar ha il modulo "Senza marchio" (esempio di profilo senza il
-- marchio DonkeyTap); gli altri esempi sono nella versione gratuita.
insert into public.entitlements (profile_id, module_key, origin)
select id, 'no_branding', 'admin' from public.profiles where slug = 'solar-esempio';

-- T1.5 (C4): Wi-Fi vero della Casa Atlántico, con "Copia la password". Dati inventati.
insert into public.tiles (screen_id, position, type, icon, label, config) values
  ('00000000-0000-4000-8000-000000000202', 5, 'wifi', 'wifi',
   '{"es":"Wi-Fi","en":"Wi-Fi","it":"Wi-Fi","de":"WLAN","ru":"Wi-Fi"}',
   '{"ssid":"CasaAtlantico_Ejemplo","password":"ejemplo-2027","security":"WPA"}');

-- ---------------------------------------------------------------------------
-- T7 (L1–L5): pagina da creator con le funzioni "da Linktree": cartella,
-- icone in evidenza, video e musica, avviso, codice su un'icona, icona
-- programmata. Dati inventati; il video è Big Buck Bunny (Blender
-- Foundation, licenza Creative Commons).
-- ---------------------------------------------------------------------------

insert into public.profiles (id, organization_id, profile_type, category, template, slug, status,
  theme, default_language, languages, name, tagline, verified, founder, background)
values
  ('00000000-0000-4000-8000-000000000109', '00000000-0000-4000-8000-000000000001',
   'person', 'creator', 'person', 'creator-esempio', 'published', 'notte', 'it',
   array['it', 'es', 'en', 'de', 'ru'],
   '{"it":"Mara Creator (esempio)","es":"Mara Creator (ejemplo)","en":"Mara Creator (example)","de":"Mara Creator (Beispiel)","ru":"Мара Креатор (пример)"}',
   '{"it":"Video, musica e viaggi alle Canarie","es":"Vídeos, música y viajes por Canarias","en":"Videos, music and Canary Islands travel","de":"Videos, Musik und Reisen auf den Kanaren","ru":"Видео, музыка и путешествия по Канарам"}',
   false, false, 'mare-scogli');

insert into public.screens (id, profile_id, name, notice) values
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000109', 'Principale', null);

insert into public.tiles (id, screen_id, position, type, icon, color, service, highlight, content_warning, label, config) values
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000210', 10, 'embed', 'camera', null, 'youtube', 'large', null,
   '{"it":"Ultimo video","es":"Último vídeo","en":"Latest video","de":"Neuestes Video","ru":"Новое видео"}',
   '{"provider":"youtube","url":"https://www.youtube.com/watch?v=aqz-KE-bpKQ"}'),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000210', 20, 'folder', 'folder', null, null, null, null,
   '{"it":"Social","es":"Redes","en":"Socials","de":"Social Media","ru":"Соцсети"}', '{}'),
  ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000210', 30, 'embed', 'calendar-check', null, 'calendly', 'pulse', null,
   '{"it":"Prenota una call","es":"Reserva una llamada","en":"Book a call","de":"Termin buchen","ru":"Записаться на звонок"}',
   '{"provider":"calendly","url":"https://calendly.com/esempio/30min"}'),
  ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000210', 40, 'link', 'star', '#7c3aed', null, null, null,
   '{"it":"Contenuti riservati","es":"Contenido reservado","en":"Members only","de":"Nur für Mitglieder","ru":"Только для своих"}',
   '{"url":"https://example.com/riservato"}'),
  ('00000000-0000-4000-8000-000000000305', '00000000-0000-4000-8000-000000000210', 50, 'link', 'images', '#b91c1c', null, null, 'sensitive',
   '{"it":"Dietro le quinte","es":"Detrás de cámaras","en":"Behind the scenes","de":"Hinter den Kulissen","ru":"За кадром"}',
   '{"url":"https://example.com/backstage"}'),
  ('00000000-0000-4000-8000-000000000306', '00000000-0000-4000-8000-000000000210', 60, 'embed', 'link', null, 'spotify', null, null,
   '{"it":"Playlist","es":"Playlist","en":"Playlist","de":"Playlist","ru":"Плейлист"}',
   '{"provider":"spotify","url":"https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"}'),
  ('00000000-0000-4000-8000-000000000307', '00000000-0000-4000-8000-000000000210', 70, 'link', 'calendar-check', null, null, null, null,
   '{"it":"Saldi di Natale","es":"Rebajas de Navidad","en":"Christmas sale","de":"Weihnachtsaktion","ru":"Рождественская распродажа"}',
   '{"url":"https://example.com/saldi"}');

insert into public.tiles (screen_id, parent_id, position, type, icon, service, label, config) values
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000302', 1, 'link', 'camera', 'instagram', '{"it":"Instagram","es":"Instagram","en":"Instagram","de":"Instagram","ru":"Instagram"}', '{"url":"https://example.com/instagram"}'),
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000302', 2, 'link', 'camera', 'tiktok', '{"it":"TikTok","es":"TikTok","en":"TikTok","de":"TikTok","ru":"TikTok"}', '{"url":"https://example.com/tiktok"}'),
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000302', 3, 'link', 'camera', 'youtube', '{"it":"YouTube","es":"YouTube","en":"YouTube","de":"YouTube","ru":"YouTube"}', '{"url":"https://example.com/youtube"}'),
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000302', 4, 'link', 'camera', 'facebook', '{"it":"Facebook","es":"Facebook","en":"Facebook","de":"Facebook","ru":"Facebook"}', '{"url":"https://example.com/facebook"}'),
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000302', 5, 'link', 'images', 'pinterest', '{"it":"Pinterest","es":"Pinterest","en":"Pinterest","de":"Pinterest","ru":"Pinterest"}', '{"url":"https://example.com/pinterest"}');

-- Codice dell'icona "Contenuti riservati": esempio2027 (maiuscole e minuscole non contano).
insert into public.tile_pins (tile_id, pin_hash)
values ('00000000-0000-4000-8000-000000000304', extensions.crypt('esempio2027', extensions.gen_salt('bf', 8)));

-- L5: "Saldi di Natale" si vede solo dal 2099 (modulo Icone programmate acceso).
update public.tiles set show_from = '2099-12-01 00:00+00' where id = '00000000-0000-4000-8000-000000000307';
insert into public.entitlements (profile_id, module_key, origin)
values ('00000000-0000-4000-8000-000000000109', 'scheduled_tiles', 'admin');
