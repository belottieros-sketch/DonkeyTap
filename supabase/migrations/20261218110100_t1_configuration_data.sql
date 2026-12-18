-- T1: dati di configurazione (tipi di profilo, categorie, temi, modelli).
-- Sono dati del prodotto, non dati di esempio: servono anche in produzione e
-- in T6 si modificano dall'admin. I profili di esempio stanno in seed.sql.

insert into public.profile_types (key, position, names) values
  ('restaurant', 10, '{"es":"Restaurante","en":"Restaurant","it":"Ristorante","de":"Restaurant","ru":"Ресторан"}'),
  ('rental', 20, '{"es":"Alojamiento vacacional","en":"Holiday rental","it":"Casa vacanza","de":"Ferienunterkunft","ru":"Апартаменты для отдыха"}'),
  ('municipality', 30, '{"es":"Ayuntamiento","en":"Town council","it":"Comune","de":"Gemeinde","ru":"Муниципалитет"}'),
  ('person', 40, '{"es":"Persona","en":"Person","it":"Persona","de":"Person","ru":"Человек"}'),
  ('business', 50, '{"es":"Empresa","en":"Business","it":"Azienda","de":"Unternehmen","ru":"Компания"}');

insert into public.categories (key, profile_type, position, names) values
  ('restaurant', 'restaurant', 10, '{"es":"Restaurante","en":"Restaurant","it":"Ristorante","de":"Restaurant","ru":"Ресторан"}'),
  ('pizzeria', 'restaurant', 20, '{"es":"Pizzería","en":"Pizzeria","it":"Pizzeria","de":"Pizzeria","ru":"Пиццерия"}'),
  ('bar', 'restaurant', 30, '{"es":"Bar","en":"Bar","it":"Bar","de":"Bar","ru":"Бар"}'),
  ('cafe', 'restaurant', 40, '{"es":"Cafetería","en":"Café","it":"Caffetteria","de":"Café","ru":"Кафе"}'),
  ('apartment', 'rental', 10, '{"es":"Apartamento","en":"Apartment","it":"Appartamento","de":"Wohnung","ru":"Квартира"}'),
  ('villa', 'rental', 20, '{"es":"Villa","en":"Villa","it":"Villa","de":"Villa","ru":"Вилла"}'),
  ('town_hall', 'municipality', 10, '{"es":"Ayuntamiento","en":"Town hall","it":"Municipio","de":"Rathaus","ru":"Мэрия"}'),
  ('tourist_office', 'municipality', 20, '{"es":"Oficina de turismo","en":"Tourist office","it":"Ufficio turistico","de":"Touristeninformation","ru":"Туристический офис"}'),
  ('professional', 'person', 10, '{"es":"Profesional","en":"Professional","it":"Professionista","de":"Fachkraft","ru":"Специалист"}'),
  ('creator', 'person', 20, '{"es":"Creador","en":"Creator","it":"Creatore","de":"Creator","ru":"Автор"}'),
  ('services', 'business', 10, '{"es":"Servicios","en":"Services","it":"Servizi","de":"Dienstleistungen","ru":"Услуги"}'),
  ('shop', 'business', 20, '{"es":"Tienda","en":"Shop","it":"Negozio","de":"Geschäft","ru":"Магазин"}');

