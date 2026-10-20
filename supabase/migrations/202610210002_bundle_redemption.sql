-- Apply after 202610210001. A previously acquired main edition also blocks Deluxe codes.
begin;
create or replace function public.redeem_content_bundle(p_user_id uuid,p_code text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.contents; k public.codes; once_only boolean;
begin
 perform pg_advisory_xact_lock_shared(20261020,3);
 perform id from public.users where id=p_user_id for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into k from public.codes where "アクティベーションコード"=p_code for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into c from public.contents where id=k.content_id for share;
 if not found or (c.parent_content_id is not null or cardinality(c.included_addon_ids)=0) or nullif(c."有効時間"::text,'')::timestamptz<=now() or lower(coalesce(k."有効/無効"::text,'')) not in ('true','1','yes') or upper(coalesce(k."Types"::text,'ONCE'))='POINT' then return jsonb_build_object('success',false,'reason','invalid'); end if;
 once_only=upper(coalesce(k."Types"::text,'ONCE'))='ONCE';
 if once_only and lower(coalesce(k."USED?"::text,'')) in ('true','1','yes') then return jsonb_build_object('success',false,'reason','used'); end if;
 -- Match point purchases: any acquired root edition in this group counts.
 -- Add-on-only histories and other product groups never block the license.
 perform h.id from public.histories h join public.codes z on z.id=h.code_id join public.contents owned on owned.id=z.content_id
 where h.user_id=p_user_id and owned.parent_content_id is null
 and (owned.id=c.id or (nullif(c."重複"::text,'') is not null and owned."重複"=c."重複")) for share of h;
 if found then return jsonb_build_object('success',false,'reason','already_owned'); end if;
 insert into public.histories(user_id,code_id) values(p_user_id,k.id);
 if once_only then update public.codes set "USED?"=true where id=k.id; end if;
 return jsonb_build_object('success',true);
end $$;

create or replace function public.require_parent_for_content_addon_history()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare c public.contents;
begin
 perform pg_advisory_xact_lock_shared(20261020,3);
 select x.* into c from public.codes k join public.contents x on x.id=k.content_id where k.id=new.code_id;
 -- Standard-code inserts use the same owner lock as purchases and Deluxe RPCs.
 perform id from public.users where id=new.user_id for update;
 if c.parent_content_id is not null or cardinality(c.included_addon_ids)>0 then
  if c.parent_content_id is not null and not public.content_addon_parent_owned(new.user_id,c.parent_content_id) then raise exception 'PARENT_CONTENT_REQUIRED' using errcode='23514'; end if;
  if cardinality(c.included_addon_ids)>0 and exists(
   select 1 from public.histories h join public.codes k on k.id=h.code_id join public.contents owned on owned.id=k.content_id
   where h.user_id=new.user_id and h.id is distinct from new.id and owned.parent_content_id is null
   and (owned.id=c.id or (nullif(c."重複"::text,'') is not null and owned."重複"=c."重複"))
  ) then raise exception 'ADDON_ALREADY_OWNED' using errcode='23505'; end if;
  if tg_op='INSERT' and public.content_owned_by_user(new.user_id,c.id) then raise exception 'ADDON_ALREADY_OWNED' using errcode='23505'; end if;
  if tg_op='UPDATE' and exists(select 1 from public.histories h join public.codes k on k.id=h.code_id where h.user_id=new.user_id and k.content_id=c.id and h.id is distinct from new.id) then raise exception 'ADDON_ALREADY_OWNED' using errcode='23505'; end if;
 end if;
 return new;
end $$;
revoke all on function public.redeem_content_bundle(uuid,text),public.require_parent_for_content_addon_history() from public,anon,authenticated;
grant execute on function public.redeem_content_bundle(uuid,text),public.require_parent_for_content_addon_history() to service_role;
commit;
