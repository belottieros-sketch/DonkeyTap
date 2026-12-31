-- Agenti territoriali e provvigioni (docs/PIANO-TERRITORI.md, decisioni di Eros
-- del 2026-12-31): zone a tre livelli (paese, regione, provincia), un agente per
-- zona con la sua percentuale, provincia di ogni pagina, provvigioni calcolate
-- dal database quando una fattura è segnata pagata (referral + quote di zona).
-- Dove una zona non ha agente la quota resta all'azienda: nessuna riga.

-- Zone --------------------------------------------------------------------
create table public.territories (
  id uuid primary key default gen_random_uuid(),
  country text not null check (country ~ '^[A-Z]{2}$'),
  code text not null unique check (code ~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$'),
  level text not null check (level in ('country', 'region', 'province')),
  parent_id uuid references public.territories (id) on delete restrict,
  -- Nome ufficiale nella lingua del posto; names: traduzioni facoltative.
  name text not null check (char_length(name) between 1 and 80),
  names jsonb not null default '{}'::jsonb check (jsonb_typeof(names) = 'object'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((level = 'country') = (parent_id is null))
);
create index territories_parent_idx on public.territories (parent_id);

-- Il genitore è del livello sopra e dello stesso paese.
create or replace function public.check_territory()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  p public.territories;
begin
  if new.parent_id is not null then
    select * into p from public.territories where id = new.parent_id;
    if p.country <> new.country
      or (new.level = 'region' and p.level <> 'country')
      or (new.level = 'province' and p.level <> 'region') then
      raise exception 'zona: genitore non valido' using errcode = 'DT020';
    end if;
  end if;
  return new;
end;
$$;
create trigger territories_check before insert or update on public.territories
  for each row execute function public.check_territory();

-- Spagna (comunità e province), Italia (regioni e province), Svizzera (cantoni).
-- Sono dati: si correggono e si aggiungono dall'admin.
create temporary table territory_seed (country text, code text, level text, parent_code text, name text, names text) on commit drop;
insert into territory_seed values
  ('ES', 'ES', 'country', null, 'España', '{"es":"España","en":"Spain","it":"Spagna","de":"Spanien","ru":"Испания"}'),
  ('IT', 'IT', 'country', null, 'Italia', '{"es":"Italia","en":"Italy","it":"Italia","de":"Italien","ru":"Италия"}'),
  ('CH', 'CH', 'country', null, 'Schweiz / Suisse / Svizzera', '{"es":"Suiza","en":"Switzerland","it":"Svizzera","de":"Schweiz","ru":"Швейцария"}'),
  ('ES', 'ES-AN', 'region', 'ES', 'Andalucía', '{}'),
  ('ES', 'ES-AL', 'province', 'ES-AN', 'Almería', '{}'),
  ('ES', 'ES-CA', 'province', 'ES-AN', 'Cádiz', '{}'),
  ('ES', 'ES-CO', 'province', 'ES-AN', 'Córdoba', '{}'),
  ('ES', 'ES-GR', 'province', 'ES-AN', 'Granada', '{}'),
  ('ES', 'ES-H', 'province', 'ES-AN', 'Huelva', '{}'),
  ('ES', 'ES-J', 'province', 'ES-AN', 'Jaén', '{}'),
  ('ES', 'ES-MA', 'province', 'ES-AN', 'Málaga', '{}'),
  ('ES', 'ES-SE', 'province', 'ES-AN', 'Sevilla', '{}'),
  ('ES', 'ES-AR', 'region', 'ES', 'Aragón', '{}'),
  ('ES', 'ES-HU', 'province', 'ES-AR', 'Huesca', '{}'),
  ('ES', 'ES-TE', 'province', 'ES-AR', 'Teruel', '{}'),
  ('ES', 'ES-Z', 'province', 'ES-AR', 'Zaragoza', '{}'),
  ('ES', 'ES-AS', 'region', 'ES', 'Asturias', '{}'),
  ('ES', 'ES-O', 'province', 'ES-AS', 'Asturias', '{}'),
  ('ES', 'ES-CN', 'region', 'ES', 'Canarias', '{"es":"Canarias","en":"Canary Islands","it":"Canarie","de":"Kanarische Inseln","ru":"Канарские острова"}'),
  ('ES', 'ES-GC', 'province', 'ES-CN', 'Las Palmas', '{}'),
  ('ES', 'ES-TF', 'province', 'ES-CN', 'Santa Cruz de Tenerife', '{}'),
  ('ES', 'ES-CB', 'region', 'ES', 'Cantabria', '{}'),
  ('ES', 'ES-S', 'province', 'ES-CB', 'Cantabria', '{}'),
  ('ES', 'ES-CL', 'region', 'ES', 'Castilla y León', '{}'),
  ('ES', 'ES-AV', 'province', 'ES-CL', 'Ávila', '{}'),
  ('ES', 'ES-BU', 'province', 'ES-CL', 'Burgos', '{}'),
  ('ES', 'ES-LE', 'province', 'ES-CL', 'León', '{}'),
  ('ES', 'ES-P', 'province', 'ES-CL', 'Palencia', '{}'),
  ('ES', 'ES-SA', 'province', 'ES-CL', 'Salamanca', '{}'),
  ('ES', 'ES-SG', 'province', 'ES-CL', 'Segovia', '{}'),
  ('ES', 'ES-SO', 'province', 'ES-CL', 'Soria', '{}'),
  ('ES', 'ES-VA', 'province', 'ES-CL', 'Valladolid', '{}'),
  ('ES', 'ES-ZA', 'province', 'ES-CL', 'Zamora', '{}'),
  ('ES', 'ES-CM', 'region', 'ES', 'Castilla-La Mancha', '{}'),
  ('ES', 'ES-AB', 'province', 'ES-CM', 'Albacete', '{}'),
  ('ES', 'ES-CR', 'province', 'ES-CM', 'Ciudad Real', '{}'),
  ('ES', 'ES-CU', 'province', 'ES-CM', 'Cuenca', '{}'),
  ('ES', 'ES-GU', 'province', 'ES-CM', 'Guadalajara', '{}'),
  ('ES', 'ES-TO', 'province', 'ES-CM', 'Toledo', '{}'),
  ('ES', 'ES-CT', 'region', 'ES', 'Cataluña', '{}'),
  ('ES', 'ES-B', 'province', 'ES-CT', 'Barcelona', '{}'),
  ('ES', 'ES-GI', 'province', 'ES-CT', 'Girona', '{}'),
  ('ES', 'ES-L', 'province', 'ES-CT', 'Lleida', '{}'),
  ('ES', 'ES-T', 'province', 'ES-CT', 'Tarragona', '{}'),
  ('ES', 'ES-EX', 'region', 'ES', 'Extremadura', '{}'),
  ('ES', 'ES-BA', 'province', 'ES-EX', 'Badajoz', '{}'),
  ('ES', 'ES-CC', 'province', 'ES-EX', 'Cáceres', '{}'),
  ('ES', 'ES-GA', 'region', 'ES', 'Galicia', '{}'),
  ('ES', 'ES-C', 'province', 'ES-GA', 'A Coruña', '{}'),
  ('ES', 'ES-LU', 'province', 'ES-GA', 'Lugo', '{}'),
  ('ES', 'ES-OR', 'province', 'ES-GA', 'Ourense', '{}'),
  ('ES', 'ES-PO', 'province', 'ES-GA', 'Pontevedra', '{}'),
  ('ES', 'ES-IB', 'region', 'ES', 'Illes Balears', '{}'),
  ('ES', 'ES-PM', 'province', 'ES-IB', 'Illes Balears', '{}'),
  ('ES', 'ES-RI', 'region', 'ES', 'La Rioja', '{}'),
  ('ES', 'ES-LO', 'province', 'ES-RI', 'La Rioja', '{}'),
  ('ES', 'ES-MD', 'region', 'ES', 'Comunidad de Madrid', '{}'),
  ('ES', 'ES-M', 'province', 'ES-MD', 'Madrid', '{}'),
  ('ES', 'ES-MC', 'region', 'ES', 'Región de Murcia', '{}'),
  ('ES', 'ES-MU', 'province', 'ES-MC', 'Murcia', '{}'),
  ('ES', 'ES-NC', 'region', 'ES', 'Navarra', '{}'),
  ('ES', 'ES-NA', 'province', 'ES-NC', 'Navarra', '{}'),
  ('ES', 'ES-PV', 'region', 'ES', 'País Vasco', '{}'),
  ('ES', 'ES-VI', 'province', 'ES-PV', 'Álava', '{}'),
  ('ES', 'ES-SS', 'province', 'ES-PV', 'Gipuzkoa', '{}'),
  ('ES', 'ES-BI', 'province', 'ES-PV', 'Bizkaia', '{}'),
  ('ES', 'ES-VC', 'region', 'ES', 'Comunitat Valenciana', '{}'),
  ('ES', 'ES-A', 'province', 'ES-VC', 'Alicante', '{}'),
  ('ES', 'ES-CS', 'province', 'ES-VC', 'Castellón', '{}'),
  ('ES', 'ES-V', 'province', 'ES-VC', 'Valencia', '{}'),
  ('ES', 'ES-CE', 'region', 'ES', 'Ceuta', '{}'),
  ('ES', 'ES-ML', 'region', 'ES', 'Melilla', '{}'),
  ('IT', 'IT-65', 'region', 'IT', 'Abruzzo', '{}'),
  ('IT', 'IT-AQ', 'province', 'IT-65', 'L''Aquila', '{}'),
  ('IT', 'IT-CH', 'province', 'IT-65', 'Chieti', '{}'),
  ('IT', 'IT-PE', 'province', 'IT-65', 'Pescara', '{}'),
  ('IT', 'IT-TE', 'province', 'IT-65', 'Teramo', '{}'),
  ('IT', 'IT-77', 'region', 'IT', 'Basilicata', '{}'),
  ('IT', 'IT-MT', 'province', 'IT-77', 'Matera', '{}'),
  ('IT', 'IT-PZ', 'province', 'IT-77', 'Potenza', '{}'),
  ('IT', 'IT-78', 'region', 'IT', 'Calabria', '{}'),
  ('IT', 'IT-CZ', 'province', 'IT-78', 'Catanzaro', '{}'),
  ('IT', 'IT-CS', 'province', 'IT-78', 'Cosenza', '{}'),
  ('IT', 'IT-KR', 'province', 'IT-78', 'Crotone', '{}'),
  ('IT', 'IT-RC', 'province', 'IT-78', 'Reggio Calabria', '{}'),
  ('IT', 'IT-VV', 'province', 'IT-78', 'Vibo Valentia', '{}'),
  ('IT', 'IT-72', 'region', 'IT', 'Campania', '{}'),
  ('IT', 'IT-AV', 'province', 'IT-72', 'Avellino', '{}'),
  ('IT', 'IT-BN', 'province', 'IT-72', 'Benevento', '{}'),
  ('IT', 'IT-CE', 'province', 'IT-72', 'Caserta', '{}'),
  ('IT', 'IT-NA', 'province', 'IT-72', 'Napoli', '{}'),
  ('IT', 'IT-SA', 'province', 'IT-72', 'Salerno', '{}'),
  ('IT', 'IT-45', 'region', 'IT', 'Emilia-Romagna', '{}'),
  ('IT', 'IT-BO', 'province', 'IT-45', 'Bologna', '{}'),
  ('IT', 'IT-FE', 'province', 'IT-45', 'Ferrara', '{}'),
  ('IT', 'IT-FC', 'province', 'IT-45', 'Forlì-Cesena', '{}'),
  ('IT', 'IT-MO', 'province', 'IT-45', 'Modena', '{}'),
  ('IT', 'IT-PR', 'province', 'IT-45', 'Parma', '{}'),
  ('IT', 'IT-PC', 'province', 'IT-45', 'Piacenza', '{}'),
  ('IT', 'IT-RA', 'province', 'IT-45', 'Ravenna', '{}'),
  ('IT', 'IT-RE', 'province', 'IT-45', 'Reggio Emilia', '{}'),
  ('IT', 'IT-RN', 'province', 'IT-45', 'Rimini', '{}'),
  ('IT', 'IT-36', 'region', 'IT', 'Friuli-Venezia Giulia', '{}'),
  ('IT', 'IT-GO', 'province', 'IT-36', 'Gorizia', '{}'),
  ('IT', 'IT-PN', 'province', 'IT-36', 'Pordenone', '{}'),
  ('IT', 'IT-TS', 'province', 'IT-36', 'Trieste', '{}'),
  ('IT', 'IT-UD', 'province', 'IT-36', 'Udine', '{}'),
  ('IT', 'IT-62', 'region', 'IT', 'Lazio', '{}'),
  ('IT', 'IT-FR', 'province', 'IT-62', 'Frosinone', '{}'),
  ('IT', 'IT-LT', 'province', 'IT-62', 'Latina', '{}'),
  ('IT', 'IT-RI', 'province', 'IT-62', 'Rieti', '{}'),
  ('IT', 'IT-RM', 'province', 'IT-62', 'Roma', '{}'),
  ('IT', 'IT-VT', 'province', 'IT-62', 'Viterbo', '{}'),
  ('IT', 'IT-42', 'region', 'IT', 'Liguria', '{}'),
  ('IT', 'IT-GE', 'province', 'IT-42', 'Genova', '{}'),
  ('IT', 'IT-IM', 'province', 'IT-42', 'Imperia', '{}'),
  ('IT', 'IT-SP', 'province', 'IT-42', 'La Spezia', '{}'),
  ('IT', 'IT-SV', 'province', 'IT-42', 'Savona', '{}'),
  ('IT', 'IT-25', 'region', 'IT', 'Lombardia', '{}'),
  ('IT', 'IT-BG', 'province', 'IT-25', 'Bergamo', '{}'),
  ('IT', 'IT-BS', 'province', 'IT-25', 'Brescia', '{}'),
  ('IT', 'IT-CO', 'province', 'IT-25', 'Como', '{}'),
  ('IT', 'IT-CR', 'province', 'IT-25', 'Cremona', '{}'),
  ('IT', 'IT-LC', 'province', 'IT-25', 'Lecco', '{}'),
  ('IT', 'IT-LO', 'province', 'IT-25', 'Lodi', '{}'),
  ('IT', 'IT-MN', 'province', 'IT-25', 'Mantova', '{}'),
  ('IT', 'IT-MI', 'province', 'IT-25', 'Milano', '{}'),
  ('IT', 'IT-MB', 'province', 'IT-25', 'Monza e Brianza', '{}'),
  ('IT', 'IT-PV', 'province', 'IT-25', 'Pavia', '{}'),
  ('IT', 'IT-SO', 'province', 'IT-25', 'Sondrio', '{}'),
  ('IT', 'IT-VA', 'province', 'IT-25', 'Varese', '{}'),
  ('IT', 'IT-57', 'region', 'IT', 'Marche', '{}'),
  ('IT', 'IT-AN', 'province', 'IT-57', 'Ancona', '{}'),
  ('IT', 'IT-AP', 'province', 'IT-57', 'Ascoli Piceno', '{}'),
  ('IT', 'IT-FM', 'province', 'IT-57', 'Fermo', '{}'),
  ('IT', 'IT-MC', 'province', 'IT-57', 'Macerata', '{}'),
  ('IT', 'IT-PU', 'province', 'IT-57', 'Pesaro e Urbino', '{}'),
  ('IT', 'IT-67', 'region', 'IT', 'Molise', '{}'),
  ('IT', 'IT-CB', 'province', 'IT-67', 'Campobasso', '{}'),
  ('IT', 'IT-IS', 'province', 'IT-67', 'Isernia', '{}'),
  ('IT', 'IT-21', 'region', 'IT', 'Piemonte', '{}'),
  ('IT', 'IT-AL', 'province', 'IT-21', 'Alessandria', '{}'),
  ('IT', 'IT-AT', 'province', 'IT-21', 'Asti', '{}'),
  ('IT', 'IT-BI', 'province', 'IT-21', 'Biella', '{}'),
  ('IT', 'IT-CN', 'province', 'IT-21', 'Cuneo', '{}'),
  ('IT', 'IT-NO', 'province', 'IT-21', 'Novara', '{}'),
  ('IT', 'IT-TO', 'province', 'IT-21', 'Torino', '{}'),
  ('IT', 'IT-VB', 'province', 'IT-21', 'Verbano-Cusio-Ossola', '{}'),
  ('IT', 'IT-VC', 'province', 'IT-21', 'Vercelli', '{}'),
  ('IT', 'IT-75', 'region', 'IT', 'Puglia', '{}'),
  ('IT', 'IT-BA', 'province', 'IT-75', 'Bari', '{}'),
  ('IT', 'IT-BT', 'province', 'IT-75', 'Barletta-Andria-Trani', '{}'),
  ('IT', 'IT-BR', 'province', 'IT-75', 'Brindisi', '{}'),
  ('IT', 'IT-FG', 'province', 'IT-75', 'Foggia', '{}'),
  ('IT', 'IT-LE', 'province', 'IT-75', 'Lecce', '{}'),
  ('IT', 'IT-TA', 'province', 'IT-75', 'Taranto', '{}'),
  ('IT', 'IT-88', 'region', 'IT', 'Sardegna', '{}'),
  ('IT', 'IT-CA', 'province', 'IT-88', 'Cagliari', '{}'),
  ('IT', 'IT-NU', 'province', 'IT-88', 'Nuoro', '{}'),
  ('IT', 'IT-OR', 'province', 'IT-88', 'Oristano', '{}'),
  ('IT', 'IT-SS', 'province', 'IT-88', 'Sassari', '{}'),
  ('IT', 'IT-SU', 'province', 'IT-88', 'Sud Sardegna', '{}'),
  ('IT', 'IT-82', 'region', 'IT', 'Sicilia', '{}'),
  ('IT', 'IT-AG', 'province', 'IT-82', 'Agrigento', '{}'),
  ('IT', 'IT-CL', 'province', 'IT-82', 'Caltanissetta', '{}'),
  ('IT', 'IT-CT', 'province', 'IT-82', 'Catania', '{}'),
  ('IT', 'IT-EN', 'province', 'IT-82', 'Enna', '{}'),
  ('IT', 'IT-ME', 'province', 'IT-82', 'Messina', '{}'),
  ('IT', 'IT-PA', 'province', 'IT-82', 'Palermo', '{}'),
  ('IT', 'IT-RG', 'province', 'IT-82', 'Ragusa', '{}'),
  ('IT', 'IT-SR', 'province', 'IT-82', 'Siracusa', '{}'),
  ('IT', 'IT-TP', 'province', 'IT-82', 'Trapani', '{}'),
  ('IT', 'IT-52', 'region', 'IT', 'Toscana', '{}'),
  ('IT', 'IT-AR', 'province', 'IT-52', 'Arezzo', '{}'),
  ('IT', 'IT-FI', 'province', 'IT-52', 'Firenze', '{}'),
  ('IT', 'IT-GR', 'province', 'IT-52', 'Grosseto', '{}'),
  ('IT', 'IT-LI', 'province', 'IT-52', 'Livorno', '{}'),
  ('IT', 'IT-LU', 'province', 'IT-52', 'Lucca', '{}'),
  ('IT', 'IT-MS', 'province', 'IT-52', 'Massa-Carrara', '{}'),
  ('IT', 'IT-PI', 'province', 'IT-52', 'Pisa', '{}'),
  ('IT', 'IT-PT', 'province', 'IT-52', 'Pistoia', '{}'),
  ('IT', 'IT-PO', 'province', 'IT-52', 'Prato', '{}'),
  ('IT', 'IT-SI', 'province', 'IT-52', 'Siena', '{}'),
  ('IT', 'IT-32', 'region', 'IT', 'Trentino-Alto Adige', '{}'),
  ('IT', 'IT-BZ', 'province', 'IT-32', 'Bolzano', '{}'),
  ('IT', 'IT-TN', 'province', 'IT-32', 'Trento', '{}'),
  ('IT', 'IT-55', 'region', 'IT', 'Umbria', '{}'),
  ('IT', 'IT-PG', 'province', 'IT-55', 'Perugia', '{}'),
  ('IT', 'IT-TR', 'province', 'IT-55', 'Terni', '{}'),
  ('IT', 'IT-23', 'region', 'IT', 'Valle d''Aosta', '{}'),
  ('IT', 'IT-AO', 'province', 'IT-23', 'Aosta', '{}'),
  ('IT', 'IT-34', 'region', 'IT', 'Veneto', '{}'),
  ('IT', 'IT-BL', 'province', 'IT-34', 'Belluno', '{}'),
  ('IT', 'IT-PD', 'province', 'IT-34', 'Padova', '{}'),
  ('IT', 'IT-RO', 'province', 'IT-34', 'Rovigo', '{}'),
  ('IT', 'IT-TV', 'province', 'IT-34', 'Treviso', '{}'),
  ('IT', 'IT-VE', 'province', 'IT-34', 'Venezia', '{}'),
  ('IT', 'IT-VR', 'province', 'IT-34', 'Verona', '{}'),
  ('IT', 'IT-VI', 'province', 'IT-34', 'Vicenza', '{}'),
  ('CH', 'CH-AG', 'region', 'CH', 'Aargau', '{}'),
  ('CH', 'CH-AI', 'region', 'CH', 'Appenzell Innerrhoden', '{}'),
  ('CH', 'CH-AR', 'region', 'CH', 'Appenzell Ausserrhoden', '{}'),
  ('CH', 'CH-BE', 'region', 'CH', 'Bern', '{}'),
  ('CH', 'CH-BL', 'region', 'CH', 'Basel-Landschaft', '{}'),
  ('CH', 'CH-BS', 'region', 'CH', 'Basel-Stadt', '{}'),
  ('CH', 'CH-FR', 'region', 'CH', 'Fribourg', '{}'),
  ('CH', 'CH-GE', 'region', 'CH', 'Genève', '{}'),
  ('CH', 'CH-GL', 'region', 'CH', 'Glarus', '{}'),
  ('CH', 'CH-GR', 'region', 'CH', 'Graubünden', '{}'),
  ('CH', 'CH-JU', 'region', 'CH', 'Jura', '{}'),
  ('CH', 'CH-LU', 'region', 'CH', 'Luzern', '{}'),
  ('CH', 'CH-NE', 'region', 'CH', 'Neuchâtel', '{}'),
  ('CH', 'CH-NW', 'region', 'CH', 'Nidwalden', '{}'),
  ('CH', 'CH-OW', 'region', 'CH', 'Obwalden', '{}'),
  ('CH', 'CH-SG', 'region', 'CH', 'St. Gallen', '{}'),
  ('CH', 'CH-SH', 'region', 'CH', 'Schaffhausen', '{}'),
  ('CH', 'CH-SO', 'region', 'CH', 'Solothurn', '{}'),
  ('CH', 'CH-SZ', 'region', 'CH', 'Schwyz', '{}'),
  ('CH', 'CH-TG', 'region', 'CH', 'Thurgau', '{}'),
  ('CH', 'CH-TI', 'region', 'CH', 'Ticino', '{}'),
  ('CH', 'CH-UR', 'region', 'CH', 'Uri', '{}'),
  ('CH', 'CH-VD', 'region', 'CH', 'Vaud', '{}'),
  ('CH', 'CH-VS', 'region', 'CH', 'Valais', '{}'),
  ('CH', 'CH-ZG', 'region', 'CH', 'Zug', '{}'),
  ('CH', 'CH-ZH', 'region', 'CH', 'Zürich', '{}');
insert into public.territories (country, code, level, name, names)
  select country, code, level, name, names::jsonb from territory_seed where level = 'country';
insert into public.territories (country, code, level, parent_id, name, names)
  select s.country, s.code, s.level, p.id, s.name, s.names::jsonb
  from territory_seed s join public.territories p on p.code = s.parent_code where s.level = 'region';
insert into public.territories (country, code, level, parent_id, name, names)
  select s.country, s.code, s.level, p.id, s.name, s.names::jsonb
  from territory_seed s join public.territories p on p.code = s.parent_code where s.level = 'province';

alter table public.territories enable row level security;
revoke all on public.territories from public, anon, authenticated;
grant select, insert, update on public.territories to authenticated;
create policy "territories: tutti leggono" on public.territories for select to authenticated using (true);
create policy "territories: admin scrive" on public.territories for insert to authenticated
  with check (public.is_platform_admin());
create policy "territories: admin modifica" on public.territories for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

-- Zona e antenati (sé stessa, regione, paese).
create or replace function public.territory_path(p_id uuid)
returns table (id uuid, depth integer)
language sql
stable
set search_path = ''
as $$
  with recursive up as (
    select t.id, t.parent_id, 0 as depth from public.territories t where t.id = p_id
    union all
    select t.id, t.parent_id, up.depth + 1 from public.territories t join up on t.id = up.parent_id
  )
  select up.id, up.depth from up;
$$;

-- Zona e discendenti.
create or replace function public.territory_subtree(p_id uuid)
returns table (id uuid)
language sql
stable
set search_path = ''
as $$
  with recursive down as (
    select t.id from public.territories t where t.id = p_id
    union all
    select t.id from public.territories t join down on t.parent_id = down.id
  )
  select down.id from down;
$$;

-- Provincia della pagina -------------------------------------------------
alter table public.profiles add column territory_id uuid references public.territories (id) on delete set null;
create index profiles_territory_idx on public.profiles (territory_id) where territory_id is not null;
grant insert (territory_id), update (territory_id) on public.profiles to authenticated;

-- Una pagina sta in una provincia (o in una regione senza province), mai in un paese intero.
create or replace function public.check_profile_territory()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.territory_id is not null and exists (
    select 1 from public.territories where id = new.territory_id and level = 'country'
  ) then
    raise exception 'zona: scegli una provincia o una regione' using errcode = 'DT021';
  end if;
  return new;
end;
$$;
create trigger profiles_check_territory before insert or update of territory_id on public.profiles
  for each row execute function public.check_profile_territory();

-- Agenti delle zone ------------------------------------------------------
create table public.territory_agents (
  id uuid primary key default gen_random_uuid(),
  territory_id uuid not null references public.territories (id) on delete restrict,
  partner_id uuid not null references public.partners (id) on delete cascade,
  percent numeric(5, 2) not null check (percent > 0 and percent <= 50),
  starts_on date not null default current_date,
  ends_on date check (ends_on is null or ends_on >= starts_on),
  created_at timestamptz not null default now()
);
create index territory_agents_territory_idx on public.territory_agents (territory_id, starts_on desc);
create index territory_agents_partner_idx on public.territory_agents (partner_id);

-- Un solo agente per zona nello stesso periodo (decisione 7).
create or replace function public.check_territory_agent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('territory_agent:' || new.territory_id::text));
  if exists (
    select 1 from public.territory_agents a
    where a.territory_id = new.territory_id and a.id <> new.id
      and daterange(a.starts_on, a.ends_on, '[]') && daterange(new.starts_on, new.ends_on, '[]')
  ) then
    raise exception 'zona: c''è già un agente in questo periodo' using errcode = 'DT022';
  end if;
  return new;
end;
$$;
create trigger territory_agents_check before insert or update on public.territory_agents
  for each row execute function public.check_territory_agent();

alter table public.territory_agents enable row level security;
revoke all on public.territory_agents from public, anon, authenticated;
grant select on public.territory_agents to authenticated;
create policy "territory_agents: proprio o admin" on public.territory_agents for select to authenticated
  using (public.is_platform_admin()
         or partner_id in (select p.id from public.partners p where p.user_id = (select auth.uid())));

-- Provvigioni ------------------------------------------------------------
create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete restrict,
  organization_id uuid references public.organizations (id) on delete set null,
  partner_id uuid references public.partners (id) on delete set null,
  role text not null check (role in ('referral', 'territory')),
  territory_id uuid references public.territories (id) on delete set null,
  percent numeric(5, 2) not null,
  share numeric(9, 6) not null default 1 check (share > 0 and share <= 1),
  base_cents bigint not null,
  amount_cents bigint not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'due' check (status in ('due', 'paid', 'void')),
  paid_on date,
  -- Riga negativa che compensa una provvigione già pagata (fattura annullata).
  reverses uuid references public.commissions (id) on delete restrict,
  created_at timestamptz not null default now(),
  check ((status = 'paid') = (paid_on is not null))
);
create index commissions_partner_idx on public.commissions (partner_id, status, created_at desc);
create index commissions_invoice_idx on public.commissions (invoice_id);

