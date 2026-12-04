-- Ousados — Banners de divulgação no topo da aba Trilhas
-- Rode no SQL do Lovable Cloud/Supabase DEPOIS de:
--   docs/sql/events.sql (cria o bucket 'capas' e usa has_role/touch_updated_at).
-- É idempotente: pode rodar mais de uma vez.

begin;

-- ========== 1. Tabela ==========
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  description text not null default '',
  image_url text not null,
  link_url text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint banners_title_size check (char_length(title) <= 160),
  constraint banners_description_size check (char_length(description) <= 1000),
  constraint banners_image_url_size check (char_length(image_url) between 1 and 500),
  constraint banners_sort_order_nonnegative check (sort_order >= 0)
);

create index if not exists banners_active_sort_idx on public.banners (active, sort_order);

drop trigger if exists banners_touch on public.banners;
create trigger banners_touch
  before update on public.banners
  for each row execute function public.touch_updated_at();

-- ========== 2. RLS ==========
alter table public.banners enable row level security;

-- Membros autenticados enxergam os banners publicados; admin enxerga tudo.
drop policy if exists "Banners ativos visíveis" on public.banners;
create policy "Banners ativos visíveis" on public.banners
  for select to authenticated
  using (active = true or public.has_role(auth.uid(), 'admin'));

-- Apenas admin cria/edita/exclui.
drop policy if exists "Admins gerenciam banners" on public.banners;
create policy "Admins gerenciam banners" on public.banners
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- ========== 3. Permissões ==========
revoke all on public.banners from public, anon;
grant select, insert, update, delete on public.banners to authenticated;
grant all on public.banners to service_role;

-- ========== 4. Storage — imagens dos banners ==========
-- Usa o bucket 'capas' (privado, 2 MB, JPEG/PNG/GIF), já criado por events.sql.
-- Libera a leitura das imagens de banners publicados.
drop policy if exists "Capas de banners" on storage.objects;
create policy "Capas de banners" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'capas' and (
      public.has_role(auth.uid(), 'admin')
      or exists (
        select 1 from public.banners b
        where b.active and b.image_url = storage.objects.name
      )
    )
  );

commit;
