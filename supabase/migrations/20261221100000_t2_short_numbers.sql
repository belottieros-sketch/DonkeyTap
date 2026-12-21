-- Numeri brevi nei pulsanti Chiama (richiesta di Eros del 2026-12-21, pagina
-- di un Comune): oltre ai numeri internazionali (+39…) si accettano i numeri
-- brevi di 3–6 cifre, come 112, 118, 1522 o 116117. WhatsApp resta solo
-- internazionale (wa.me lo richiede). Stessa regola di src/lib/tiles/links.ts.

create or replace function public.is_allowed_button_href(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null and length(value) <= 2000 and (
    public.is_allowed_https_url(value)
    or value ~ '^tel:(\+[1-9][0-9]{6,14}|[1-9][0-9]{2,5})$'
    or value ~ '^mailto:[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'
    or value ~ '^/p/[a-z0-9-]{1,40}$'
  );
$$;

create or replace function public.is_valid_tile_config(tile_type text, config jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  kind text;
  val text;
  pass text;
begin
  if jsonb_typeof(config) <> 'object' then
    return false;
  end if;

  case tile_type
    when 'link' then
      val := config ->> 'url';
      return public.is_allowed_https_url(val) or coalesce(val ~ '^/p/[a-z0-9-]{1,40}$', false);

    when 'contact' then
      kind := config ->> 'kind';
      val := config ->> 'value';
      if val is null then
        return false;
      end if;
      return case kind
        when 'phone' then val ~ '^(\+[1-9][0-9]{6,14}|[1-9][0-9]{2,5})$'
        when 'whatsapp' then val ~ '^\+[1-9][0-9]{6,14}$'
        when 'email' then val ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$' and length(val) <= 254
        when 'map' then length(val) between 1 and 300
          and (config -> 'url' is null or public.is_allowed_https_url(config ->> 'url'))
        else false
      end;

    when 'panel' then
      return config ? 'body' and public.is_localized_text(config -> 'body', 5000)
        and public.is_valid_panel_buttons(config -> 'buttons');

    when 'file' then
      val := config ->> 'url';
      return val is not null
        and (public.is_allowed_https_url(val) or val ~ '^/[a-z0-9][a-z0-9/._-]*\.pdf$')
        and val !~ '\.\.';

    when 'wifi' then
      val := config ->> 'ssid';
      kind := config ->> 'security';
      pass := coalesce(config ->> 'password', '');
      return val is not null and length(val) between 1 and 32
        and val !~ '[[:cntrl:]]' and pass !~ '[[:cntrl:]]'
        and case kind
          when 'WPA' then length(pass) between 8 and 63
          when 'WEP' then length(pass) between 5 and 26
          when 'nopass' then pass = ''
          else false
        end;

    else
      -- form (Fase 2) non è ancora attivo.
      return false;
  end case;
end;
$$;
