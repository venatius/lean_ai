-- Atomic server-only model and account quota reservations.
create table public.lean_ai_usage (
 user_id uuid not null references auth.users(id), pool text not null,
 window_seconds integer not null check(window_seconds in(60,3600,86400)),
 window_start timestamptz not null, requests integer not null default 0,
 tokens bigint not null default 0, primary key(user_id,pool,window_seconds,window_start)
);
alter table public.lean_ai_usage enable row level security;
revoke all on public.lean_ai_usage from public,anon,authenticated;
grant select,insert,update on public.lean_ai_usage to service_role;
create or replace function public.lean_reserve_ai_budget(
 p_user uuid,p_identity text,p_daily_cap integer,p_tokens integer,p_limits jsonb
) returns boolean language plpgsql security invoker set search_path=public set timezone='UTC' as $$
declare lim jsonb; seconds integer; req_cap bigint; tok_cap bigint; stamp timestamptz;
 used public.lean_ai_usage; seen text[]:='{}'; v_pool text;
begin
 if p_user is null or p_daily_cap is null or p_tokens is null or p_limits is null or p_identity is null or length(p_identity) not between 1 and 512 or p_daily_cap not between 1 and 1000000 or p_tokens not between 0 and 10000000 or jsonb_typeof(p_limits)<>'array' or jsonb_array_length(p_limits) not between 1 and 20 then raise exception 'Invalid quota configuration'; end if;
 -- Serialize all reservations for this owner, including overlapping account pools.
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 insert into public.lean_ai_state(user_id,provider,usage_day,requests) values(p_user,p_identity,current_date,0) on conflict do nothing;
 if exists(select 1 from public.lean_ai_state where user_id=p_user and provider=p_identity and usage_day=current_date and (requests>=floor(p_daily_cap*.9) or cooldown_until>now())) then return false; end if;
 for lim in select value from jsonb_array_elements(p_limits) loop
  if jsonb_typeof(lim)<>'object' or not (lim ?| array['requestsPerMinute','tokensPerMinute','requestsPerHour','requestsPerDay','tokensPerDay']) then raise exception 'Invalid quota limits'; end if;
  v_pool:=lim->>'key';
  if v_pool is null or length(v_pool) not between 1 and 200 or v_pool=any(seen) then raise exception 'Invalid quota pool'; end if;
  seen:=array_append(seen,v_pool);
  for seconds,req_cap,tok_cap in
   select 60,(lim->>'requestsPerMinute')::bigint,(lim->>'tokensPerMinute')::bigint union all
   select 3600,(lim->>'requestsPerHour')::bigint,null union all
   select 86400,floor((lim->>'requestsPerDay')::numeric*.9)::bigint,floor((lim->>'tokensPerDay')::numeric*.9)::bigint
  loop
   if req_cap is null and tok_cap is null then continue; end if;
   if coalesce(req_cap,1)<=0 or coalesce(tok_cap,1)<=0 then raise exception 'Invalid quota cap'; end if;
   stamp:=to_timestamp(floor(extract(epoch from now())/seconds)*seconds);
   insert into public.lean_ai_usage(user_id,pool,window_seconds,window_start) values(p_user,v_pool,seconds,stamp) on conflict do nothing;
   select * into used from public.lean_ai_usage where user_id=p_user and lean_ai_usage.pool=v_pool and window_seconds=seconds and window_start=stamp;
   if (req_cap is not null and used.requests+1>req_cap) or (tok_cap is not null and used.tokens+p_tokens>tok_cap) then return false; end if;
  end loop;
 end loop;
 -- No counters change until every applicable model/account window passes.
 update public.lean_ai_state set requests=requests+1 where user_id=p_user and provider=p_identity and usage_day=current_date;
 for lim in select value from jsonb_array_elements(p_limits) loop
  v_pool:=lim->>'key';
  for seconds in select 60 where lim ? 'requestsPerMinute' or lim ? 'tokensPerMinute' union all select 3600 where lim ? 'requestsPerHour' union all select 86400 where lim ? 'requestsPerDay' or lim ? 'tokensPerDay' loop
   stamp:=to_timestamp(floor(extract(epoch from now())/seconds)*seconds);
   update public.lean_ai_usage set requests=requests+1,tokens=tokens+p_tokens where user_id=p_user and lean_ai_usage.pool=v_pool and window_seconds=seconds and window_start=stamp;
  end loop;
 end loop;
 return true;
end; $$;
revoke all on function public.lean_reserve_ai_budget(uuid,text,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.lean_reserve_ai_budget(uuid,text,integer,integer,jsonb) to service_role;
