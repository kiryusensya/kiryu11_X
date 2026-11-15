-- Apply in Supabase SQL Editor before deploying the schedule feature. Safe to re-run.
begin;
create table if not exists public.schedule_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  description text not null default '' check (length(description) <= 5000),
  location text not null default '' check (length(location) <= 200),
  kind text not null default 'event' check (kind in ('event', 'todo')),
  status text not null default 'open' check (status in ('open', 'completed', 'cancelled')),
  published boolean not null default false,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint schedule_positive_interval check (ends_at > starts_at),
  constraint schedule_whole_seconds check (
    isfinite(starts_at) and isfinite(ends_at) and
    starts_at = date_trunc('second', starts_at) and ends_at = date_trunc('second', ends_at)
  )
);
create index if not exists schedule_items_range_idx on public.schedule_items (starts_at, ends_at);
create index if not exists schedule_items_public_range_idx on public.schedule_items (starts_at, ends_at) where published;
create or replace function public.schedule_touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists schedule_items_updated_at on public.schedule_items;
create trigger schedule_items_updated_at before update on public.schedule_items
for each row execute function public.schedule_touch_updated_at();
-- The app uses its own users/JWT, not Supabase Auth. Only proxy.js's service role may access rows.
alter table public.schedule_items enable row level security;
revoke all on public.schedule_items from public, anon, authenticated;
grant select, insert, update, delete on public.schedule_items to service_role;
revoke all on function public.schedule_touch_updated_at() from public, anon, authenticated;
commit;
