-- T1.5: dati dei cataloghi servizi e sfondi (docs/PIANO-GRAFICA.md).
--
-- Servizi: solo marchi con un file ufficiale. Esclusi per ora:
--   - Amazon: il logo è usabile solo con il permesso scritto di Amazon;
--   - Babbel, Yandex Music, Ask.fm, Trovo: nessun file ufficiale.
-- Fondo, colore e dimensione seguono l'icona ufficiale dell'app di ogni marchio.

insert into public.link_services
  (key, service_group, name, url_template, icon, icon_dark, background, night, scale, position)
values
  ('whatsapp',       'messaging', 'WhatsApp',    'https://wa.me/{value}',                         '/brand/whatsapp.svg',    null, '#25d366', 'keep',  0.64, 10),
  ('telegram',       'messaging', 'Telegram',    'https://t.me/{value}',                          '/brand/telegram.svg',    null, '#ffffff', 'glass', 0.78, 20),
  ('gmail',          'messaging', 'Gmail',       null,                                            '/brand/gmail.png',       null, '#ffffff', 'glass', 0.62, 30),
  ('instagram',      'social',    'Instagram',   'https://www.instagram.com/{value}',             '/brand/instagram.svg',   null,
   'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)', 'keep', 0.62, 40),
  ('facebook',       'social',    'Facebook',    'https://www.facebook.com/{value}',              '/brand/facebook.svg',    null, '#ffffff', 'glass', 0.72, 50),
  ('tiktok',         'social',    'TikTok',      'https://www.tiktok.com/@{value}',               '/brand/tiktok.svg',      null, '#000000', 'keep',  0.58, 60),
  ('threads',        'social',    'Threads',     'https://www.threads.net/@{value}',              '/brand/threads.svg',     null, '#000000', 'keep',  0.58, 70),
  ('x',              'social',    'X',           'https://x.com/{value}',                         '/brand/x.svg',           null, '#000000', 'keep',  0.52, 80),
  ('pinterest',      'social',    'Pinterest',   'https://www.pinterest.com/{value}',             '/brand/pinterest.svg',   null, '#ffffff', 'glass', 0.74, 90),
  ('google_maps',    'maps',      'Google Maps', null,                                            '/brand/google-maps.png', null, '#ffffff', 'glass', 0.66, 100),
  ('google_reviews', 'reviews',   'Google',      'https://search.google.com/local/writereview?placeid={value}',
   '/brand/google.png', null, '#ffffff', 'glass', 0.56, 110),
  ('tripadvisor',    'reviews',   'Tripadvisor', null,                                            '/brand/tripadvisor.svg', null, '#34e0a1', 'keep',  0.70, 120),
  ('yelp',           'reviews',   'Yelp',        null,                                            '/brand/yelp.svg',        null, '#ff1a1a', 'keep',  0.60, 130),
  ('thefork',        'booking',   'TheFork',     null,                                            '/brand/thefork.png',     null, '#ffffff', 'glass', 0.66, 140),
  ('booking',        'booking',   'Booking.com', null,                                            '/brand/booking.svg',     null, '#003a9a', 'keep',  0.60, 150),
  ('airbnb',         'booking',   'Airbnb',      null,                                            '/brand/airbnb.svg',      null, '#ffffff', 'glass', 0.60, 160),
  ('ubereats',       'delivery',  'Uber Eats',   null,                                            '/brand/ubereats.svg',    null, '#06c167', 'keep',  0.70, 170),
  ('glovo',          'delivery',  'Glovo',       null,                                            '/brand/glovo.svg',       null, '#ffc244', 'keep',  0.58, 180),
  ('justeat',        'delivery',  'Just Eat',    null,                                            '/brand/justeat.svg',     null, '#ff8000', 'keep',  0.60, 190),
  ('deliveroo',      'delivery',  'Deliveroo',   null,                                            '/brand/deliveroo.svg',   null, '#00ccbc', 'keep',  0.60, 200),
  ('youtube',        'media',     'YouTube',     'https://www.youtube.com/@{value}',              '/brand/youtube.svg',     null, '#ffffff', 'glass', 0.66, 210),
  ('spotify',        'media',     'Spotify',     null,                                            '/brand/spotify.svg',     null, '#000000', 'keep',  0.66, 220),
  ('paypal',         'payments',  'PayPal',      'https://paypal.me/{value}',                     '/brand/paypal.svg', '/brand/paypal-dark.svg', '#ffffff', 'glass', 0.56, 230),
  ('linkedin',       'work',      'LinkedIn',    'https://www.linkedin.com/in/{value}',           '/brand/linkedin.png',    null, '#0a66c2', 'keep',  0.58, 240),
  ('slack',          'work',      'Slack',       null,                                            '/brand/slack.svg',       null, '#ffffff', 'glass', 0.60, 250),
  ('eventbrite',     'events',    'Eventbrite',  null,                                            '/brand/eventbrite.svg',  null, '#ffffff', 'glass', 0.66, 260);

