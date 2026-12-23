-- Registrazione libera (docs/PIANO-REGISTRAZIONE.md): la pagina /cookie cita
-- il cookie tecnico dt_signup e Cloudflare Turnstile. Testo SEGNAPOSTO, come
-- la versione 1: lo scriverà un professionista prima del lancio.

insert into public.legal_documents (key, version, title, body)
select 'cookie_policy', 2, d.title,
  jsonb_build_object(
    'es', (d.body ->> 'es') || E'\n\nRegistro sin invitación: dt_signup guarda durante 30 minutos el nombre y la dirección de la página elegidos. Para comprobar que quien se registra no es un robot usamos Cloudflare Turnstile, solo en esa página; no usa cookies de perfilado.',
    'en', (d.body ->> 'en') || E'\n\nSign-up without an invitation: dt_signup keeps the chosen page name and address for 30 minutes. To check that whoever signs up is not a robot we use Cloudflare Turnstile, only on that page; it uses no profiling cookies.',
    'it', (d.body ->> 'it') || E'\n\nRegistrazione senza invito: dt_signup conserva per 30 minuti il nome e l''indirizzo della pagina scelti. Per controllare che chi si registra non sia un robot usiamo Cloudflare Turnstile, solo in quella pagina; non usa cookie di profilazione.',
    'de', (d.body ->> 'de') || E'\n\nRegistrierung ohne Einladung: dt_signup speichert 30 Minuten lang den gewählten Namen und die Adresse der Seite. Um zu prüfen, dass kein Roboter sich registriert, verwenden wir Cloudflare Turnstile, nur auf dieser Seite; es setzt keine Profiling-Cookies.',
    'ru', (d.body ->> 'ru') || E'\n\nРегистрация без приглашения: dt_signup хранит 30 минут выбранное название и адрес страницы. Чтобы убедиться, что регистрируется не робот, мы используем Cloudflare Turnstile только на этой странице; профилирующие cookies он не использует.'
  )
from public.legal_documents d
where d.key = 'cookie_policy' and d.version = 1
on conflict (key, version) do nothing;
