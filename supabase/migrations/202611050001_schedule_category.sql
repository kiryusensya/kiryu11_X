-- Keep existing schedules uncategorized until an administrator selects a category.
begin;
alter table public.schedule_items
  add column if not exists category text
  constraint schedule_items_category_check check (category in ('work', 'school', 'travel'));
commit;
