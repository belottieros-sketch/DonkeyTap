-- T5 (C1, piano approvato da Eros il 2026-12-21): guida della casa pronta.
--
-- Il modello "Casa vacanza" ha già le schede Arrivo, Partenza, Regole,
-- Elettrodomestici, Emergenze e Consigli: ora hanno anche blocchi d'esempio.
-- `create_profile` crea le icone del modello che hanno una configurazione
-- completa, **nascoste**, con i testi nella sola lingua scelta: il titolare le
-- completa e le rende visibili. Le altre icone restano suggerimenti.

-- Testo per lingua → solo la lingua scelta (ricorsivo su oggetti e liste).
create or replace function public.pick_language(value jsonb, lang text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  result jsonb;
begin
  if jsonb_typeof(value) = 'array' then
    select coalesce(jsonb_agg(public.pick_language(v, lang) order by n), '[]'::jsonb) into result
    from jsonb_array_elements(value) with ordinality x (v, n);
    return result;
  end if;
  if jsonb_typeof(value) <> 'object' or value = '{}'::jsonb then
    return value;
  end if;
  if not exists (
    select 1 from jsonb_each(value) e
    where e.key not in ('es', 'en', 'it', 'de', 'ru') or jsonb_typeof(e.value) <> 'string'
  ) then
    return case
      when value ? lang then jsonb_build_object(lang, value -> lang)
      when value ? 'en' then jsonb_build_object(lang, value -> 'en')
      else value
    end;
  end if;
  select jsonb_object_agg(e.key, public.pick_language(e.value, lang)) into result from jsonb_each(value) e;
  return result;
end;
$$;

update public.templates
set definition = jsonb_set(definition, '{screens,0,tiles}', (
  select jsonb_agg(case t ->> 'icon'
  when 'key-round' then t || jsonb_build_object('config', '{"blocks": [{"type": "notice", "tone": "info", "body": {"es": "Check-in desde las 15:00. Escríbenos cuando estés de camino.", "en": "Check-in from 3 pm. Message us when you are on your way.", "it": "Check-in dalle 15:00. Scrivici quando sei in viaggio.", "de": "Check-in ab 15:00 Uhr. Schreib uns, wenn du unterwegs bist.", "ru": "Заезд с 15:00. Напишите нам, когда будете в пути."}}, {"type": "code", "title": {"es": "Códigos", "en": "Codes", "it": "Codici", "de": "Codes", "ru": "Коды"}, "items": [{"label": {"es": "Caja de llaves", "en": "Key box", "it": "Cassetta delle chiavi", "de": "Schlüsselbox", "ru": "Ящик для ключей"}, "value": "0000"}]}, {"type": "list", "title": {"es": "Cómo entrar", "en": "How to get in", "it": "Come entrare", "de": "So kommst du rein", "ru": "Как войти"}, "items": [{"es": "Abre la caja de llaves con el código", "en": "Open the key box with the code", "it": "Apri la cassetta delle chiavi con il codice", "de": "Öffne die Schlüsselbox mit dem Code", "ru": "Откройте ящик для ключей кодом"}, {"es": "La puerta está en la planta …", "en": "The door is on floor …", "it": "La porta è al piano …", "de": "Die Tür ist im … Stock", "ru": "Дверь на … этаже"}]}]}'::jsonb)
  when 'log-out' then t || jsonb_build_object('config', '{"blocks": [{"type": "notice", "tone": "info", "body": {"es": "Check-out antes de las 11:00.", "en": "Check-out by 11 am.", "it": "Check-out entro le 11:00.", "de": "Check-out bis 11:00 Uhr.", "ru": "Выезд до 11:00."}}, {"type": "list", "items": [{"es": "Deja las llaves en la caja", "en": "Leave the keys in the key box", "it": "Lascia le chiavi nella cassetta", "de": "Lass die Schlüssel in der Box", "ru": "Оставьте ключи в ящике"}, {"es": "Apaga luces y aire acondicionado", "en": "Switch off lights and air conditioning", "it": "Spegni luci e aria condizionata", "de": "Schalte Licht und Klimaanlage aus", "ru": "Выключите свет и кондиционер"}, {"es": "Tira la basura en los contenedores", "en": "Take the rubbish to the bins", "it": "Butta i rifiuti nei cassonetti", "de": "Bring den Müll zu den Tonnen", "ru": "Выбросьте мусор в контейнеры"}]}]}'::jsonb)
  when 'scroll-text' then t || jsonb_build_object('config', '{"blocks": [{"type": "list", "items": [{"es": "Prohibido fumar dentro", "en": "No smoking inside", "it": "Vietato fumare all''interno", "de": "Rauchen im Haus verboten", "ru": "Не курить в помещении"}, {"es": "Silencio de 22:00 a 8:00", "en": "Quiet hours from 10 pm to 8 am", "it": "Silenzio dalle 22:00 alle 8:00", "de": "Ruhezeit von 22 bis 8 Uhr", "ru": "Тишина с 22:00 до 8:00"}, {"es": "No se permiten fiestas", "en": "No parties", "it": "Niente feste", "de": "Keine Partys", "ru": "Вечеринки запрещены"}]}]}'::jsonb)
  when 'washing-machine' then t || jsonb_build_object('config', '{"blocks": [{"type": "text", "title": {"es": "Lavadora", "en": "Washing machine", "it": "Lavatrice", "de": "Waschmaschine", "ru": "Стиральная машина"}, "body": {"es": "Escribe aquí cómo se usa.", "en": "Write here how to use it.", "it": "Scrivi qui come si usa.", "de": "Schreib hier, wie sie funktioniert.", "ru": "Напишите здесь, как ею пользоваться."}}, {"type": "text", "title": {"es": "Aire acondicionado", "en": "Air conditioning", "it": "Aria condizionata", "de": "Klimaanlage", "ru": "Кондиционер"}, "body": {"es": "Escribe aquí cómo se usa.", "en": "Write here how to use it.", "it": "Scrivi qui come si usa.", "de": "Schreib hier, wie sie funktioniert.", "ru": "Напишите здесь, как им пользоваться."}}]}'::jsonb)
  when 'siren' then t || jsonb_build_object('config', '{"blocks": [{"type": "contacts", "items": [{"label": {"es": "Emergencias", "en": "Emergency", "it": "Emergenze", "de": "Notruf", "ru": "Экстренные службы"}, "kind": "phone", "value": "112"}]}]}'::jsonb)
  when 'compass' then t || jsonb_build_object('config', '{"blocks": [{"type": "list", "items": [{"es": "Playa más cercana: …", "en": "Nearest beach: …", "it": "Spiaggia più vicina: …", "de": "Nächster Strand: …", "ru": "Ближайший пляж: …"}, {"es": "Supermercado: …", "en": "Supermarket: …", "it": "Supermercato: …", "de": "Supermarkt: …", "ru": "Супермаркет: …"}, {"es": "Restaurante recomendado: …", "en": "Our favourite restaurant: …", "it": "Ristorante consigliato: …", "de": "Unser Lieblingsrestaurant: …", "ru": "Рекомендуем ресторан: …"}]}]}'::jsonb)
    else t end order by n)
  from jsonb_array_elements(definition #> '{screens,0,tiles}') with ordinality x (t, n)
))
where key = 'rental';

create or replace function public.create_profile(
  p_org uuid,
  p_template text,
  p_name text,
  p_slug text,
  p_language text default 'es'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  tpl public.templates;
  lang text := coalesce(p_language, 'es');
  new_id uuid;
  scr_id uuid;
  bg text;
begin
  if not public.is_org_member(p_org) then
    raise exception 'Non fai parte di questa organizzazione' using errcode = 'insufficient_privilege';
  end if;
  select * into tpl from public.templates where key = p_template and active;
  if tpl.key is null then
    raise exception 'Modello sconosciuto: %', p_template using errcode = 'check_violation';
  end if;
  if not (lang = any (public.supported_languages())) then
    lang := 'es';
  end if;

  bg := tpl.definition ->> 'background';
  if bg is not null and not exists (
    select 1 from public.backgrounds where key = bg and active and not premium
  ) then
    bg := null;
  end if;

  insert into public.profiles (
    organization_id, profile_type, template, slug, status, theme,
    default_language, languages, name
  ) values (
    p_org, tpl.profile_type, tpl.key, lower(btrim(p_slug)), 'draft', tpl.theme,
    lang, array[lang], jsonb_build_object(lang, btrim(p_name))
  )
  returning id into new_id;

  if bg is not null then
    update public.profiles set background = bg where id = new_id;
  end if;

  insert into public.screens (profile_id, name)
  values (new_id, coalesce(tpl.definition #>> '{screens,0,name}', 'Principal'))
  returning id into scr_id;

  -- Icone del modello già complete (guida della casa): nascoste, da completare.
  insert into public.tiles (screen_id, type, label, icon, config, position, visible)
  select scr_id, t ->> 'type', public.pick_language(t -> 'label', lang), t ->> 'icon',
    public.pick_language(t -> 'config', lang), (n - 1)::integer, false
  from jsonb_array_elements(coalesce(tpl.definition #> '{screens,0,tiles}', '[]'::jsonb)) with ordinality x (t, n)
  where jsonb_typeof(t -> 'config') = 'object'
    and public.is_valid_tile_config(t ->> 'type', public.pick_language(t -> 'config', lang));

  return new_id;
end;
$$;

revoke all on function public.create_profile(uuid, text, text, text, text) from public, anon;
grant execute on function public.create_profile(uuid, text, text, text, text) to authenticated;