-- Il colore principale viene corretto in automatico se il contrasto non basta
-- (src/lib/theme). La forma delle icone resta originale: niente cornici Apple.
insert into public.themes (key, position, accent, tile_shape, names) values
  ('mare', 10, '#0e7490', 'rounded', '{"es":"Mar","en":"Sea","it":"Mare","de":"Meer","ru":"Море"}'),
  ('sabbia', 20, '#b45309', 'rounded', '{"es":"Arena","en":"Sand","it":"Sabbia","de":"Sand","ru":"Песок"}'),
  ('lava', 30, '#c2410c', 'square', '{"es":"Lava","en":"Lava","it":"Lava","de":"Lava","ru":"Лава"}'),
  ('bosco', 40, '#15803d', 'circle', '{"es":"Bosque","en":"Forest","it":"Bosco","de":"Wald","ru":"Лес"}'),
  ('notte', 50, '#4338ca', 'rounded', '{"es":"Noche","en":"Night","it":"Notte","de":"Nacht","ru":"Ночь"}'),
  ('ardesia', 60, '#334155', 'square', '{"es":"Pizarra","en":"Slate","it":"Ardesia","de":"Schiefer","ru":"Сланец"}'),
  ('fiore', 70, '#be185d', 'circle', '{"es":"Flor","en":"Flower","it":"Fiore","de":"Blume","ru":"Цветок"}');