-- Sfondi gratuiti: foto dall'abbonamento Freepik/Magnific di Eros, ritagliate e
-- convertite in WebP (assets/backgrounds/). Tono misurato sull'immagine.
insert into public.backgrounds (key, background_group, image, tone, position, names) values
  ('bistrot-giardino',  'restaurants', '/sfondi/bistrot-giardino.webp',  'dark',  10,
   '{"es":"Bistró en el jardín","en":"Garden bistro","it":"Bistrot in giardino","de":"Gartenbistro","ru":"Бистро в саду"}'),
  ('cena-scura',        'restaurants', '/sfondi/cena-scura.webp',        'dark',  20,
   '{"es":"Cena a la luz de las velas","en":"Candlelit dinner","it":"Cena a lume di candela","de":"Abendessen bei Kerzenlicht","ru":"Ужин при свечах"}'),
  ('pasta-marmo',       'restaurants', '/sfondi/pasta-marmo.webp',       'light', 30,
   '{"es":"Pasta sobre mármol","en":"Pasta on marble","it":"Pasta sul marmo","de":"Pasta auf Marmor","ru":"Паста на мраморе"}'),
  ('cucina-cucchiaio',  'restaurants', '/sfondi/cucina-cucchiaio.webp',  'dark',  40,
   '{"es":"Cocina","en":"Kitchen","it":"Cucina","de":"Küche","ru":"Кухня"}'),
  ('spiaggia-tramonto', 'sea',         '/sfondi/spiaggia-tramonto.webp', 'dark',  50,
   '{"es":"Playa al atardecer","en":"Beach at sunset","it":"Spiaggia al tramonto","de":"Strand bei Sonnenuntergang","ru":"Пляж на закате"}'),
  ('mare-onde',         'sea',         '/sfondi/mare-onde.webp',         'light', 60,
   '{"es":"Olas","en":"Waves","it":"Onde","de":"Wellen","ru":"Волны"}'),
  ('mare-scogli',       'sea',         '/sfondi/mare-scogli.webp',       'light', 70,
   '{"es":"Mar y rocas","en":"Sea and rocks","it":"Mare e scogli","de":"Meer und Felsen","ru":"Море и скалы"}'),
  ('citta-viale',       'city',        '/sfondi/citta-viale.webp',       'dark',  80,
   '{"es":"Avenida","en":"Boulevard","it":"Viale","de":"Allee","ru":"Бульвар"}'),
  ('citta-acqua',       'city',        '/sfondi/citta-acqua.webp',       'dark',  90,
   '{"es":"Ciudad junto al agua","en":"Waterfront city","it":"Città sull''acqua","de":"Stadt am Wasser","ru":"Город у воды"}'),
  ('citta-tramonto',    'city',        '/sfondi/citta-tramonto.webp',    'dark',  100,
   '{"es":"Ciudad al atardecer","en":"City at sunset","it":"Città al tramonto","de":"Stadt bei Sonnenuntergang","ru":"Город на закате"}'),
  ('valle-tramonto',    'landscapes',  '/sfondi/valle-tramonto.webp',    'dark',  110,
   '{"es":"Valle al atardecer","en":"Valley at sunset","it":"Valle al tramonto","de":"Tal bei Sonnenuntergang","ru":"Долина на закате"}'),
  ('cielo-rosso',       'landscapes',  '/sfondi/cielo-rosso.webp',       'dark',  120,
   '{"es":"Cielo rojo","en":"Red sky","it":"Cielo rosso","de":"Roter Himmel","ru":"Красное небо"}'),
  ('mare-di-nuvole',    'landscapes',  '/sfondi/mare-di-nuvole.webp',    'dark',  130,
   '{"es":"Mar de nubes","en":"Sea of clouds","it":"Mare di nuvole","de":"Wolkenmeer","ru":"Море облаков"}'),
  ('montagne-alba',     'landscapes',  '/sfondi/montagne-alba.webp',     'dark',  140,
   '{"es":"Montañas al alba","en":"Mountains at dawn","it":"Montagne all''alba","de":"Berge im Morgengrauen","ru":"Горы на рассвете"}'),
  ('strada-deserto',    'landscapes',  '/sfondi/strada-deserto.webp',    'dark',  150,
   '{"es":"Carretera en el desierto","en":"Desert road","it":"Strada nel deserto","de":"Wüstenstraße","ru":"Дорога в пустыне"}'),
  ('montagne-rosse',    'landscapes',  '/sfondi/montagne-rosse.webp',    'dark',  160,
   '{"es":"Montañas rojas","en":"Red mountains","it":"Montagne rosse","de":"Rote Berge","ru":"Красные горы"}'),
  ('luna-rossa',        'landscapes',  '/sfondi/luna-rossa.webp',        'dark',  170,
   '{"es":"Luna roja","en":"Red moon","it":"Luna rossa","de":"Roter Mond","ru":"Красная луна"}'),
  ('luna-rossa-notte',  'landscapes',  '/sfondi/luna-rossa-notte.webp',  'dark',  180,
   '{"es":"Luna roja de noche","en":"Red moon at night","it":"Luna rossa di notte","de":"Roter Mond bei Nacht","ru":"Красная луна ночью"}'),
  ('foresta-notte',     'landscapes',  '/sfondi/foresta-notte.webp',     'dark',  190,
   '{"es":"Bosque de noche","en":"Forest at night","it":"Foresta di notte","de":"Wald bei Nacht","ru":"Ночной лес"}'),
  ('dune',              'landscapes',  '/sfondi/dune.webp',              'dark',  200,
   '{"es":"Dunas","en":"Dunes","it":"Dune","de":"Dünen","ru":"Дюны"}');

-- Modelli: sfondo predefinito e servizi delle icone.
update public.templates set definition = definition || '{"background":"bistrot-giardino"}' where key = 'restaurant';
update public.templates set definition = definition || '{"background":"spiaggia-tramonto"}' where key = 'rental';
update public.templates set definition = definition || '{"background":"citta-viale"}' where key = 'municipality';
update public.templates set definition = definition || '{"background":"valle-tramonto"}' where key = 'person';
update public.templates set definition = definition || '{"background":"montagne-alba"}' where key = 'business';
