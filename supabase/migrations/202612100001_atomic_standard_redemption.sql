begin;

create or replace function public.redeem_standard_content(p_user_id uuid, p_code text)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  license public.codes;
  item public.contents;
  code_type text;
begin
  -- Match the lock order used by the bundle, add-on and purchase transactions.
  perform pg_advisory_xact_lock_shared(20261020, 3);
  perform id from public.users where id = p_user_id for update;
  if not found then
    return jsonb_build_object('success', false, 'reason', 'invalid');
  end if;

  select * into license from public.codes
    where "アクティベーションコード" = p_code for update;
  code_type := upper(coalesce(nullif(btrim(license."Types"::text), ''), 'ONCE'));
  if not found or code_type = 'POINT'
    or lower(btrim(coalesce(license."有効/無効"::text, ''))) not in ('true', '1', 'yes') then
    return jsonb_build_object('success', false, 'reason', 'invalid');
  end if;

  select * into item from public.contents where id = license.content_id for share;
  if not found or item.parent_content_id is not null or cardinality(item.included_addon_ids) > 0
    or nullif(item."有効時間"::text, '')::timestamptz <= now() then
    return jsonb_build_object('success', false, 'reason', 'invalid');
  end if;
  if code_type = 'ONCE' and lower(btrim(coalesce(license."USED?"::text, ''))) in ('true', '1', 'yes') then
    return jsonb_build_object('success', false, 'reason', 'used');
  end if;

  -- Read ownership after acquiring the account lock, even for a different code.
  if public.content_owned_by_user(p_user_id, item.id) then
    return jsonb_build_object('success', false, 'reason', 'already_owned');
  end if;

  insert into public.histories (user_id, code_id) values (p_user_id, license.id);
  if code_type = 'ONCE' then
    update public.codes set "USED?" = true where id = license.id;
  end if;
  return jsonb_build_object('success', true);
end;
$$;

revoke all on function public.redeem_standard_content(uuid, text) from public, anon, authenticated;
grant execute on function public.redeem_standard_content(uuid, text) to service_role;

commit;
