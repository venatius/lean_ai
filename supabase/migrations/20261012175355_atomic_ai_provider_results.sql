create or replace function public.lean_record_ai_result(
 p_user uuid, p_provider text, p_success boolean, p_retry_ms integer
) returns void language plpgsql security invoker set search_path=public as $$
declare wait_ms integer := least(86400000,greatest(0,coalesce(p_retry_ms,0)));
begin
 insert into public.lean_ai_state(user_id,provider,usage_day,requests)
 values(p_user,p_provider,current_date,0) on conflict do nothing;
 update public.lean_ai_state
 set failures=case when p_success then 0 else failures+1 end,
 cooldown_until=case
   when p_success then null
   when failures+1>=3 or wait_ms>300 then greatest(
      coalesce(cooldown_until,now()),
      now()+make_interval(secs => greatest(wait_ms,case when failures+1>=3 then 60000 else 0 end)::double precision/1000)
   ) else cooldown_until end
 where user_id=p_user and provider=p_provider and usage_day=current_date;
end; $$;
revoke all on function public.lean_record_ai_result(uuid,text,boolean,integer) from public,anon,authenticated;
grant execute on function public.lean_record_ai_result(uuid,text,boolean,integer) to service_role;
