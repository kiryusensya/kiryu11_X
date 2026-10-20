-- Apply after 202610200003_content_bundles.sql, before deploying the edition picker.
-- Prices and ownership are read again under the same user lock for either edition.
begin;
create or replace function public.purchase_content_edition(p_user_id uuid,p_content_id bigint)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare c public.contents; u public.users; k public.codes; cost numeric; receipt text;
begin
 perform pg_advisory_xact_lock_shared(20261020,3);
 select * into u from public.users where id=p_user_id for update;
 if not found then return jsonb_build_object('success',false,'reason','invalid'); end if;
 select * into c from public.contents where id=p_content_id for share;
 if not found or c.parent_content_id is not null or lower(coalesce(c."show/ hide"::text,''))<>'show'
  or nullif(c."有効時間"::text,'')::timestamptz<=now() then
  return jsonb_build_object('success',false,'reason','unavailable');
 end if;
 -- Acquiring any main edition prevents buying another edition of that group.
 -- An independently owned add-on never substitutes for owning its main content.
 perform h.id from public.histories h join public.codes z on z.id=h.code_id join public.contents owned on owned.id=z.content_id
 where h.user_id=p_user_id and owned.parent_content_id is null
 and (owned.id=c.id or (nullif(c."重複"::text,'') is not null and owned."重複"=c."重複")) for share of h;
 if found then return jsonb_build_object('success',false,'reason','already_owned'); end if;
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

-- Older API deployments calling the bundle RPC receive the same purchase rule.
create or replace function public.purchase_content_bundle(p_user_id uuid,p_content_id bigint)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 perform pg_advisory_xact_lock_shared(20261020,3);
 if not exists(select 1 from public.contents where id=p_content_id and parent_content_id is null and cardinality(included_addon_ids)>0) then
  return jsonb_build_object('success',false,'reason','unavailable');
 end if;
 return public.purchase_content_edition(p_user_id,p_content_id);
end $$;
revoke all on function public.purchase_content_edition(uuid,bigint) from public,anon,authenticated;
grant execute on function public.purchase_content_edition(uuid,bigint) to service_role;
commit;
