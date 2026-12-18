-- Servizio OnlyFans (richiesta di Eros del 2026-12-18).
-- OnlyFans non pubblica un kit del marchio né regole d'uso del logo: come
-- Amazon, `icon` resta null e la schermata mostra l'icona generica nostra
-- con il nome del servizio. Il logo si aggiunge solo con file e permesso
-- ufficiali (CLAUDE.md: loghi di terzi secondo le loro linee guida).

insert into public.link_services
  (key, service_group, name, url_template, icon, background, night, scale, position)
values
  ('onlyfans', 'social', 'OnlyFans', 'https://onlyfans.com/{value}', null, '#ffffff', 'glass', 0.60, 990);
