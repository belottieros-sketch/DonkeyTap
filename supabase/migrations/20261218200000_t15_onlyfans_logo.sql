-- Logo ufficiale di OnlyFans (file fornito da Eros il 2026-12-18,
-- assets/brand-originals/FONTI.md): il cerchio azzurro su un fondo dello
-- stesso colore, come l'icona dell'app.

update public.link_services
set icon = '/brand/onlyfans.png', background = '#00aeef', night = 'keep', scale = 0.92
where key = 'onlyfans';