alter table public.commissions enable row level security;
revoke all on public.commissions from public, anon, authenticated;
grant select on public.commissions to authenticated;
create policy "commissions: proprie o admin" on public.commissions for select to authenticated
  using (public.is_platform_admin()
         or partner_id in (select p.id from public.partners p where p.user_id = (select auth.uid())));

-- Calcolo alla fattura pagata.
create or replace function public.compute_commissions(p_invoice uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invoices;
  total integer;
begin
  select * into inv from public.invoices where id = p_invoice;
  if inv.id is null or inv.kind <> 'invoice' or inv.organization_id is null or inv.subtotal_cents <= 0 then
    return;
  end if;

  -- Chi ha portato il cliente (un solo livello), con le regole del suo tipo.
  insert into public.commissions (invoice_id, organization_id, partner_id, role, percent, base_cents, amount_cents, currency)
  select inv.id, inv.organization_id, r.partner_id, 'referral', k.percent, inv.subtotal_cents,
         round(inv.subtotal_cents * k.percent / 100), inv.currency
  from public.referrals r
  join public.partner_kinds k on k.kind = r.partner_kind
  join public.partners p on p.id = r.partner_id and p.active
  where r.organization_id = inv.organization_id
    and k.percent > 0
    and (k.months is null or inv.issued_on < (r.created_at::date + make_interval(months => k.months))::date)
    and round(inv.subtotal_cents * k.percent / 100) <> 0;

  -- Quote di zona: per ogni provincia delle pagine pubblicate, la sua parte, e
  -- per ognuno dei suoi livelli con un agente attivo alla data della fattura.
  select count(*) into total from public.profiles
  where organization_id = inv.organization_id and status = 'published';
  if total = 0 then
    return;
  end if;
  insert into public.commissions (invoice_id, organization_id, partner_id, role, territory_id, percent, share,
                                  base_cents, amount_cents, currency)
  select inv.id, inv.organization_id, a.partner_id, 'territory', z.zone, a.percent, z.pages::numeric / total,
         inv.subtotal_cents, round(inv.subtotal_cents * (z.pages::numeric / total) * a.percent / 100), inv.currency
  from (
    select tp.id as zone, sum(pg.n)::integer as pages
    from (
      select territory_id, count(*) as n from public.profiles
      where organization_id = inv.organization_id and status = 'published' and territory_id is not null
      group by territory_id
    ) pg
    cross join lateral public.territory_path(pg.territory_id) tp
    group by tp.id
  ) z
  join public.territory_agents a on a.territory_id = z.zone
    and a.starts_on <= inv.issued_on and (a.ends_on is null or a.ends_on >= inv.issued_on)
  join public.partners p on p.id = a.partner_id and p.active
  where round(inv.subtotal_cents * (z.pages::numeric / total) * a.percent / 100) <> 0;
end;
$$;
revoke all on function public.compute_commissions(uuid) from public, anon, authenticated;

-- Fattura pagata: si calcolano. Fattura non più pagata (da incassare o annullata):
-- le provvigioni da pagare si annullano, quelle già pagate si compensano.
create or replace function public.invoice_commissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind <> 'invoice' or new.status = old.status then
    return new;
  end if;
  if new.status = 'paid' then
    perform public.compute_commissions(new.id);
  elsif old.status = 'paid' then
    update public.commissions set status = 'void' where invoice_id = new.id and status = 'due';
    insert into public.commissions (invoice_id, organization_id, partner_id, role, territory_id, percent, share,
                                    base_cents, amount_cents, currency, reverses)
    select c.invoice_id, c.organization_id, c.partner_id, c.role, c.territory_id, c.percent, c.share,
           -c.base_cents, -c.amount_cents, c.currency, c.id
    from public.commissions c
    where c.invoice_id = new.id and c.status = 'paid' and c.reverses is null
      and not exists (select 1 from public.commissions x where x.reverses = c.id and x.status <> 'void');
  end if;
  return new;
end;
$$;
create trigger invoices_commissions after update of status on public.invoices
  for each row execute function public.invoice_commissions();

-- Admin ------------------------------------------------------------------
create or replace function public.admin_territories(p_country text)
returns table (id uuid, code text, level text, parent_id uuid, name text, names jsonb, pages integer,
               agent_id uuid, partner_id uuid, partner_code text, partner_email text, percent numeric, starts_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select t.id, t.code, t.level, t.parent_id, t.name, t.names,
    (select count(*)::integer from public.profiles p
     where p.status = 'published' and p.territory_id in (select s.id from public.territory_subtree(t.id) s)) as pages,
    a.id, a.partner_id, pa.code, u.email::text, a.percent, a.starts_on
  from public.territories t
  left join public.territory_agents a on a.territory_id = t.id
    and a.starts_on <= current_date and (a.ends_on is null or a.ends_on >= current_date)
  left join public.partners pa on pa.id = a.partner_id
  left join auth.users u on u.id = pa.user_id
  where t.country = upper(p_country) and t.active
  order by t.level = 'country' desc, t.name;
end;
$$;
revoke all on function public.admin_territories(text) from public, anon;
grant execute on function public.admin_territories(text) to authenticated;

-- Assegna un agente da una data: quello di prima finisce il giorno prima.
create or replace function public.admin_set_territory_agent(p_territory uuid, p_partner uuid, p_percent numeric, p_starts_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  start date := coalesce(p_starts_on, current_date);
  new_id uuid;
begin
  perform public.require_admin();
  if not exists (select 1 from public.partners where id = p_partner and active) then
    raise exception 'partner non attivo' using errcode = 'DT023';
  end if;
  delete from public.territory_agents where territory_id = p_territory and starts_on >= start;
  update public.territory_agents set ends_on = start - 1
  where territory_id = p_territory and starts_on < start and (ends_on is null or ends_on >= start);
  insert into public.territory_agents (territory_id, partner_id, percent, starts_on)
  values (p_territory, p_partner, p_percent, start) returning id into new_id;
  perform public.admin_log('territory_agent.set', 'territory', p_territory::text,
    jsonb_build_object('partner', p_partner, 'percent', p_percent, 'starts_on', start));
  return new_id;
end;
$$;
revoke all on function public.admin_set_territory_agent(uuid, uuid, numeric, date) from public, anon;
grant execute on function public.admin_set_territory_agent(uuid, uuid, numeric, date) to authenticated;

create or replace function public.admin_end_territory_agent(p_agent uuid, p_ends_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.territory_agents;
begin
  perform public.require_admin();
  select * into a from public.territory_agents where id = p_agent;
  if a.id is null then
    return;
  end if;
  if coalesce(p_ends_on, current_date) < a.starts_on then
    delete from public.territory_agents where id = p_agent;
  else
    update public.territory_agents set ends_on = coalesce(p_ends_on, current_date) where id = p_agent;
  end if;
  perform public.admin_log('territory_agent.end', 'territory', a.territory_id::text,
    jsonb_build_object('partner', a.partner_id, 'ends_on', coalesce(p_ends_on, current_date)));
end;
$$;
revoke all on function public.admin_end_territory_agent(uuid, date) from public, anon;
grant execute on function public.admin_end_territory_agent(uuid, date) to authenticated;

create or replace function public.admin_set_profile_territory(p_profile uuid, p_territory uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.profiles set territory_id = p_territory where id = p_profile;
  perform public.admin_log('profile.territory', 'profile', p_profile::text, jsonb_build_object('territory', p_territory));
end;
$$;
revoke all on function public.admin_set_profile_territory(uuid, uuid) from public, anon;
grant execute on function public.admin_set_profile_territory(uuid, uuid) to authenticated;

-- Provvigioni per l'admin, con agente, fattura e cliente.
create or replace function public.admin_list_commissions(p_status text, p_partner uuid)
returns table (id uuid, created_at timestamptz, status text, paid_on date, role text, percent numeric, share numeric,
               base_cents bigint, amount_cents bigint, currency text, partner_id uuid, partner_code text,
               partner_email text, invoice_code text, organization_name text, territory_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select c.id, c.created_at, c.status, c.paid_on, c.role, c.percent, c.share, c.base_cents, c.amount_cents, c.currency,
         c.partner_id, pa.code, u.email::text, i.code, o.name, t.name
  from public.commissions c
  join public.invoices i on i.id = c.invoice_id
  left join public.partners pa on pa.id = c.partner_id
  left join auth.users u on u.id = pa.user_id
  left join public.organizations o on o.id = c.organization_id
  left join public.territories t on t.id = c.territory_id
  where (p_status is null or p_status = '' or c.status = p_status)
    and (p_partner is null or c.partner_id = p_partner)
  order by c.created_at desc
  limit 1000;
end;
$$;
revoke all on function public.admin_list_commissions(text, uuid) from public, anon;
grant execute on function public.admin_list_commissions(text, uuid) to authenticated;

create or replace function public.admin_mark_commissions_paid(p_partner uuid, p_currency text, p_paid_on date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  perform public.require_admin();
  update public.commissions set status = 'paid', paid_on = coalesce(p_paid_on, current_date)
  where partner_id = p_partner and currency = p_currency and status = 'due';
  get diagnostics n = row_count;
  perform public.admin_log('commissions.paid', 'partner', p_partner::text,
    jsonb_build_object('currency', p_currency, 'rows', n, 'paid_on', coalesce(p_paid_on, current_date)));
  return n;
end;
$$;
revoke all on function public.admin_mark_commissions_paid(uuid, text, date) from public, anon;
grant execute on function public.admin_mark_commissions_paid(uuid, text, date) to authenticated;

-- Area partner -----------------------------------------------------------
-- Le zone del partner con la %, e i clienti della zona: nome dell'attività,
-- pagine nella zona e piano, nessun dato personale.
create or replace function public.my_territories()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'code', t.code, 'level', t.level, 'name', t.name, 'names', t.names,
    'percent', a.percent, 'starts_on', a.starts_on,
    'customers', coalesce((
      select jsonb_agg(jsonb_build_object('name', o.name, 'pages', x.n, 'plan', (
        select s.plan_key from public.subscriptions s
        where s.organization_id = o.id and s.status = 'active' and s.starts_on <= current_date
          and (s.ends_on is null or s.ends_on >= current_date)
        order by s.starts_on desc limit 1)) order by o.name)
      from (
        select p.organization_id, count(*)::integer as n from public.profiles p
        where p.status = 'published' and p.territory_id in (select s.id from public.territory_subtree(t.id) s)
        group by p.organization_id
      ) x join public.organizations o on o.id = x.organization_id
    ), '[]'::jsonb)
  ) order by t.name), '[]'::jsonb)
  from public.territory_agents a
  join public.partners pa on pa.id = a.partner_id and pa.user_id = (select auth.uid())
  join public.territories t on t.id = a.territory_id
  where a.starts_on <= current_date and (a.ends_on is null or a.ends_on >= current_date);
$$;
revoke all on function public.my_territories() from public, anon;
grant execute on function public.my_territories() to authenticated;

create or replace function public.my_commissions()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'created_at', c.created_at, 'status', c.status, 'paid_on', c.paid_on, 'role', c.role,
    'percent', c.percent, 'share', c.share, 'amount_cents', c.amount_cents, 'currency', c.currency,
    'invoice_code', i.code, 'customer', o.name, 'territory', t.name
  ) order by c.created_at desc), '[]'::jsonb)
  from public.commissions c
  join public.partners pa on pa.id = c.partner_id and pa.user_id = (select auth.uid())
  join public.invoices i on i.id = c.invoice_id
  left join public.organizations o on o.id = c.organization_id
  left join public.territories t on t.id = c.territory_id
  where c.status <> 'void';
$$;
revoke all on function public.my_commissions() from public, anon;
grant execute on function public.my_commissions() to authenticated;

-- Panoramica: provvigioni nell'economia (sottratte nel margine) ------------
create or replace function public.admin_overview(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  f date := least(coalesce(p_from, current_date - 29), coalesce(p_to, current_date));
  t date := coalesce(p_to, current_date);
  active_since date := t - 29;
begin
  perform public.require_admin();
  return jsonb_build_object(
    'from', f, 'to', t,
    'economy', coalesce((
      select jsonb_agg(jsonb_build_object(
        'currency', cur,
        'invoiced', coalesce((select sum(subtotal_cents) from public.invoices where currency = cur and issued_on between f and t), 0),
        'tax', coalesce((select sum(tax_cents) from public.invoices where currency = cur and issued_on between f and t), 0),
        'total', coalesce((select sum(total_cents) from public.invoices where currency = cur and issued_on between f and t), 0),
        'collected', coalesce((select sum(total_cents) from public.invoices where currency = cur and status = 'paid' and paid_on between f and t), 0),
        'unpaid', coalesce((select sum(total_cents) from public.invoices where currency = cur and kind = 'invoice' and status = 'issued'), 0),
        'costs', coalesce((select round(sum(public.cost_in_period(c, f, t))) from public.costs c where c.currency = cur), 0),
        'commissions', coalesce((select sum(amount_cents) from public.commissions
                                 where currency = cur and status <> 'void' and created_at::date between f and t), 0),
        'commissions_due', coalesce((select sum(amount_cents) from public.commissions where currency = cur and status = 'due'), 0),
        'mrr', coalesce((select round(sum(case when period = 'monthly' then amount_cents else amount_cents / 12.0 end))
                         from public.subscriptions where currency = cur and status = 'active'
                           and starts_on <= t and (ends_on is null or ends_on >= t)), 0)
      ) order by cur)
      from (
        select currency cur from public.invoices
        union select currency from public.costs
        union select currency from public.subscriptions where status = 'active'
      ) k
    ), '[]'::jsonb),
    'paying', (select count(distinct organization_id) from public.subscriptions
               where status = 'active' and starts_on <= t and (ends_on is null or ends_on >= t)),
    'owners', jsonb_build_object(
      'organizations', (select count(*) from public.organizations where created_at::date <= t),
      'new', (select count(*) from public.organizations where created_at::date between f and t),
      'deleted', (select coalesce(sum(count), 0) from public.org_deletions where day between f and t),
      'published', (select count(*) from public.profiles where status = 'published'),
      'draft', (select count(*) from public.profiles where status = 'draft'),
      'suspended', (select count(*) from public.profiles where status = 'suspended'),
      'active', (select count(distinct e.profile_id) from public.events e
                 where e.day between active_since and t and e.count > 0),
      'new_published', (select count(*) from public.profiles where first_published_at::date between f and t)
    ),
    'guests', jsonb_build_object(
      'accounts', (select count(*) from auth.users u
                   where not exists (select 1 from public.organization_members m where m.user_id = u.id)),
      'new', (select count(*) from auth.users u where u.created_at::date between f and t
                and not exists (select 1 from public.organization_members m where m.user_id = u.id)),
      'installs', (select coalesce(sum(count), 0) from public.app_stats where kind = 'install' and day between f and t),
      'saved', (select coalesce(sum(count), 0) from public.events where kind = 'save_account' and day between f and t)
    ),
    'usage', jsonb_build_object(
      'scans', (select coalesce(sum(count), 0) from public.events where kind = 'scan' and day between f and t),
      'taps', (select coalesce(sum(count), 0) from public.events where kind not in ('scan', 'save_account') and day between f and t),
      'weeks', coalesce((
        select jsonb_agg(jsonb_build_object('week', w, 'scans', s, 'taps', tp) order by w)
        from (
          select date_trunc('week', day)::date w,
            sum(count) filter (where kind = 'scan')::int s,
            sum(count) filter (where kind not in ('scan', 'save_account'))::int tp
          from public.events where day between f and t group by 1
        ) x
      ), '[]'::jsonb)
    ),
    'sources', jsonb_build_object(
      'signup', coalesce((
        select jsonb_agg(jsonb_build_object('key', signup_source, 'count', n) order by n desc, signup_source)
        from (select signup_source, count(*)::int n from public.organizations
              where created_at::date between f and t group by signup_source) x
      ), '[]'::jsonb),
      'came_from', coalesce((
        select jsonb_agg(jsonb_build_object('key', k, 'count', n) order by n desc, k)
        from (select coalesce(came_from, 'unknown') k, count(*)::int n from public.organizations
              where created_at::date between f and t group by 1) x
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.admin_overview(date, date) from public, anon;
grant execute on function public.admin_overview(date, date) to authenticated;

-- Scheda del cliente: provincia di ogni pagina.
create or replace function public.admin_get_customer(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return (
    select jsonb_build_object(
      'id', o.id, 'name', o.name, 'country', o.country, 'currency', o.currency,
      'created_at', o.created_at, 'signup_source', o.signup_source, 'came_from', o.came_from,
      'profile_limit', o.profile_limit,
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('email', u.email, 'role', m.role) order by m.role desc, u.email)
        from public.organization_members m join auth.users u on u.id = m.user_id where m.organization_id = o.id
      ), '[]'::jsonb),
      'pages', coalesce((
        select jsonb_agg(jsonb_build_object('id', p.id, 'slug', p.slug, 'name', p.name, 'status', p.status, 'territory_id', p.territory_id) order by p.created_at)
        from public.profiles p where p.organization_id = o.id
      ), '[]'::jsonb)
    )
    from public.organizations o where o.id = p_org
  );
end;
$$;
revoke all on function public.admin_get_customer(uuid) from public, anon;
grant execute on function public.admin_get_customer(uuid) to authenticated;
