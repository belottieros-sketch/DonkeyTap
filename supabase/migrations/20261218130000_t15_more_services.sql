-- T1.5: catalogo completo dei servizi (docs/PIANO-GRAFICA.md, circa 75 negli
-- screenshot di Eros). Si aggiungono:
--   - 43 marchi con il logo di Simple Icons (CC0);
--   - 5 marchi senza file ufficiale utilizzabile (Amazon, Babbel, Yandex Music,
--     Ask.fm, Trovo): icona generica finché non arriva il file (Amazon: anche il
--     permesso scritto). Per questi `icon` è null e la schermata mostra l'icona
--     nostra dell'icona (tiles.icon).
-- Esclusi: Skype (chiuso nel 2025) e i marchi Apple (CLAUDE.md).

alter table public.link_services alter column icon drop not null;

alter table public.link_services drop constraint link_services_service_group_check;
alter table public.link_services add constraint link_services_service_group_check
  check (service_group in ('social', 'messaging', 'maps', 'reviews', 'booking', 'delivery',
                           'media', 'payments', 'work', 'portfolio', 'events', 'other'));

insert into public.link_services
  (key, service_group, name, url_template, icon, background, night, scale, position)
values
  -- Contatto e messaggi
  ('messenger',  'messaging', 'Messenger',  'https://m.me/{value}',                  '/brand/messenger.svg',
   'linear-gradient(45deg, #0099ff, #a033ff 60%, #ff5280)', 'keep', 0.62, 300),
  ('signal',     'messaging', 'Signal',     null,                                    '/brand/signal.svg',     '#3b45fd', 'keep',  0.62, 310),
  ('viber',      'messaging', 'Viber',      null,                                    '/brand/viber.svg',      '#7360f2', 'keep',  0.62, 320),
  ('line',       'messaging', 'LINE',       null,                                    '/brand/line.svg',       '#00c300', 'keep',  0.66, 330),
  ('wechat',     'messaging', 'WeChat',     null,                                    '/brand/wechat.svg',     '#07c160', 'keep',  0.62, 340),
  ('threema',    'messaging', 'Threema',    null,                                    '/brand/threema.svg',    '#000000', 'keep',  0.62, 350),
  ('discord',    'messaging', 'Discord',    'https://discord.gg/{value}',            '/brand/discord.svg',    '#5865f2', 'keep',  0.62, 360),
  ('zoom',       'messaging', 'Zoom',       null,                                    '/brand/zoom.svg',       '#0b5cff', 'keep',  0.62, 370),
  ('keybase',    'messaging', 'Keybase',    'https://keybase.io/{value}',            '/brand/keybase.svg',    '#33a0ff', 'keep',  0.60, 380),
  -- Social
  ('snapchat',   'social',    'Snapchat',   'https://www.snapchat.com/add/{value}',  '/brand/snapchat.svg',   '#fffc00', 'keep',  0.62, 400),
  ('twitch',     'social',    'Twitch',     'https://www.twitch.tv/{value}',         '/brand/twitch.svg',     '#9146ff', 'keep',  0.58, 410),
  ('vk',         'social',    'VK',         'https://vk.com/{value}',                '/brand/vk.svg',         '#0077ff', 'keep',  0.62, 420),
  ('qzone',      'social',    'Qzone',      null,                                    '/brand/qzone.svg',      '#ffffff', 'glass', 0.62, 430),
  ('reddit',     'social',    'Reddit',     'https://www.reddit.com/user/{value}',   '/brand/reddit.svg',     '#ff4500', 'keep',  0.66, 440),
  ('quora',      'social',    'Quora',      'https://www.quora.com/profile/{value}', '/brand/quora.svg',      '#b92b27', 'keep',  0.58, 450),
  ('tumblr',     'social',    'Tumblr',     'https://www.tumblr.com/{value}',        '/brand/tumblr.svg',     '#36465d', 'keep',  0.52, 460),
  ('clubhouse',  'social',    'Clubhouse',  null,                                    '/brand/clubhouse.svg',  '#ffe450', 'keep',  0.60, 470),
  -- Portfolio
  ('github',     'portfolio', 'GitHub',     'https://github.com/{value}',            '/brand/github.svg',     '#181717', 'keep',  0.62, 500),
  ('behance',    'portfolio', 'Behance',    'https://www.behance.net/{value}',       '/brand/behance.svg',    '#1769ff', 'keep',  0.62, 510),
  ('dribbble',   'portfolio', 'Dribbble',   'https://dribbble.com/{value}',          '/brand/dribbble.svg',   '#ea4c89', 'keep',  0.62, 520),
  ('vsco',       'portfolio', 'VSCO',       'https://vsco.co/{value}',               '/brand/vsco.svg',       '#000000', 'keep',  0.62, 530),
  ('flickr',     'portfolio', 'Flickr',     'https://www.flickr.com/photos/{value}', '/brand/flickr.svg',     '#ffffff', 'glass', 0.66, 540),
  ('medium',     'portfolio', 'Medium',     'https://medium.com/@{value}',           '/brand/medium.svg',     '#ffffff', 'keep',  0.74, 550),
  ('blogger',    'portfolio', 'Blogger',    null,                                    '/brand/blogger.svg',    '#ff5722', 'keep',  0.60, 560),
  ('patreon',    'portfolio', 'Patreon',    'https://www.patreon.com/{value}',       '/brand/patreon.svg',    '#000000', 'keep',  0.56, 570),
  -- Lavoro
  ('upwork',     'work',      'Upwork',     null,                                    '/brand/upwork.svg',     '#6fda44', 'keep',  0.64, 600),
  ('fiverr',     'work',      'Fiverr',     'https://www.fiverr.com/{value}',        '/brand/fiverr.svg',     '#1dbf73', 'keep',  0.66, 610),
  ('freelancer', 'work',      'Freelancer', 'https://www.freelancer.com/u/{value}',  '/brand/freelancer.svg', '#29b2fe', 'keep',  0.62, 620),
  ('xing',       'work',      'XING',       'https://www.xing.com/profile/{value}',  '/brand/xing.svg',       '#006567', 'keep',  0.56, 630),
  ('kununu',     'work',      'kununu',     null,                                    '/brand/kununu.svg',     '#ffc62e', 'keep',  0.60, 640),
  ('calendly',   'work',      'Calendly',   'https://calendly.com/{value}',          '/brand/calendly.svg',   '#006bff', 'keep',  0.60, 650),
  -- Eventi
  ('meetup',     'events',    'Meetup',     null,                                    '/brand/meetup.svg',     '#ed1c40', 'keep',  0.66, 700),
  -- Finanza
  ('revolut',    'payments',  'Revolut',    'https://revolut.me/{value}',            '/brand/revolut.svg',    '#191c1f', 'keep',  0.56, 750),
  ('monzo',      'payments',  'Monzo',      'https://monzo.me/{value}',              '/brand/monzo.svg',      '#14233c', 'keep',  0.60, 760),
  ('venmo',      'payments',  'Venmo',      'https://venmo.com/u/{value}',           '/brand/venmo.svg',      '#008cff', 'keep',  0.60, 770),
  ('cashapp',    'payments',  'Cash App',   'https://cash.app/${value}',             '/brand/cashapp.svg',    '#00c244', 'keep',  0.62, 780),
  -- Musica e video
  ('soundcloud', 'media',     'SoundCloud', 'https://soundcloud.com/{value}',        '/brand/soundcloud.svg', '#ff5500', 'keep',  0.70, 800),
  ('mixcloud',   'media',     'Mixcloud',   'https://www.mixcloud.com/{value}',      '/brand/mixcloud.svg',   '#5000ff', 'keep',  0.66, 810),
  ('deezer',     'media',     'Deezer',     null,                                    '/brand/deezer.svg',     '#a238ff', 'keep',  0.62, 820),
  ('tidal',      'media',     'TIDAL',      null,                                    '/brand/tidal.svg',      '#000000', 'keep',  0.58, 830),
  ('vimeo',      'media',     'Vimeo',      'https://vimeo.com/{value}',             '/brand/vimeo.svg',      '#1ab7ea', 'keep',  0.60, 840),
  -- Altro
  ('zillow',     'other',     'Zillow',     null,                                    '/brand/zillow.svg',     '#006aff', 'keep',  0.60, 900),
  ('what3words', 'maps',      'what3words', 'https://w3w.co/{value}',                '/brand/what3words.svg', '#e11f26', 'keep',  0.62, 910),
  -- Senza file ufficiale: icona generica (icon null)
  ('amazon',       'other',   'Amazon',       null, null, '#ffffff', 'glass', 0.60, 950),
  ('babbel',       'other',   'Babbel',       null, null, '#ffffff', 'glass', 0.60, 960),
  ('yandex_music', 'media',   'Yandex Music', null, null, '#ffffff', 'glass', 0.60, 970),
  ('askfm',        'social',  'Ask.fm',       null, null, '#ffffff', 'glass', 0.60, 980),
  ('trovo',        'media',   'Trovo',        null, null, '#ffffff', 'glass', 0.60, 990);
