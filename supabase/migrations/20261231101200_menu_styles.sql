-- Menù: stili, categorie, menù pronti e link a un menù esistente (T4, R1;
-- piano approvato da Eros il 2026-12-25, docs/PIANO-T4.md).
--   menus.style: aspetto scelto dal titolare (elegant, icons, cards, grid)
--   menu_categories: categorie delle sezioni (disegno, nomi in 5 lingue,
--     parole per riconoscerle dal nome); dati, si ampliano senza codice
--   menu_sections.category: categoria scelta; vuota = indovinata dal nome
--   menu_presets + apply_menu_preset: menù di partenza per tipo di locale,
--     senza prezzi
--   icona `menu` con config {"url": "https://…"}: apre il menù che il locale
--     ha già online (al posto di menus.external_url previsto nel piano: così
--     la schermata lo riceve con le altre icone, senza una lettura in più)

-- ---------------------------------------------------------------------------
-- Stile del menù
-- ---------------------------------------------------------------------------

alter table public.menus
  add column style text not null default 'icons' check (style in ('elegant', 'icons', 'cards', 'grid'));
grant update (style) on public.menus to authenticated;
comment on column public.menus.style is 'Aspetto del menù: elegant (classico), icons (icone per categoria), cards (schede con foto), grid (griglia di foto).';

-- ---------------------------------------------------------------------------
-- Categorie delle sezioni
-- ---------------------------------------------------------------------------

create table public.menu_categories (
  key text primary key check (key ~ '^[a-z_]{2,20}$'),
  -- Disegno nostro (src/components/phone-screen/menu-art.tsx).
  icon text not null check (icon ~ '^[a-z_]{2,20}$'),
  names jsonb not null check (public.is_localized_text(names, 60) and names <> '{}'::jsonb),
  -- Inizi di parola, in minuscolo, in tutte le lingue: «pizz» trova «Pizze» e «Pizzas».
  keywords text[] not null default '{}',
  position integer not null default 0
);

alter table public.menu_categories enable row level security;
revoke all on public.menu_categories from anon, authenticated;
grant select on public.menu_categories to anon, authenticated;
create policy "categorie del menù leggibili da tutti" on public.menu_categories for select using (true);

