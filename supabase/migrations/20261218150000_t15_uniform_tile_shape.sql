-- T1.5 (decisione di Eros, 2026-12-18): nello stile Vetro le icone hanno la
-- stessa forma in tutti i profili e su tutti gli sfondi, con angoli
-- arrotondati. Il tema decide ancora il colore d'accento, non più la forma.
update public.themes set tile_shape = 'rounded' where tile_shape <> 'rounded';
