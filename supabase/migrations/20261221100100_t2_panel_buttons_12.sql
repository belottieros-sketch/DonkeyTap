-- Fino a 12 pulsanti per scheda (prima 3): un Comune mette un pulsante Chiama
-- per ogni ufficio (Eros, 2026-12-21). Stessa regola di MAX_PANEL_BUTTONS in
-- src/lib/tiles/links.ts.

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
  if jsonb_typeof(buttons) <> 'array' or jsonb_array_length(buttons) > 12 then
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