insert into public.menu_categories (key, icon, names, keywords, position) values
  ('pizza', 'pizza', '{"es":"Pizzas","en":"Pizzas","it":"Pizze","de":"Pizzen","ru":"Пицца"}'::jsonb, array['pizz', 'focacc', 'calzon', 'пицц']::text[], 10),
  ('pasta', 'pasta', '{"es":"Pasta y arroces","en":"Pasta and rice","it":"Primi","de":"Pasta und Reis","ru":"Паста и ризотто"}'::jsonb, array['pasta', 'primi', 'risott', 'spaghett', 'lasagn', 'arroz', 'arroces', 'paella', 'fideu', 'nudel', 'noodle', 'паст', 'ризотто', 'спагетти']::text[], 20),
  ('seafood', 'seafood', '{"es":"Marisco","en":"Seafood","it":"Frutti di mare","de":"Meeresfrüchte","ru":"Морепродукты"}'::jsonb, array['marisc', 'seafood', 'frutti di mare', 'crostac', 'meeresfr', 'морепрод', 'креветк']::text[], 30),
  ('fish', 'fish', '{"es":"Pescado","en":"Fish","it":"Pesce","de":"Fisch","ru":"Рыба"}'::jsonb, array['pesc', 'fish', 'fisch', 'рыб']::text[], 40),
  ('meat', 'meat', '{"es":"Carnes","en":"Meat","it":"Carne","de":"Fleisch","ru":"Мясо"}'::jsonb, array['carn', 'meat', 'fleisch', 'grill', 'secondi', 'bistec', 'steak', 'мяс', 'гриль', 'стейк']::text[], 50),
  ('burgers', 'burger', '{"es":"Hamburguesas","en":"Burgers","it":"Hamburger","de":"Burger","ru":"Бургеры"}'::jsonb, array['hamburg', 'burger', 'бургер']::text[], 60),
  ('sandwiches', 'sandwich', '{"es":"Bocadillos","en":"Sandwiches","it":"Panini","de":"Sandwiches","ru":"Сэндвичи"}'::jsonb, array['bocadill', 'sandwich', 'panin', 'tost', 'bagel', 'сэндвич', 'бутерброд']::text[], 70),
  ('soups', 'soup', '{"es":"Sopas","en":"Soups","it":"Zuppe","de":"Suppen","ru":"Супы"}'::jsonb, array['sopa', 'soup', 'zupp', 'supp', 'minestr', 'суп']::text[], 80),
  ('salads', 'salad', '{"es":"Ensaladas","en":"Salads","it":"Insalate","de":"Salate","ru":"Салаты"}'::jsonb, array['ensalad', 'salad', 'insalat', 'salat', 'салат']::text[], 90),
  ('tapas', 'tapas', '{"es":"Tapas","en":"Tapas","it":"Tapas","de":"Tapas","ru":"Тапас"}'::jsonb, array['tapa', 'raciones', 'pinchos', 'тапас']::text[], 100),
  ('starters', 'starter', '{"es":"Entrantes","en":"Starters","it":"Antipasti","de":"Vorspeisen","ru":"Закуски"}'::jsonb, array['entrant', 'starter', 'antipast', 'vorspeis', 'aperitiv', 'для начала', 'закуск', 'appetiz']::text[], 110),
  ('breakfast', 'breakfast', '{"es":"Desayunos","en":"Breakfast","it":"Colazione","de":"Frühstück","ru":"Завтрак"}'::jsonb, array['desayun', 'breakfast', 'brunch', 'colazion', 'frühst', 'завтрак']::text[], 120),
  ('bakery', 'bakery', '{"es":"Bollería","en":"Pastries","it":"Brioche e dolci da forno","de":"Gebäck","ru":"Выпечка"}'::jsonb, array['boller', 'pastr', 'brioch', 'cornett', 'croissant', 'gebäck', 'выпечк']::text[], 130),
  ('desserts', 'dessert', '{"es":"Postres","en":"Desserts","it":"Dolci","de":"Desserts","ru":"Десерты"}'::jsonb, array['postr', 'dessert', 'dolc', 'nachspeis', 'nachtisch', 'helad', 'gelat', 'ice cream', 'eis', 'десерт', 'морожен']::text[], 140),
  ('cakes', 'cake', '{"es":"Tartas","en":"Cakes","it":"Torte","de":"Kuchen","ru":"Торты"}'::jsonb, array['tart', 'cake', 'tort', 'kuchen', 'торт']::text[], 150),
  ('coffee', 'coffee', '{"es":"Cafés e infusiones","en":"Coffee and tea","it":"Caffetteria","de":"Kaffee und Tee","ru":"Кофе и чай"}'::jsonb, array['caf', 'coffee', 'kaffee', 'tè', 'té', 'infusi', 'tisan', 'кофе', 'чай']::text[], 160),
  ('cocktails', 'cocktail', '{"es":"Cócteles","en":"Cocktails","it":"Cocktail","de":"Cocktails","ru":"Коктейли"}'::jsonb, array['cóctel', 'coctel', 'cocktail', 'combinad', 'spritz', 'long drink', 'коктейл']::text[], 170),
  ('spirits', 'spirits', '{"es":"Licores","en":"Spirits","it":"Liquori e distillati","de":"Spirituosen","ru":"Крепкие напитки"}'::jsonb, array['licor', 'spirit', 'liquor', 'distillat', 'amari', 'ron', 'gin', 'whisk', 'spirituos', 'ликер', 'виски']::text[], 180),
  ('wine', 'wine', '{"es":"Vinos","en":"Wines","it":"Vini","de":"Weine","ru":"Вина"}'::jsonb, array['vin', 'wine', 'wein', 'cava', 'prosecco', 'champagn', 'вин', 'шампан']::text[], 190),
  ('beer', 'beer', '{"es":"Cervezas","en":"Beers","it":"Birre","de":"Biere","ru":"Пиво"}'::jsonb, array['cervez', 'beer', 'birr', 'bier', 'пив']::text[], 200),
  ('drinks', 'drink', '{"es":"Bebidas","en":"Drinks","it":"Bibite","de":"Getränke","ru":"Напитки"}'::jsonb, array['bebid', 'refresc', 'zum', 'drink', 'bibit', 'succh', 'acqua', 'agua', 'water', 'getränk', 'saft', 'напит', 'сок', 'вода']::text[], 210),
  ('vegan', 'vegan', '{"es":"Vegano y vegetariano","en":"Vegan and vegetarian","it":"Vegano e vegetariano","de":"Vegan und vegetarisch","ru":"Веганское"}'::jsonb, array['vegan', 'vegetar', 'veggie', 'веган', 'вегетар']::text[], 220),
  ('kids', 'kids', '{"es":"Menú infantil","en":"Kids","it":"Bambini","de":"Kinder","ru":"Детское меню"}'::jsonb, array['infantil', 'niños', 'kids', 'child', 'bambin', 'kinder', 'детск']::text[], 230),
  ('other', 'other', '{"es":"Otros","en":"Other","it":"Altro","de":"Sonstiges","ru":"Другое"}'::jsonb, array[]::text[], 240);

