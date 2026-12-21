-- Logo di Instagram: glifo ufficiale a gradiente (kit di Meta) al posto del
-- simbolo in un colore. Il file riempie la piastrella, che ne arrotonda gli
-- angoli; il fondo a gradiente resta sotto, uguale ai colori del logo.
update public.link_services
set icon = '/brand/instagram.webp',
    scale = 1.00
where key = 'instagram';
