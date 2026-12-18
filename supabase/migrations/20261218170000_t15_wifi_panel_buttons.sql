-- T1.5 (anticipo di C4/T5): icona Wi-Fi vera e pulsanti nelle schede.
-- Schema confermato da Eros il 2026-12-18.
--
-- wifi:  {"ssid": "...", "password": "...", "security": "WPA" | "WEP" | "nopass"}
--        La scheda mostra rete e password con "Copia la password". La password
--        è visibile a chi apre la schermata della casa (il PIN arriva dopo);
--        non entra mai nel file contatto.
-- panel: {"body": {...}, "buttons": [{"label": {...}, "href": "..."}]}
--        Fino a 3 pulsanti facoltativi sotto il testo (Prenota, Come arrivare…):
--        https, tel, mailto o una schermata DonkeyTap (/p/{slug}).

create or replace function public.is_allowed_button_href(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null and length(value) <= 2000 and (
    public.is_allowed_https_url(value)
    or value ~ '^tel:\+[1-9][0-9]{6,14}$'
    or value ~ '^mailto:[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'
    or value ~ '^/p/[a-z0-9-]{1,40}$'
  );
$$;

create or replace function public.is_valid_panel_buttons(buttons jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  item jsonb;
begin
  if buttons is null then
    return true;
  end if;
  if jsonb_typeof(buttons) <> 'array' or jsonb_array_length(buttons) > 3 then
    return false;
  end if;
  for item in select * from jsonb_array_elements(buttons) loop
    if jsonb_typeof(item) <> 'object'
      or not (item ? 'label') or not public.is_localized_text(item -> 'label', 30) or item -> 'label' = '{}'::jsonb
      or not public.is_allowed_button_href(item ->> 'href') then
      return false;
    end if;
  end loop;
  return true;
end;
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
      return public.is_allowed_https_url(config ->> 'url');

    when 'contact' then
      kind := config ->> 'kind';
      val := config ->> 'value';
      if val is null then
        return false;
      end if;
      return case kind
        when 'phone' then val ~ '^\+[1-9][0-9]{6,14}$'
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

update public.tile_types set active = true where key = 'wifi';