alter table public.menu_sections
  add column category text references public.menu_categories (key) on update cascade on delete set null;
grant insert (category), update (category) on public.menu_sections to authenticated;

-- Categoria indovinata dal nome della sezione, in qualsiasi lingua; la prima
-- per posizione vince. Null se nessuna parola corrisponde.
create or replace function public.guess_menu_category(p_name jsonb)
returns text
language sql
stable
set search_path = ''
as $$
  with words as (
    select ' ' || regexp_replace(lower(string_agg(v.value, ' ')), '[[:space:],.;:/&()+!?«»"''-]+', ' ', 'g') as text
    from jsonb_each_text(case when jsonb_typeof(p_name) = 'object' then p_name else '{}'::jsonb end) v
  )
  select c.key
  from public.menu_categories c, words w
  where exists (select 1 from unnest(c.keywords) k where position(' ' || k in w.text) > 0)
  order by c.position
  limit 1
$$;

grant execute on function public.guess_menu_category(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Il link a un menù esistente sta nella configurazione dell'icona
-- ---------------------------------------------------------------------------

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
      return (not config ? 'body' or public.is_localized_text(config -> 'body', 5000))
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

    when 'folder' then
      return config = '{}'::jsonb;

    -- Menù: vuoto (sezioni e piatti nelle sue tabelle) oppure il link a un
    -- menù che il locale ha già online.
    when 'menu' then
      return config = '{}'::jsonb
        or ((select count(*) from jsonb_object_keys(config)) = 1 and public.is_allowed_https_url(config ->> 'url'));

    when 'embed' then
      return (select count(*) from jsonb_object_keys(config)) = 2
        and public.is_valid_embed(config ->> 'provider', config ->> 'url');

    else
      return false;
  end case;
end;
$$;

-- ---------------------------------------------------------------------------
-- Import e menù pronti: la sezione può avere una categoria
-- ---------------------------------------------------------------------------

-- sec.category: chiave di menu_categories oppure un testo libero (la colonna
-- «Categoria» del foglio), riconosciuto come il nome della sezione.
create or replace function public.section_category(p_value text)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_value is null or btrim(p_value) = '' then null
    when exists (select 1 from public.menu_categories where key = p_value) then p_value
    else public.guess_menu_category(jsonb_build_object('x', left(p_value, 60)))
  end
$$;

grant execute on function public.section_category(text) to authenticated;

create or replace function public.replace_menu(p_tile uuid, p_menu jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  lang text;
  photos jsonb;
  sec jsonb;
  item jsonb;
  sec_id uuid;
  s_pos integer := 0;
  i_pos integer;
  total integer := 0;
begin
  if not public.can_edit_menu(p_tile) or not exists (select 1 from public.menus where tile_id = p_tile) then
    raise exception 'Menù non trovato' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_menu -> 'sections') <> 'array' then
    raise exception 'Menù non valido' using errcode = 'check_violation';
  end if;

  select p.default_language into lang from public.profiles p where p.id = public.tile_profile(p_tile);
  select coalesce(jsonb_object_agg(lower(i.name ->> lang), i.photo_path), '{}'::jsonb) into photos
  from public.menu_items i join public.menu_sections s on s.id = i.section_id
  where s.tile_id = p_tile and i.photo_path is not null and i.name ? lang;

  delete from public.menu_sections where tile_id = p_tile;

  for sec in select * from jsonb_array_elements(p_menu -> 'sections') loop
    s_pos := s_pos + 10;
    insert into public.menu_sections (tile_id, name, category, position)
    values (p_tile, sec -> 'name', public.section_category(sec ->> 'category'), s_pos) returning id into sec_id;
    i_pos := 0;
    for item in select * from jsonb_array_elements(coalesce(sec -> 'items', '[]'::jsonb)) loop
      i_pos := i_pos + 10;
      total := total + 1;
      insert into public.menu_items (section_id, name, description, price_cents, allergens, available, photo_path, position)
      values (
        sec_id,
        item -> 'name',
        coalesce(item -> 'description', '{}'::jsonb),
        (item ->> 'price_cents')::integer,
        coalesce(array(select jsonb_array_elements_text(coalesce(item -> 'allergens', '[]'::jsonb))::smallint), '{}'),
        coalesce((item ->> 'available')::boolean, true),
        photos ->> lower(item -> 'name' ->> lang),
        i_pos
      );
    end loop;
  end loop;
  -- Il trigger menus_paths aggiorna updated_at.
  update public.menus set note = note where tile_id = p_tile;
  return total;
end;
$$;

revoke all on function public.replace_menu(uuid, jsonb) from public, anon;
grant execute on function public.replace_menu(uuid, jsonb) to authenticated;

create table public.menu_presets (
  key text primary key check (key ~ '^[a-z_]{2,30}$'),
  names jsonb not null check (public.is_localized_text(names, 60) and names <> '{}'::jsonb),
  position integer not null default 0,
  -- Stesso formato di replace_menu, senza prezzi.
  content jsonb not null check (jsonb_typeof(content -> 'sections') = 'array')
);

alter table public.menu_presets enable row level security;
revoke all on public.menu_presets from anon, authenticated;
grant select on public.menu_presets to authenticated;
create policy "menù pronti leggibili dai titolari" on public.menu_presets for select to authenticated using (true);

insert into public.menu_presets (key, names, position, content) values
  ('italian', '{"es":"Restaurante italiano","en":"Italian restaurant","it":"Ristorante italiano","de":"Italienisches Restaurant","ru":"Итальянский ресторан"}'::jsonb, 10, '{"sections":[{"category":"starters","name":{"es":"Entrantes","en":"Starters","it":"Antipasti","de":"Vorspeisen","ru":"Закуски"},"items":[{"name":{"es":"Bruschetta de tomate","en":"Tomato bruschetta","it":"Bruschetta al pomodoro","de":"Bruschetta mit Tomaten","ru":"Брускетта с томатами"},"description":{"es":"Pan tostado, tomate, albahaca, aceite de oliva","en":"Toasted bread, tomato, basil, olive oil","it":"Pane tostato, pomodoro, basilico, olio d''oliva","de":"Geröstetes Brot, Tomaten, Basilikum, Olivenöl","ru":"Поджаренный хлеб, томаты, базилик, оливковое масло"},"allergens":[1]},{"name":{"es":"Burrata con tomates cherry","en":"Burrata with cherry tomatoes","it":"Burrata con pomodorini","de":"Burrata mit Kirschtomaten","ru":"Буррата с томатами черри"},"description":{"es":"Burrata cremosa, tomates cherry, albahaca","en":"Creamy burrata, cherry tomatoes, basil","it":"Burrata cremosa, pomodorini, basilico","de":"Cremige Burrata, Kirschtomaten, Basilikum","ru":"Сливочная буррата, томаты черри, базилик"},"allergens":[7]},{"name":{"es":"Tabla de embutidos y quesos","en":"Cured meats and cheese board","it":"Tagliere di salumi e formaggi","de":"Wurst- und Käseplatte","ru":"Ассорти мясных деликатесов и сыров"},"description":{},"allergens":[7]}]},{"category":"pasta","name":{"es":"Pasta","en":"Pasta","it":"Primi","de":"Pasta","ru":"Паста"},"items":[{"name":{"es":"Espaguetis a la carbonara","en":"Spaghetti carbonara","it":"Spaghetti alla carbonara","de":"Spaghetti Carbonara","ru":"Спагетти карбонара"},"description":{"es":"Huevo, guanciale, pecorino, pimienta","en":"Egg, guanciale, pecorino, pepper","it":"Uovo, guanciale, pecorino, pepe","de":"Ei, Guanciale, Pecorino, Pfeffer","ru":"Яйцо, гуанчале, пекорино, перец"},"allergens":[1,3,7]},{"name":{"es":"Lasaña boloñesa","en":"Lasagne bolognese","it":"Lasagne alla bolognese","de":"Lasagne Bolognese","ru":"Лазанья болоньезе"},"description":{"es":"Ragú de carne, bechamel, parmesano","en":"Meat ragù, béchamel, parmesan","it":"Ragù di carne, besciamella, parmigiano","de":"Fleischragout, Béchamel, Parmesan","ru":"Мясное рагу, бешамель, пармезан"},"allergens":[1,3,7,9]},{"name":{"es":"Risotto de setas","en":"Mushroom risotto","it":"Risotto ai funghi","de":"Pilzrisotto","ru":"Ризотто с грибами"},"description":{},"allergens":[7,9]}]},{"category":"meat","name":{"es":"Segundos","en":"Main courses","it":"Secondi","de":"Hauptgerichte","ru":"Вторые блюда"},"items":[{"name":{"es":"Tagliata de ternera","en":"Beef tagliata","it":"Tagliata di manzo","de":"Rinder-Tagliata","ru":"Тальята из говядины"},"description":{"es":"Con rúcula y parmesano","en":"With rocket and parmesan","it":"Con rucola e grana","de":"Mit Rucola und Parmesan","ru":"С рукколой и пармезаном"},"allergens":[7]},{"name":{"es":"Pescado del día al horno","en":"Oven-baked fish of the day","it":"Pesce del giorno al forno","de":"Fisch des Tages aus dem Ofen","ru":"Рыба дня, запечённая в печи"},"description":{},"allergens":[4]}]},{"category":"desserts","name":{"es":"Postres","en":"Desserts","it":"Dolci","de":"Desserts","ru":"Десерты"},"items":[{"name":{"es":"Tiramisú","en":"Tiramisu","it":"Tiramisù","de":"Tiramisu","ru":"Тирамису"},"description":{"es":"Casero","en":"Homemade","it":"Fatto in casa","de":"Hausgemacht","ru":"Домашний"},"allergens":[1,3,7]},{"name":{"es":"Panna cotta","en":"Panna cotta","it":"Panna cotta","de":"Panna cotta","ru":"Панна-котта"},"description":{"es":"Con frutos rojos","en":"With berries","it":"Ai frutti di bosco","de":"Mit Beeren","ru":"С ягодами"},"allergens":[7]}]}]}'::jsonb),
  ('pizzeria', '{"es":"Pizzería","en":"Pizzeria","it":"Pizzeria","de":"Pizzeria","ru":"Пиццерия"}'::jsonb, 20, '{"sections":[{"category":"starters","name":{"es":"Entrantes","en":"Starters","it":"Antipasti","de":"Vorspeisen","ru":"Закуски"},"items":[{"name":{"es":"Pan de ajo","en":"Garlic bread","it":"Pane all''aglio","de":"Knoblauchbrot","ru":"Чесночный хлеб"},"description":{},"allergens":[1,7]},{"name":{"es":"Croquetas de patata","en":"Potato croquettes","it":"Crocchè di patate","de":"Kartoffelkroketten","ru":"Картофельные крокеты"},"description":{},"allergens":[1,3,7]}]},{"category":"pizza","name":{"es":"Pizzas","en":"Pizzas","it":"Pizze","de":"Pizzen","ru":"Пицца"},"items":[{"name":{"es":"Margarita","en":"Margherita","it":"Margherita","de":"Margherita","ru":"Маргарита"},"description":{"es":"Tomate, mozzarella, albahaca","en":"Tomato, mozzarella, basil","it":"Pomodoro, mozzarella, basilico","de":"Tomaten, Mozzarella, Basilikum","ru":"Томаты, моцарелла, базилик"},"allergens":[1,7]},{"name":{"es":"Diávola","en":"Diavola","it":"Diavola","de":"Diavola","ru":"Дьявола"},"description":{"es":"Tomate, mozzarella, salami picante","en":"Tomato, mozzarella, spicy salami","it":"Pomodoro, mozzarella, salame piccante","de":"Tomaten, Mozzarella, scharfe Salami","ru":"Томаты, моцарелла, острая салями"},"allergens":[1,7]},{"name":{"es":"Cuatro quesos","en":"Four cheeses","it":"Quattro formaggi","de":"Vier Käse","ru":"Четыре сыра"},"description":{},"allergens":[1,7]},{"name":{"es":"Vegetal","en":"Vegetarian","it":"Ortolana","de":"Vegetarisch","ru":"Овощная"},"description":{"es":"Tomate, mozzarella, verduras a la plancha","en":"Tomato, mozzarella, grilled vegetables","it":"Pomodoro, mozzarella, verdure grigliate","de":"Tomaten, Mozzarella, gegrilltes Gemüse","ru":"Томаты, моцарелла, овощи гриль"},"allergens":[1,7]}]},{"category":"drinks","name":{"es":"Bebidas","en":"Drinks","it":"Bibite","de":"Getränke","ru":"Напитки"},"items":[{"name":{"es":"Agua","en":"Water","it":"Acqua","de":"Wasser","ru":"Вода"},"description":{},"allergens":[]},{"name":{"es":"Refrescos","en":"Soft drinks","it":"Bibite","de":"Erfrischungsgetränke","ru":"Безалкогольные напитки"},"description":{},"allergens":[]},{"name":{"es":"Cerveza de barril","en":"Draught beer","it":"Birra alla spina","de":"Bier vom Fass","ru":"Разливное пиво"},"description":{},"allergens":[1]}]},{"category":"desserts","name":{"es":"Postres","en":"Desserts","it":"Dolci","de":"Desserts","ru":"Десерты"},"items":[{"name":{"es":"Helado artesano","en":"Artisan ice cream","it":"Gelato artigianale","de":"Hausgemachtes Eis","ru":"Мороженое ручной работы"},"description":{},"allergens":[7]}]}]}'::jsonb),
  ('seafood_tapas', '{"es":"Pescado y tapas","en":"Fish and tapas","it":"Pesce e tapas","de":"Fisch und Tapas","ru":"Рыба и тапас"}'::jsonb, 30, '{"sections":[{"category":"tapas","name":{"es":"Tapas","en":"Tapas","it":"Tapas","de":"Tapas","ru":"Тапас"},"items":[{"name":{"es":"Papas arrugadas con mojo","en":"Wrinkled potatoes with mojo","it":"Papas arrugadas con mojo","de":"Runzelkartoffeln mit Mojo","ru":"Папас аругадас с мохо"},"description":{"es":"Salsa mojo rojo y verde","en":"Red and green mojo sauce","it":"Salsa mojo rossa e verde","de":"Rote und grüne Mojo-Sauce","ru":"Красный и зелёный соус мохо"},"allergens":[]},{"name":{"es":"Gambas al ajillo","en":"Garlic prawns","it":"Gamberi all''aglio","de":"Knoblauchgarnelen","ru":"Креветки с чесноком"},"description":{},"allergens":[2]},{"name":{"es":"Pulpo a la gallega","en":"Galician-style octopus","it":"Polpo alla galiziana","de":"Pulpo nach galicischer Art","ru":"Осьминог по-галисийски"},"description":{},"allergens":[14]},{"name":{"es":"Queso asado con mojo","en":"Grilled cheese with mojo","it":"Formaggio alla piastra con mojo","de":"Gegrillter Käse mit Mojo","ru":"Жареный сыр с мохо"},"description":{},"allergens":[7]}]},{"category":"fish","name":{"es":"Pescado","en":"Fish","it":"Pesce","de":"Fisch","ru":"Рыба"},"items":[{"name":{"es":"Pescado del día a la plancha","en":"Grilled fish of the day","it":"Pesce del giorno alla piastra","de":"Gegrillter Fisch des Tages","ru":"Рыба дня на гриле"},"description":{"es":"Con papas y ensalada","en":"With potatoes and salad","it":"Con patate e insalata","de":"Mit Kartoffeln und Salat","ru":"С картофелем и салатом"},"allergens":[4]},{"name":{"es":"Calamares a la romana","en":"Fried calamari","it":"Calamari fritti","de":"Frittierte Calamari","ru":"Кальмары в кляре"},"description":{},"allergens":[1,3,14]}]},{"category":"seafood","name":{"es":"Marisco","en":"Seafood","it":"Frutti di mare","de":"Meeresfrüchte","ru":"Морепродукты"},"items":[{"name":{"es":"Paella de marisco","en":"Seafood paella","it":"Paella di mare","de":"Meeresfrüchte-Paella","ru":"Паэлья с морепродуктами"},"description":{"es":"Mínimo 2 personas","en":"Minimum 2 people","it":"Minimo 2 persone","de":"Ab 2 Personen","ru":"Минимум на 2 персоны"},"allergens":[2,4,14]},{"name":{"es":"Lapas con mojo","en":"Limpets with mojo","it":"Patelle con mojo","de":"Napfschnecken mit Mojo","ru":"Морские блюдечки с мохо"},"description":{},"allergens":[14]}]},{"category":"desserts","name":{"es":"Postres","en":"Desserts","it":"Dolci","de":"Desserts","ru":"Десерты"},"items":[{"name":{"es":"Bienmesabe","en":"Bienmesabe","it":"Bienmesabe","de":"Bienmesabe","ru":"Бьенмесабе"},"description":{"es":"Postre canario de almendra","en":"Canarian almond dessert","it":"Dolce canario alle mandorle","de":"Kanarisches Mandeldessert","ru":"Канарский миндальный десерт"},"allergens":[3,8]},{"name":{"es":"Quesillo","en":"Quesillo","it":"Quesillo","de":"Quesillo","ru":"Кесильо"},"description":{"es":"Flan casero","en":"Homemade flan","it":"Crème caramel fatto in casa","de":"Hausgemachter Flan","ru":"Домашний флан"},"allergens":[3,7]}]}]}'::jsonb),
  ('cafe', '{"es":"Bar y cafetería","en":"Café and bar","it":"Bar e caffetteria","de":"Café und Bar","ru":"Кафе и бар"}'::jsonb, 40, '{"sections":[{"category":"breakfast","name":{"es":"Desayunos","en":"Breakfast","it":"Colazione","de":"Frühstück","ru":"Завтрак"},"items":[{"name":{"es":"Tostada con tomate","en":"Toast with tomato","it":"Pane tostato con pomodoro","de":"Toast mit Tomate","ru":"Тост с томатами"},"description":{},"allergens":[1]},{"name":{"es":"Huevos revueltos","en":"Scrambled eggs","it":"Uova strapazzate","de":"Rührei","ru":"Яичница-болтунья"},"description":{},"allergens":[3,7]},{"name":{"es":"Yogur con fruta y granola","en":"Yogurt with fruit and granola","it":"Yogurt con frutta e granola","de":"Joghurt mit Obst und Granola","ru":"Йогурт с фруктами и гранолой"},"description":{},"allergens":[1,7,8]}]},{"category":"bakery","name":{"es":"Bollería","en":"Pastries","it":"Brioche","de":"Gebäck","ru":"Выпечка"},"items":[{"name":{"es":"Cruasán","en":"Croissant","it":"Cornetto","de":"Croissant","ru":"Круассан"},"description":{},"allergens":[1,3,7]},{"name":{"es":"Bizcocho casero","en":"Homemade sponge cake","it":"Torta della casa","de":"Hausgemachter Rührkuchen","ru":"Домашний бисквит"},"description":{},"allergens":[1,3,7]}]},{"category":"coffee","name":{"es":"Cafés","en":"Coffee","it":"Caffè","de":"Kaffee","ru":"Кофе"},"items":[{"name":{"es":"Café solo","en":"Espresso","it":"Caffè espresso","de":"Espresso","ru":"Эспрессо"},"description":{},"allergens":[]},{"name":{"es":"Café con leche","en":"Latte","it":"Caffellatte","de":"Milchkaffee","ru":"Кофе с молоком"},"description":{},"allergens":[7]},{"name":{"es":"Cappuccino","en":"Cappuccino","it":"Cappuccino","de":"Cappuccino","ru":"Капучино"},"description":{},"allergens":[7]},{"name":{"es":"Té e infusiones","en":"Tea and herbal teas","it":"Tè e tisane","de":"Tee und Kräutertee","ru":"Чай и травяные чаи"},"description":{},"allergens":[]}]},{"category":"drinks","name":{"es":"Bebidas","en":"Drinks","it":"Bibite","de":"Getränke","ru":"Напитки"},"items":[{"name":{"es":"Zumo de naranja natural","en":"Fresh orange juice","it":"Spremuta d''arancia","de":"Frisch gepresster Orangensaft","ru":"Свежевыжатый апельсиновый сок"},"description":{},"allergens":[]},{"name":{"es":"Agua","en":"Water","it":"Acqua","de":"Wasser","ru":"Вода"},"description":{},"allergens":[]}]}]}'::jsonb),
  ('cocktail_bar', '{"es":"Bar de cócteles","en":"Cocktail bar","it":"Cocktail bar","de":"Cocktailbar","ru":"Коктейль-бар"}'::jsonb, 50, '{"sections":[{"category":"cocktails","name":{"es":"Cócteles","en":"Cocktails","it":"Cocktail","de":"Cocktails","ru":"Коктейли"},"items":[{"name":{"es":"Mojito","en":"Mojito","it":"Mojito","de":"Mojito","ru":"Мохито"},"description":{"es":"Ron, lima, menta, soda","en":"Rum, lime, mint, soda","it":"Rum, lime, menta, soda","de":"Rum, Limette, Minze, Soda","ru":"Ром, лайм, мята, содовая"},"allergens":[]},{"name":{"es":"Spritz","en":"Spritz","it":"Spritz","de":"Spritz","ru":"Шприц"},"description":{"es":"Aperitivo, prosecco, soda","en":"Aperitif, prosecco, soda","it":"Aperitivo, prosecco, soda","de":"Aperitif, Prosecco, Soda","ru":"Аперитив, просекко, содовая"},"allergens":[12]},{"name":{"es":"Margarita","en":"Margarita","it":"Margarita","de":"Margarita","ru":"Маргарита"},"description":{"es":"Tequila, triple seco, lima","en":"Tequila, triple sec, lime","it":"Tequila, triple sec, lime","de":"Tequila, Triple Sec, Limette","ru":"Текила, трипл-сек, лайм"},"allergens":[]},{"name":{"es":"Gin tonic","en":"Gin and tonic","it":"Gin tonic","de":"Gin Tonic","ru":"Джин-тоник"},"description":{},"allergens":[]}]},{"category":"wine","name":{"es":"Vinos y espumosos","en":"Wines and sparkling","it":"Vini e bollicine","de":"Weine und Schaumweine","ru":"Вина и игристые"},"items":[{"name":{"es":"Copa de vino blanco","en":"Glass of white wine","it":"Calice di vino bianco","de":"Glas Weißwein","ru":"Бокал белого вина"},"description":{},"allergens":[12]},{"name":{"es":"Copa de vino tinto","en":"Glass of red wine","it":"Calice di vino rosso","de":"Glas Rotwein","ru":"Бокал красного вина"},"description":{},"allergens":[12]},{"name":{"es":"Cava","en":"Cava","it":"Cava","de":"Cava","ru":"Кава"},"description":{},"allergens":[12]}]},{"category":"drinks","name":{"es":"Sin alcohol","en":"Alcohol-free","it":"Analcolici","de":"Alkoholfrei","ru":"Безалкогольные"},"items":[{"name":{"es":"Mocktail de frutas","en":"Fruit mocktail","it":"Mocktail alla frutta","de":"Frucht-Mocktail","ru":"Фруктовый моктейль"},"description":{},"allergens":[]},{"name":{"es":"Refrescos","en":"Soft drinks","it":"Bibite","de":"Erfrischungsgetränke","ru":"Безалкогольные напитки"},"description":{},"allergens":[]}]},{"category":"starters","name":{"es":"Para picar","en":"Bar snacks","it":"Stuzzichini","de":"Snacks","ru":"Закуски"},"items":[{"name":{"es":"Aceitunas","en":"Olives","it":"Olive","de":"Oliven","ru":"Оливки"},"description":{},"allergens":[]},{"name":{"es":"Nachos con guacamole","en":"Nachos with guacamole","it":"Nachos con guacamole","de":"Nachos mit Guacamole","ru":"Начос с гуакамоле"},"description":{},"allergens":[7]},{"name":{"es":"Frutos secos","en":"Mixed nuts","it":"Frutta secca","de":"Nüsse","ru":"Орехи"},"description":{},"allergens":[5,8]}]}]}'::jsonb);

-- Riempie il menù dal modello scelto: tiene solo le lingue del profilo (se
-- nessuna corrisponde, quella predefinita), sostituisce sezioni e piatti.
create or replace function public.apply_menu_preset(p_tile uuid, p_preset text)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  content jsonb;
  langs text[];
begin
  select p.content into content from public.menu_presets p where p.key = p_preset;
  if content is null then
    raise exception 'Menù pronto non trovato' using errcode = 'no_data_found';
  end if;
  select array(select distinct x from unnest(array[pr.default_language] || pr.languages) x) into langs
  from public.profiles pr where pr.id = public.tile_profile(p_tile);
  if langs is null then
    raise exception 'Menù non trovato' using errcode = 'insufficient_privilege';
  end if;
  return public.replace_menu(p_tile, jsonb_build_object('sections', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'category', s -> 'category',
      'name', public.pick_languages(s -> 'name', langs),
      'items', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'name', public.pick_languages(i -> 'name', langs),
          'description', public.pick_languages(coalesce(i -> 'description', '{}'::jsonb), langs),
          'allergens', i -> 'allergens'
        ) order by n), '[]'::jsonb)
        from jsonb_array_elements(s -> 'items') with ordinality y (i, n)
      )
    ) order by o), '[]'::jsonb)
    from jsonb_array_elements(content -> 'sections') with ordinality x (s, o)
  )));
