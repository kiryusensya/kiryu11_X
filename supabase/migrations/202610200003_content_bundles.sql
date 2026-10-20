-- Apply after 202610200002. Deluxe rows include selected, separately sold add-ons.
begin;
alter table public.contents add column if not exists included_addon_ids bigint[] not null default '{}';

-- Serialize catalog relationship edits against grant/debit transactions.
create or replace function public.lock_content_bundle_catalog()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin perform pg_advisory_xact_lock(20261020,3); return null; end $$;
drop trigger if exists lock_content_bundle_catalog on public.contents;
create trigger lock_content_bundle_catalog before insert or update or delete on public.contents
for each statement execute function public.lock_content_bundle_catalog();

create or replace function public.validate_content_bundles()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare b public.contents; child_id bigint; child public.contents; parent public.contents;
begin
 for b in select * from public.contents where cardinality(included_addon_ids)>0 loop
  if b.parent_content_id is not null or nullif(b."重複"::text,'') is null or cardinality(b.included_addon_ids)>50
   or array_ndims(b.included_addon_ids)<>1 or cardinality(b.included_addon_ids)<>(select count(distinct x) from unnest(b.included_addon_ids) x)
   or exists(select 1 from public.contents where parent_content_id=b.id) then
   raise exception 'INVALID_CONTENT_BUNDLE' using errcode='23514';
  end if;
  foreach child_id in array b.included_addon_ids loop
   select * into child from public.contents where id=child_id;
   if not found or child_id=b.id or child_id<1 or child.parent_content_id is null then
    raise exception 'INVALID_BUNDLE_ADDON' using errcode='23514';
   end if;
   select * into parent from public.contents where id=child.parent_content_id;
   if not found or parent.parent_content_id is not null or cardinality(parent.included_addon_ids)>0 or parent."重複" is distinct from b."重複" then
    raise exception 'BUNDLE_ADDON_MAIN_GROUP_MISMATCH' using errcode='23514';
   end if;
  end loop;
 end loop;
 return null;
end $$;
drop trigger if exists validate_content_bundles on public.contents;
create trigger validate_content_bundles after insert or update or delete on public.contents
for each statement execute function public.validate_content_bundles();

-- Root edition groups share the main content. A standard edition does NOT own
-- a Deluxe edition. Only explicitly listed add-ons inherit bundle ownership.
create or replace function public.content_owned_by_user(p_user_id uuid,p_content_id bigint)
returns boolean language plpgsql set search_path=public,pg_temp as $$
declare c public.contents;
begin
 select * into c from public.contents where id=p_content_id for share;
 if not found then return false; end if;
 perform h.id from public.histories h join public.codes k on k.id=h.code_id join public.contents owned on owned.id=k.content_id
 where h.user_id=p_user_id and (
  owned.id=c.id or (
   owned.parent_content_id is null and (nullif(owned."有効時間"::text,'')::timestamptz is null or nullif(owned."有効時間"::text,'')::timestamptz>now()) and (
    (c.parent_content_id is not null and c.id=any(owned.included_addon_ids)) or
    (c.parent_content_id is null and cardinality(c.included_addon_ids)=0 and nullif(c."重複"::text,'') is not null and c."重複"=owned."重複")
   )
  )
 ) for share of h,owned;
 return found;
end $$;

create or replace function public.content_addon_parent_owned(p_user_id uuid,p_parent_id bigint)
returns boolean language plpgsql set search_path=public,pg_temp as $$
declare p public.contents;
begin
 select * into p from public.contents where id=p_parent_id for share;
 if not found or p.parent_content_id is not null or nullif(p."有効時間"::text,'')::timestamptz<=now() then return false; end if;
 return public.content_owned_by_user(p_user_id,p.id);
end $$;

create or replace function public.require_parent_for_content_addon_history()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare c public.contents;
begin
 perform pg_advisory_xact_lock_shared(20261020,3);
 select x.* into c from public.codes k join public.contents x on x.id=k.content_id where k.id=new.code_id;
 if c.parent_content_id is not null or cardinality(c.included_addon_ids)>0 then
  perform id from public.users where id=new.user_id for update;
  if c.parent_content_id is not null and not public.content_addon_parent_owned(new.user_id,c.parent_content_id) then raise exception 'PARENT_CONTENT_REQUIRED' using errcode='23514'; end if;
  -- UPDATE must exclude the history being edited. For inserts also reject
  -- direct codes for an add-on that an existing Deluxe license includes.
  if tg_op='INSERT' and public.content_owned_by_user(new.user_id,c.id) then raise exception 'ADDON_ALREADY_OWNED' using errcode='23505'; end if;
  if tg_op='UPDATE' and exists(select 1 from public.histories h join public.codes k on k.id=h.code_id where h.user_id=new.user_id and k.content_id=c.id and h.id is distinct from new.id) then raise exception 'ADDON_ALREADY_OWNED' using errcode='23505'; end if;
 end if;
 return new;
