-- T5: schede a blocchi (piano approvato da Eros il 2026-12-21).
--
-- Una scheda (`panel`) può avere, al posto del testo unico `body`, una lista
-- `blocks` di blocchi: contatti, orari (anche per periodi dell'anno),
-- calendario settimanale, elenco, avviso, testo. Stesse regole di
-- src/lib/tiles/blocks.ts. I pulsanti restano come prima.

create or replace function public.is_valid_contact_value(kind text, value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null and case kind
    when 'phone' then value ~ '^(\+[1-9][0-9]{6,14}|[1-9][0-9]{2,5})$'
    when 'whatsapp' then value ~ '^\+[1-9][0-9]{6,14}$'
    when 'email' then length(value) <= 254 and value ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'
    when 'web' then public.is_allowed_https_url(value)
    else false
  end
$$;

-- Testo per lingua con almeno una lingua.
create or replace function public.is_required_text(value jsonb, max_len integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null and public.is_localized_text(value, max_len) and value <> '{}'::jsonb
$$;

-- Orari di un periodo: {"mon": [["08:30","12:30"]], ...}, al massimo 3 fasce al giorno.
create or replace function public.is_valid_block_days(days jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  d record;
  r jsonb;
begin
  if days is null or jsonb_typeof(days) <> 'object' or days = '{}'::jsonb then
    return false;
  end if;
  for d in select key, value from jsonb_each(days) loop
    if d.key not in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')
      or jsonb_typeof(d.value) <> 'array' or jsonb_array_length(d.value) > 3 then
      return false;
    end if;
    for r in select * from jsonb_array_elements(d.value) loop
      if jsonb_typeof(r) <> 'array' or jsonb_array_length(r) <> 2
        or not ((r ->> 0) ~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$')
        or not ((r ->> 1) ~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$')
        or (r ->> 0) = (r ->> 1) then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

create or replace function public.is_valid_panel_blocks(blocks jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  b jsonb;
  item jsonb;
  kind text;
begin
  if blocks is null then
    return true;
  end if;
  if jsonb_typeof(blocks) <> 'array' or jsonb_array_length(blocks) not between 1 and 20 then
    return false;
  end if;
  for b in select * from jsonb_array_elements(blocks) loop
    if jsonb_typeof(b) <> 'object' then
      return false;
    end if;
    if b ? 'title' and not public.is_localized_text(b -> 'title', 60) then
      return false;
    end if;
    kind := b ->> 'type';
    case kind
      when 'text' then
        if not public.is_required_text(b -> 'body', 2000) then return false; end if;

      when 'notice' then
        if not public.is_required_text(b -> 'body', 500) or coalesce(b ->> 'tone', '') not in ('info', 'warning') then
          return false;
        end if;

      when 'list' then
        if jsonb_typeof(b -> 'items') is distinct from 'array' or jsonb_array_length(b -> 'items') not between 1 and 30 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'items') loop
          if not public.is_required_text(item, 120) then return false; end if;
        end loop;

      when 'contacts' then
        if jsonb_typeof(b -> 'items') is distinct from 'array' or jsonb_array_length(b -> 'items') not between 1 and 20 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'items') loop
          if jsonb_typeof(item) <> 'object'
            or not public.is_required_text(item -> 'label', 60)
            or (item ? 'note' and not public.is_localized_text(item -> 'note', 80))
            or not public.is_valid_contact_value(item ->> 'kind', item ->> 'value') then
            return false;
          end if;
        end loop;

      when 'weekly' then
        if jsonb_typeof(b -> 'items') is distinct from 'array' or jsonb_array_length(b -> 'items') not between 1 and 21 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'items') loop
          if jsonb_typeof(item) <> 'object'
            or coalesce(item ->> 'day', '') not in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')
            or not public.is_required_text(item -> 'label', 80)
            or (item ? 'color' and (item ->> 'color') not in
              ('brown', 'grey', 'green', 'yellow', 'blue', 'white', 'red', 'orange', 'purple', 'black')) then
            return false;
          end if;
        end loop;

      when 'hours' then
        if jsonb_typeof(b -> 'periods') is distinct from 'array' or jsonb_array_length(b -> 'periods') not between 1 and 4 then
          return false;
        end if;
        for item in select * from jsonb_array_elements(b -> 'periods') loop
          if jsonb_typeof(item) <> 'object'
            or (item ? 'label' and not public.is_localized_text(item -> 'label', 60))
            or ((item ? 'from') <> (item ? 'to'))
            or (item ? 'from' and not ((item ->> 'from') ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
              and (item ->> 'to') ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'))
            or not public.is_valid_block_days(item -> 'days') then
            return false;
          end if;
        end loop;

      else
        return false;
    end case;
  end loop;
  return true;
end;
$$;

-- Scheda: testo unico oppure blocchi (o entrambi), più i pulsanti.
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
        when 'email' then length(val) <= 254 and val ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'
        when 'map' then length(val) between 1 and 300
          and (config -> 'url' is null or public.is_allowed_https_url(config ->> 'url'))
        else false
      end;

    when 'panel' then
      return (config ? 'body' or config ? 'blocks')
        and (not config ? 'body' or public.is_localized_text(config -> 'body', 5000))
        and (config ? 'blocks' or config -> 'body' <> '{}'::jsonb)
        and public.is_valid_panel_blocks(config -> 'blocks')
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

    when 'menu' then
      return config = '{}'::jsonb;

    else
      return false;
  end case;
end;
$$;
