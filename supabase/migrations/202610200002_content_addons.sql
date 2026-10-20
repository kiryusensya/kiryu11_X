-- Apply before deploying the add-on API. No existing URLs, prices or ownership rows are rewritten.
begin;
alter table public.contents add column if not exists parent_content_id bigint;
do $$ begin
 if not exists(select 1 from pg_constraint where conname='contents_parent_content_fk' and conrelid='public.contents'::regclass) then
  alter table public.contents add constraint contents_parent_content_fk foreign key(parent_content_id) references public.contents(id) on delete restrict;
 end if;
end $$;
create index if not exists contents_parent_content_idx on public.contents(parent_content_id);

create or replace function public.validate_content_addon_parent()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare p public.contents;
begin
 if new.parent_content_id is null then return new; end if;
 if new.parent_content_id=new.id then raise exception 'An add-on cannot be its own parent' using errcode='23514'; end if;
 select * into p from public.contents where id=new.parent_content_id for share;
 if not found or p.parent_content_id is not null then raise exception 'An add-on needs a main content row' using errcode='23514'; end if;
 if exists(select 1 from public.contents where parent_content_id=new.id) then raise exception 'A main content with add-ons cannot become an add-on' using errcode='23514'; end if;
 return new;
end $$;
drop trigger if exists validate_content_addon_parent on public.contents;
create trigger validate_content_addon_parent before insert or update of parent_content_id on public.contents for each row execute function public.validate_content_addon_parent();

-- Exact parent ownership or an owned main-content edition in the existing duplicate group.
-- Add-on ownership never substitutes for ownership of a main content row.
create or replace function public.content_addon_parent_owned(p_user_id uuid,p_parent_id bigint)
returns boolean language plpgsql set search_path=public,pg_temp as $$
declare p public.contents;
begin
 select * into p from public.contents where id=p_parent_id for share;
 if not found or p.parent_content_id is not null then return false; end if;
 if nullif(p."有効時間"::text,'')::timestamptz<=now() then return false; end if;
 perform h.id from public.histories h join public.codes k on k.id=h.code_id join public.contents owned on owned.id=k.content_id
 where h.user_id=p_user_id and owned.parent_content_id is null
 and (k.content_id=p.id or (nullif(p."重複"::text,'') is not null and owned."重複"=p."重複")) for share of h;
 return found;
end $$;

create or replace function public.require_parent_for_content_addon_history()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare c public.contents;
begin
 select x.* into c from public.codes k join public.contents x on x.id=k.content_id where k.id=new.code_id;
 if c.parent_content_id is not null then
  -- The owner-row lock serializes grants of different codes for the same add-on.
  perform id from public.users where id=new.user_id for update;
  if not public.content_addon_parent_owned(new.user_id,c.parent_content_id) then raise exception 'PARENT_CONTENT_REQUIRED' using errcode='23514'; end if;
  if exists(select 1 from public.histories h join public.codes k on k.id=h.code_id where h.user_id=new.user_id and k.content_id=c.id and (tg_op='INSERT' or h.id is distinct from new.id)) then
   raise exception 'ADDON_ALREADY_OWNED' using errcode='23505';
  end if;
 end if;
 return new;
end $$;
drop trigger if exists require_parent_for_content_addon_history on public.histories;
create trigger require_parent_for_content_addon_history before insert or update of user_id,code_id on public.histories for each row execute function public.require_parent_for_content_addon_history();

create or replace function public.purchase_content_addon(p_user_id uuid,p_content_id bigint)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.contents; u public.users; k public.codes; cost numeric; receipt text;
begin
 select * into u from public.users where id=p_user_id for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into c from public.contents where id=p_content_id for share;
 if not found or c.parent_content_id is null or lower(coalesce(c."show/ hide"::text,''))<>'show' or nullif(c."有効時間"::text,'')::timestamptz<=now() then return jsonb_build_object('success',false,'reason','unavailable'); end if;
 if not public.content_addon_parent_owned(p_user_id,c.parent_content_id) then return jsonb_build_object('success',false,'reason','parent_required','parentContentId',c.parent_content_id); end if;
 if exists(select 1 from public.histories h join public.codes z on z.id=h.code_id where h.user_id=p_user_id and z.content_id=c.id) then return jsonb_build_object('success',false,'reason','already_owned'); end if;
 cost=coalesce(nullif(c."価格"::text,'')::numeric,0);
 if cost<0 or cost<>trunc(cost) or cost>9007199254740991 then return jsonb_build_object('success',false,'reason','unavailable'); end if;
 if coalesce(u.points,0)<cost then return jsonb_build_object('success',false,'reason','points_required'); end if;
 receipt='STORE-BUY-'||gen_random_uuid()::text;
 insert into public.codes(content_id,"アクティベーションコード","USED?","有効/無効","Types",target_tier)
 values(c.id,receipt,true,true,'ONCE',coalesce(u.app_tier,'enterprise')) returning * into k;
 insert into public.histories(user_id,code_id) values(p_user_id,k.id);
 update public.users set points=coalesce(points,0)-cost where id=p_user_id;
 return jsonb_build_object('success',true,'remainingPoints',coalesce(u.points,0)-cost);
end $$;

create or replace function public.redeem_content_addon(p_user_id uuid,p_code text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.contents; k public.codes; once_only boolean;
begin
 perform id from public.users where id=p_user_id for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into k from public.codes where "アクティベーションコード"=p_code for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into c from public.contents where id=k.content_id for share;
 if not found or c.parent_content_id is null or nullif(c."有効時間"::text,'')::timestamptz<=now() or lower(coalesce(k."有効/無効"::text,'')) not in ('true','1','yes') or upper(coalesce(k."Types"::text,'ONCE'))='POINT' then return jsonb_build_object('success',false,'reason','invalid'); end if;
 once_only=upper(coalesce(k."Types"::text,'ONCE'))='ONCE';
 if once_only and lower(coalesce(k."USED?"::text,'')) in ('true','1','yes') then return jsonb_build_object('success',false,'reason','used'); end if;
 if not public.content_addon_parent_owned(p_user_id,c.parent_content_id) then return jsonb_build_object('success',false,'reason','parent_required','parentContentId',c.parent_content_id); end if;
 if exists(select 1 from public.histories h join public.codes z on z.id=h.code_id where h.user_id=p_user_id and z.content_id=c.id) then return jsonb_build_object('success',false,'reason','already_owned'); end if;
 insert into public.histories(user_id,code_id) values(p_user_id,k.id);
 if once_only then update public.codes set "USED?"=true where id=k.id; end if;
 return jsonb_build_object('success',true);
end $$;

-- All grants and debits are requested by the server after validating the HttpOnly session.
revoke all on function public.purchase_content_addon(uuid,bigint),public.redeem_content_addon(uuid,text),public.content_addon_parent_owned(uuid,bigint) from public,anon,authenticated;
grant execute on function public.purchase_content_addon(uuid,bigint),public.redeem_content_addon(uuid,text),public.content_addon_parent_owned(uuid,bigint) to service_role;
revoke all on function public.validate_content_addon_parent(),public.require_parent_for_content_addon_history() from public,anon,authenticated;
grant execute on function public.validate_content_addon_parent(),public.require_parent_for_content_addon_history() to service_role;
commit;