end $$;

-- The remaining RPC definitions are generated from the add-on transactions:
-- the bundle price is debited once, and one bundle license supplies its rights.

create or replace function public.purchase_content_addon(p_user_id uuid,p_content_id bigint)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.contents; u public.users; k public.codes; cost numeric; receipt text;
begin
 perform pg_advisory_xact_lock_shared(20261020,3);
 select * into u from public.users where id=p_user_id for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into c from public.contents where id=p_content_id for share;
 if not found or c.parent_content_id is null or lower(coalesce(c."show/ hide"::text,''))<>'show' or nullif(c."有効時間"::text,'')::timestamptz<=now() then return jsonb_build_object('success',false,'reason','unavailable'); end if;
 if not public.content_addon_parent_owned(p_user_id,c.parent_content_id) then return jsonb_build_object('success',false,'reason','parent_required','parentContentId',c.parent_content_id); end if;
 if public.content_owned_by_user(p_user_id,c.id) then return jsonb_build_object('success',false,'reason','already_owned'); end if;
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


create or replace function public.purchase_content_bundle(p_user_id uuid,p_content_id bigint)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.contents; u public.users; k public.codes; cost numeric; receipt text;
begin
 perform pg_advisory_xact_lock_shared(20261020,3);
 select * into u from public.users where id=p_user_id for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into c from public.contents where id=p_content_id for share;
 if not found or (c.parent_content_id is not null or cardinality(c.included_addon_ids)=0) or lower(coalesce(c."show/ hide"::text,''))<>'show' or nullif(c."有効時間"::text,'')::timestamptz<=now() then return jsonb_build_object('success',false,'reason','unavailable'); end if;
 if public.content_owned_by_user(p_user_id,c.id) then return jsonb_build_object('success',false,'reason','already_owned'); end if;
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
 perform pg_advisory_xact_lock_shared(20261020,3);
 perform id from public.users where id=p_user_id for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into k from public.codes where "アクティベーションコード"=p_code for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into c from public.contents where id=k.content_id for share;
 if not found or c.parent_content_id is null or nullif(c."有効時間"::text,'')::timestamptz<=now() or lower(coalesce(k."有効/無効"::text,'')) not in ('true','1','yes') or upper(coalesce(k."Types"::text,'ONCE'))='POINT' then return jsonb_build_object('success',false,'reason','invalid'); end if;
 once_only=upper(coalesce(k."Types"::text,'ONCE'))='ONCE';
 if once_only and lower(coalesce(k."USED?"::text,'')) in ('true','1','yes') then return jsonb_build_object('success',false,'reason','used'); end if;
 if not public.content_addon_parent_owned(p_user_id,c.parent_content_id) then return jsonb_build_object('success',false,'reason','parent_required','parentContentId',c.parent_content_id); end if;
 if public.content_owned_by_user(p_user_id,c.id) then return jsonb_build_object('success',false,'reason','already_owned'); end if;
 insert into public.histories(user_id,code_id) values(p_user_id,k.id);
 if once_only then update public.codes set "USED?"=true where id=k.id; end if;
 return jsonb_build_object('success',true);
end $$;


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
 if public.content_owned_by_user(p_user_id,c.id) then return jsonb_build_object('success',false,'reason','already_owned'); end if;
 insert into public.histories(user_id,code_id) values(p_user_id,k.id);
 if once_only then update public.codes set "USED?"=true where id=k.id; end if;
 return jsonb_build_object('success',true);
end $$;


revoke all on function public.content_owned_by_user(uuid,bigint),public.purchase_content_bundle(uuid,bigint),public.redeem_content_bundle(uuid,text),public.lock_content_bundle_catalog(),public.validate_content_bundles() from public,anon,authenticated;
grant execute on function public.content_owned_by_user(uuid,bigint),public.purchase_content_bundle(uuid,bigint),public.redeem_content_bundle(uuid,text),public.lock_content_bundle_catalog(),public.validate_content_bundles() to service_role;
commit;
