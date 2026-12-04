-- Startex — Eventos (lista pública para membros + painel admin)
-- Aplicar depois de 0002_restrict_capas_reads.sql. Idempotente.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  location text not null default '',
  starts_at timestamptz not null,
  price_cents integer not null default 0,
  cover_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_title_size check (char_length(title) between 1 and 160),
  constraint events_location_size check (char_length(location) <= 200),
  constraint events_description_size check (char_length(description) <= 4000),
  constraint events_price_cents_nonnegative check (price_cents >= 0)
);

create index if not exists events_starts_at_idx on public.events (starts_at);
create index if not exists events_active_starts_at_idx on public.events (active, starts_at);

drop trigger if exists events_touch on public.events;
create trigger events_touch
  before update on public.events
  for each row execute function public.touch_updated_at();

alter table public.events enable row level security;

drop policy if exists "Eventos ativos visíveis" on public.events;
create policy "Eventos ativos visíveis" on public.events
  for select to authenticated
  using (active = true or public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins gerenciam eventos" on public.events;
create policy "Admins gerenciam eventos" on public.events
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

revoke all on public.events from public, anon;
grant select, insert, update, delete on public.events to authenticated;
grant all on public.events to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capas',
  'capas',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/gif']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Capas de eventos" on storage.objects;
create policy "Capas de eventos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'capas' and (
      public.has_role(auth.uid(), 'admin')
      or exists (
        select 1 from public.events e
        where e.active and e.cover_url = storage.objects.name
      )
    )
  );
