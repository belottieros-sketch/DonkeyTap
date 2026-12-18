-- T2: logo del profilo caricato dal telefono (Supabase Storage).
-- - Bucket pubblico `logos`: lettura per tutti, al massimo 2 MB, solo
--   JPG, PNG e WebP (l'editor lo riduce nel telefono prima dell'invio).
-- - Percorso `{id del profilo}/{nome}.{webp|png|jpg}`: carica, sostituisce e
--   cancella solo chi può modificare quel profilo.
-- - profiles.logo_path tiene il percorso; l'indirizzo completo lo compone
--   l'app con l'URL di Supabase (diverso in locale e online).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Primo pezzo del percorso come id di profilo; null se non è un uuid.
create or replace function public.logo_path_profile(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return split_part(object_name, '/', 1)::uuid;
exception when invalid_text_representation then
  return null;
end;
$$;

create or replace function public.is_valid_logo_name(object_name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select object_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[a-z0-9-]{1,40}\.(webp|png|jpg)$'
$$;

create policy "logos: lettura pubblica" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'logos');

create policy "logos: caricamento di chi modifica il profilo" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'logos'
    and public.is_valid_logo_name(name)
    and public.can_edit_profile(public.logo_path_profile(name))
  );

create policy "logos: sostituzione di chi modifica il profilo" on storage.objects
  for update to authenticated
  using (bucket_id = 'logos' and public.can_edit_profile(public.logo_path_profile(name)))
  with check (
    bucket_id = 'logos'
    and public.is_valid_logo_name(name)
    and public.can_edit_profile(public.logo_path_profile(name))
  );

create policy "logos: cancellazione di chi modifica il profilo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'logos' and public.can_edit_profile(public.logo_path_profile(name)));

alter table public.profiles add column logo_path text;
alter table public.profiles add constraint profiles_logo_path_valid check (
  logo_path is null
  or (public.is_valid_logo_name(logo_path) and split_part(logo_path, '/', 1) = id::text)
);

grant insert (logo_path), update (logo_path) on public.profiles to authenticated;