-- Modelli: schermate e icone iniziali. In T2 l'editor li copia nel profilo
-- nuovo; i valori tra parentesi angolari li compila il titolare.
insert into public.templates (key, profile_type, theme, position, names, definition) values
  ('restaurant', 'restaurant', 'lava', 10,
   '{"es":"Restaurante","en":"Restaurant","it":"Ristorante","de":"Restaurant","ru":"Ресторан"}',
   '{"screens":[{"name":"Principal","audience":"default","tiles":[
      {"type":"panel","icon":"utensils","label":{"es":"Menú","en":"Menu","it":"Menù","de":"Speisekarte","ru":"Меню"}},
      {"type":"contact","icon":"phone","kind":"phone","in_action_bar":true,"label":{"es":"Reservar","en":"Book","it":"Prenota","de":"Reservieren","ru":"Бронь"}},
      {"type":"contact","icon":"message-circle","kind":"whatsapp","in_action_bar":true,"label":{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp","de":"WhatsApp","ru":"WhatsApp"}},
      {"type":"link","icon":"shopping-bag","label":{"es":"Para llevar","en":"Takeaway","it":"Asporto","de":"Zum Mitnehmen","ru":"С собой"}},
      {"type":"contact","icon":"map-pin","kind":"map","label":{"es":"Cómo llegar","en":"Directions","it":"Come arrivare","de":"Anfahrt","ru":"Как добраться"}},
      {"type":"link","icon":"camera","label":{"es":"Instagram","en":"Instagram","it":"Instagram","de":"Instagram","ru":"Instagram"}},
      {"type":"link","icon":"star","label":{"es":"Reseñas","en":"Reviews","it":"Recensioni","de":"Bewertungen","ru":"Отзывы"}}
   ]}]}'),
  ('rental', 'rental', 'mare', 20,
   '{"es":"Alojamiento vacacional","en":"Holiday rental","it":"Casa vacanza","de":"Ferienunterkunft","ru":"Апартаменты для отдыха"}',
   '{"screens":[
     {"name":"Plataformas","audience":"default","tiles":[
      {"type":"panel","icon":"key-round","label":{"es":"Llegada","en":"Check-in","it":"Arrivo","de":"Anreise","ru":"Заезд"}},
      {"type":"panel","icon":"log-out","label":{"es":"Salida","en":"Check-out","it":"Partenza","de":"Abreise","ru":"Выезд"}},
      {"type":"panel","icon":"scroll-text","label":{"es":"Normas","en":"House rules","it":"Regole","de":"Hausregeln","ru":"Правила"}},
      {"type":"panel","icon":"washing-machine","label":{"es":"Aparatos","en":"Appliances","it":"Elettrodomestici","de":"Geräte","ru":"Техника"}},
      {"type":"panel","icon":"siren","label":{"es":"Emergencias","en":"Emergencies","it":"Emergenze","de":"Notfälle","ru":"Экстренные"}},
      {"type":"panel","icon":"compass","label":{"es":"Consejos","en":"Local tips","it":"Consigli","de":"Tipps","ru":"Советы"}}
     ]},
     {"name":"Huéspedes directos","audience":"direct_guest","tiles":[
      {"type":"panel","icon":"key-round","label":{"es":"Llegada","en":"Check-in","it":"Arrivo","de":"Anreise","ru":"Заезд"}},
      {"type":"contact","icon":"message-circle","kind":"whatsapp","in_action_bar":true,"label":{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp","de":"WhatsApp","ru":"WhatsApp"}},
      {"type":"link","icon":"calendar-check","label":{"es":"Volver a reservar","en":"Book again","it":"Prenota di nuovo","de":"Wieder buchen","ru":"Забронировать снова"}}
     ]}
   ]}'),
  ('municipality', 'municipality', 'ardesia', 30,
   '{"es":"Ayuntamiento","en":"Town council","it":"Comune","de":"Gemeinde","ru":"Муниципалитет"}',
   '{"screens":[{"name":"Principal","audience":"default","tiles":[
      {"type":"panel","icon":"landmark","label":{"es":"Oficinas","en":"Offices","it":"Uffici","de":"Ämter","ru":"Офисы"}},
      {"type":"panel","icon":"phone-call","label":{"es":"Teléfonos útiles","en":"Useful numbers","it":"Numeri utili","de":"Wichtige Nummern","ru":"Полезные номера"}},
      {"type":"panel","icon":"megaphone","label":{"es":"Avisos","en":"Notices","it":"Avvisi","de":"Hinweise","ru":"Объявления"}},
      {"type":"link","icon":"globe","label":{"es":"Web","en":"Website","it":"Sito","de":"Website","ru":"Сайт"}}
   ]}]}'),
  ('person', 'person', 'fiore', 40,
   '{"es":"Persona","en":"Person","it":"Persona","de":"Person","ru":"Человек"}',
   '{"screens":[{"name":"Principal","audience":"default","tiles":[
      {"type":"contact","icon":"phone","kind":"phone","in_action_bar":true,"label":{"es":"Llamar","en":"Call","it":"Chiama","de":"Anrufen","ru":"Позвонить"}},
      {"type":"contact","icon":"message-circle","kind":"whatsapp","in_action_bar":true,"label":{"es":"WhatsApp","en":"WhatsApp","it":"WhatsApp","de":"WhatsApp","ru":"WhatsApp"}},
      {"type":"contact","icon":"mail","kind":"email","label":{"es":"Email","en":"Email","it":"Email","de":"E-Mail","ru":"Почта"}},
      {"type":"link","icon":"briefcase","label":{"es":"LinkedIn","en":"LinkedIn","it":"LinkedIn","de":"LinkedIn","ru":"LinkedIn"}},
      {"type":"link","icon":"camera","label":{"es":"Instagram","en":"Instagram","it":"Instagram","de":"Instagram","ru":"Instagram"}}
   ]}]}'),
  ('business', 'business', 'bosco', 50,
   '{"es":"Empresa","en":"Business","it":"Azienda","de":"Unternehmen","ru":"Компания"}',
   '{"screens":[{"name":"Principal","audience":"default","tiles":[
      {"type":"file","icon":"file-text","label":{"es":"Catálogo","en":"Brochure","it":"Brochure","de":"Broschüre","ru":"Буклет"}},
      {"type":"link","icon":"globe","label":{"es":"Web","en":"Website","it":"Sito","de":"Website","ru":"Сайт"}},
      {"type":"contact","icon":"mail","kind":"email","label":{"es":"Presupuesto","en":"Get a quote","it":"Preventivo","de":"Angebot","ru":"Расчёт цены"}},
      {"type":"contact","icon":"map-pin","kind":"map","label":{"es":"Dónde estamos","en":"Find us","it":"Dove siamo","de":"Standort","ru":"Где мы"}},
      {"type":"contact","icon":"phone","kind":"phone","in_action_bar":true,"label":{"es":"Llamar","en":"Call","it":"Chiama","de":"Anrufen","ru":"Позвонить"}}
   ]}]}');