end;
$$;

revoke all on function public.apply_menu_preset(uuid, text) from public, anon;
grant execute on function public.apply_menu_preset(uuid, text) to authenticated;

-- Solo le lingue scelte; se il testo non ne ha nessuna resta com'è.
create or replace function public.pick_languages(p_text jsonb, p_langs text[])
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when picked = '{}'::jsonb then coalesce(p_text, '{}'::jsonb) else picked end
  from (
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) as picked
    from jsonb_each(coalesce(p_text, '{}'::jsonb)) where key = any (p_langs)
  ) x
$$;

-- ---------------------------------------------------------------------------
-- Lettura per la schermata: stile e categoria di ogni sezione
-- ---------------------------------------------------------------------------

create or replace function public.menu_payload(p_tile uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'status', 'ok',
    'currency', o.currency,
    'style', m.style,
    'note', m.note,
    'pdf', m.pdf_path,
    'allergens', (select jsonb_agg(jsonb_build_object('number', a.number, 'key', a.key, 'names', a.names) order by a.number) from public.allergens a),
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'icon', coalesce(
          (select c.icon from public.menu_categories c where c.key = coalesce(s.category, public.guess_menu_category(s.name))),
          'other'),
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', i.id,
            'name', i.name,
            'description', i.description,
            'price_cents', i.price_cents,
            'allergens', to_jsonb(i.allergens),
            'available', i.available,
            'photo', i.photo_path
          ) order by i.position, i.created_at)
          from public.menu_items i where i.section_id = s.id
        ), '[]'::jsonb)
      ) order by s.position, s.created_at)
      from public.menu_sections s where s.tile_id = m.tile_id
    ), '[]'::jsonb)
  )
  from public.menus m
  join public.tiles t on t.id = m.tile_id
  join public.screens sc on sc.id = t.screen_id
  join public.profiles p on p.id = sc.profile_id
  join public.organizations o on o.id = p.organization_id
  where m.tile_id = p_tile
$$;

revoke all on function public.menu_payload(uuid) from public, anon, authenticated;
