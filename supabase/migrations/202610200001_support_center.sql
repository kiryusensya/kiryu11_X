-- Run once in the existing Supabase project's SQL editor before deploying the support feature.
-- Existing users.id is a UUID; all support access goes through the verified server session.
begin;

create table if not exists public.support_search_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  code text not null check (char_length(code) between 1 and 100),
  language text not null check (language in ('ja','en','zh','zh-TW','ko','ru')),
  found boolean not null,
  result_message text not null default '' check (char_length(result_message) <= 5000),
  created_at timestamptz not null default now()
);
create index if not exists support_search_owner_date on public.support_search_history(user_id, created_at desc, id desc);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  request_id uuid not null,
  subject text not null check (char_length(btrim(subject)) between 1 and 120),
  category text not null check (category in ('account','code','points','technical','other')),
  error_code text check (error_code is null or error_code ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  status text not null default 'open' check (status in ('open','in_progress','waiting_user','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, request_id)
);
create index if not exists support_ticket_owner_date on public.support_tickets(user_id, updated_at desc, id desc);
create index if not exists support_ticket_queue on public.support_tickets(status, updated_at desc, id desc);

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid references public.users(id) on delete set null,
  request_id uuid not null,
  author_role text not null check (author_role in ('user','staff')),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  unique(ticket_id, author_id, request_id)
);
create index if not exists support_message_thread on public.support_ticket_messages(ticket_id, created_at, id);

alter table public.support_search_history enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;
revoke all on public.support_search_history, public.support_tickets, public.support_ticket_messages from anon, authenticated;
grant select, insert, update, delete on public.support_search_history, public.support_tickets, public.support_ticket_messages to service_role;

create or replace function public.support_create_ticket(p_user_id uuid, p_request_id uuid, p_subject text, p_category text, p_error_code text, p_body text)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare t public.support_tickets; original_body text;
begin
  -- Serializes creation per account, including retries across serverless instances.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select * into t from public.support_tickets where user_id=p_user_id and request_id=p_request_id;
  if found then
    select body into original_body from public.support_ticket_messages where ticket_id=t.id order by created_at, id limit 1;
    if t.subject is distinct from p_subject or t.category is distinct from p_category or t.error_code is distinct from p_error_code or original_body is distinct from p_body then
      raise exception 'Request ID already used with a different payload' using errcode='22023';
    end if;
    return to_jsonb(t)-'request_id';
  end if;
  if (select count(*) from public.support_tickets where user_id=p_user_id and created_at>now()-interval '24 hours') >= 20 then
    raise exception 'Daily ticket limit' using errcode='P0001';
  end if;
  insert into public.support_tickets(user_id,request_id,subject,category,error_code) values(p_user_id,p_request_id,p_subject,p_category,p_error_code) returning * into t;
  insert into public.support_ticket_messages(ticket_id,author_id,request_id,author_role,body) values(t.id,p_user_id,p_request_id,'user',p_body);
  return to_jsonb(t)-'request_id';
end $$;

create or replace function public.support_add_reply(p_ticket_id uuid, p_user_id uuid, p_request_id uuid, p_body text, p_staff boolean)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare t public.support_tickets; prior public.support_ticket_messages;
begin
  select * into t from public.support_tickets where id=p_ticket_id and (user_id=p_user_id or p_staff) for update;
  if not found then raise exception 'Ticket not found' using errcode='P0002'; end if;
  -- Staff authority is rechecked in the database, not taken from the boolean alone.
  if p_staff and not exists(select 1 from public.users where id=p_user_id and is_admin=true) then
    raise exception 'Not an administrator' using errcode='P0002';
  end if;
  select * into prior from public.support_ticket_messages where ticket_id=t.id and author_id=p_user_id and request_id=p_request_id;
  if found then
    if prior.body is distinct from p_body then raise exception 'Request ID reused' using errcode='22023'; end if;
    return to_jsonb(t)-'request_id';
  end if;
  if t.status='closed' and not p_staff then raise exception 'Ticket closed' using errcode='55000'; end if;
  if (select count(*) from public.support_ticket_messages where ticket_id=t.id and author_id=p_user_id and created_at>now()-interval '1 minute') >= 10 then
    raise exception 'Reply limit' using errcode='P0001';
  end if;
  insert into public.support_ticket_messages(ticket_id,author_id,request_id,author_role,body) values(t.id,p_user_id,p_request_id,case when p_staff then 'staff' else 'user' end,p_body);
  update public.support_tickets set status=case when p_staff then 'waiting_user' else 'open' end,updated_at=clock_timestamp() where id=t.id returning * into t;
  return to_jsonb(t)-'request_id';
end $$;

create or replace function public.support_change_status(p_ticket_id uuid, p_user_id uuid, p_status text, p_staff boolean)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare t public.support_tickets;
begin
  select * into t from public.support_tickets where id=p_ticket_id and (user_id=p_user_id or p_staff) for update;
  if not found then raise exception 'Ticket not found' using errcode='P0002'; end if;
  if p_staff and not exists(select 1 from public.users where id=p_user_id and is_admin=true) then raise exception 'Not an administrator' using errcode='P0002'; end if;
  if p_status not in ('open','in_progress','waiting_user','resolved','closed') or (not p_staff and p_status not in ('open','closed')) then
    raise exception 'Invalid status' using errcode='22023';
  end if;
  update public.support_tickets set status=p_status,updated_at=clock_timestamp() where id=t.id returning * into t;
  return to_jsonb(t)-'request_id';
end $$;

revoke all on function public.support_create_ticket(uuid,uuid,text,text,text,text), public.support_add_reply(uuid,uuid,uuid,text,boolean), public.support_change_status(uuid,uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.support_create_ticket(uuid,uuid,text,text,text,text), public.support_add_reply(uuid,uuid,uuid,text,boolean), public.support_change_status(uuid,uuid,text,boolean) to service_role;
notify pgrst, 'reload schema';
commit;
