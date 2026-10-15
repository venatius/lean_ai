-- Private beta rollout: disabled by default, root bootstraps owner separately.
-- No owner UUID, email, credentials or invitations embedded.
begin;
create table public.lean_beta_config(singleton boolean primary key default true check(singleton),enabled boolean not null default false,activated_at timestamptz);
insert into public.lean_beta_config(singleton,enabled) values(true,false);
create table public.lean_beta_members(user_id uuid primary key references auth.users(id),status text not null check(status in('active','disabled')),created_at timestamptz not null default now());
alter table public.lean_beta_config enable row level security;
alter table public.lean_beta_members enable row level security;
revoke all on public.lean_beta_config,public.lean_beta_members from public,anon,authenticated;
grant select,insert,update on public.lean_beta_config,public.lean_beta_members to service_role;

create function public.lean_beta_member_cap() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(712611001);
 if new.status='active' and not exists(select 1 from public.lean_beta_members where user_id=new.user_id and status='active')
 and (select count(*) from public.lean_beta_members where status='active')>=10 then raise exception 'Beta capacity reached' using errcode='23514'; end if;
 return new;
end; $$;
revoke all on function public.lean_beta_member_cap() from public,anon,authenticated;
create trigger lean_beta_member_cap before insert or update on public.lean_beta_members for each row execute function public.lean_beta_member_cap();
-- Service-role needs user existence only; use a narrowly scoped definer lookup instead of granting auth.users SELECT.
create function public.lean_beta_auth_user_exists(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from auth.users where id=p_user) $$;
revoke all on function public.lean_beta_auth_user_exists(uuid) from public,anon,authenticated;
grant execute on function public.lean_beta_auth_user_exists(uuid) to service_role;
create function public.lean_set_beta_member(p_user uuid,p_active boolean) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(712611001);
 if p_user is null or p_active is null or not public.lean_beta_auth_user_exists(p_user) then raise exception 'Invalid beta member'; end if;
 if p_active and not exists(select 1 from public.lean_beta_members where user_id=p_user and status='active') and (select count(*) from public.lean_beta_members where status='active')>=10 then return false; end if;
 insert into public.lean_beta_members(user_id,status) values(p_user,case when p_active then 'active' else 'disabled' end) on conflict(user_id) do update set status=excluded.status;
 return true;
end; $$;
revoke all on function public.lean_set_beta_member(uuid,boolean) from public,anon,authenticated;
grant execute on function public.lean_set_beta_member(uuid,boolean) to service_role;
create function public.lean_enable_beta(p_owner uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(712611002);
 perform pg_catalog.pg_advisory_xact_lock(712611001);
 if not public.lean_set_beta_member(p_owner,true) then return false; end if;
 update public.lean_beta_config set enabled=true,activated_at=coalesce(activated_at,clock_timestamp()) where singleton;
 return true;
end; $$;
revoke all on function public.lean_enable_beta(uuid) from public,anon,authenticated;
grant execute on function public.lean_enable_beta(uuid) to service_role;

create function public.lean_is_beta_member(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p_user is not null and (p_user=auth.uid() or current_setting('role',true)='service_role') and exists(select 1 from public.lean_beta_members where user_id=p_user and status='active')
$$;
revoke all on function public.lean_is_beta_member(uuid) from public,anon;
grant execute on function public.lean_is_beta_member(uuid) to authenticated,service_role;
create function public.lean_beta_data_access() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.lean_beta_config where singleton and (not enabled or exists(select 1 from public.lean_beta_members where user_id=auth.uid() and status='active')))
$$;
revoke all on function public.lean_beta_data_access() from public,anon;
grant execute on function public.lean_beta_data_access() to authenticated;
create function public.lean_get_beta_access() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('active',auth.uid() is not null and exists(select 1 from public.lean_beta_config where singleton and enabled) and exists(select 1 from public.lean_beta_members where user_id=auth.uid() and status='active'),'maxActiveMembers',10)
$$;
revoke all on function public.lean_get_beta_access() from public,anon;
grant execute on function public.lean_get_beta_access() to authenticated;
-- This server-only check also binds the edge's explicit beta flag to the database rollout state.
create function public.lean_beta_server_access(p_user uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.lean_beta_config where singleton and enabled) and exists(select 1 from public.lean_beta_members where user_id=p_user and status='active')
$$;
revoke all on function public.lean_beta_server_access(uuid) from public,anon,authenticated;
grant execute on function public.lean_beta_server_access(uuid) to service_role;

drop policy "Read own revisions" on public.lean_records;
drop policy "Append own revisions" on public.lean_records;
create policy "Read own revisions" on public.lean_records for select to authenticated using((select auth.uid())=user_id and (select public.lean_beta_data_access()));
create policy "Append own revisions" on public.lean_records for insert to authenticated with check((select auth.uid())=user_id and (select public.lean_beta_data_access()));
drop policy "Lean owner photo read" on storage.objects;
drop policy "Lean owner immutable photo insert" on storage.objects;
create policy "Lean owner photo read" on storage.objects for select to authenticated using(bucket_id='lean-photos' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.lean_beta_data_access()));
create policy "Lean owner immutable photo insert" on storage.objects for insert to authenticated with check(bucket_id='lean-photos' and (storage.foldername(name))[1]=(select auth.uid())::text and name ~ '^[0-9a-f-]{36}/[0-9a-f]{64}$' and (select public.lean_beta_data_access()));

-- Exact rolling counters across all users/instances; no fake user UUID for shared state.
create table public.lean_beta_usage(id bigint generated always as identity primary key,user_id uuid not null references auth.users(id),pool text not null,requests integer not null default 1 check(requests>0),tokens bigint not null check(tokens>=0),reserved_at timestamptz not null);
create index lean_beta_usage_pool_time on public.lean_beta_usage(pool,reserved_at);
create index lean_beta_usage_owner_pool_time on public.lean_beta_usage(user_id,pool,reserved_at);
create table public.lean_beta_cooldown(pool text primary key,failures integer not null default 0,cooldown_until timestamptz);
create table public.lean_beta_identity_pools(identity text not null,pool text not null,primary key(identity,pool));
alter table public.lean_beta_usage enable row level security;
alter table public.lean_beta_cooldown enable row level security;
alter table public.lean_beta_identity_pools enable row level security;
revoke all on public.lean_beta_usage,public.lean_beta_cooldown,public.lean_beta_identity_pools from public,anon,authenticated;
grant select,insert on public.lean_beta_usage to service_role;
grant select,insert,update on public.lean_beta_cooldown,public.lean_beta_identity_pools to service_role;
revoke all on sequence public.lean_beta_usage_id_seq from public,anon,authenticated;
grant usage,select on sequence public.lean_beta_usage_id_seq to service_role;

-- Exact historical owner algorithms; service-only aliases, never called after beta activation.
create or replace function public.lean_reserve_ai_owner_v1(p_user uuid,p_provider text,p_cap integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare reserved integer;
begin
 insert into public.lean_ai_state(user_id,provider,usage_day,requests) values(p_user,p_provider,current_date,0) on conflict do nothing;
 update public.lean_ai_state set requests=requests+1 where user_id=p_user and provider=p_provider and usage_day=current_date
 and requests < greatest(0,floor(p_cap*0.9)) and (cooldown_until is null or cooldown_until<=now()) returning requests into reserved;
 return reserved is not null;
end; $$;
revoke all on function public.lean_reserve_ai_owner_v1(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.lean_reserve_ai_owner_v1(uuid,text,integer) to service_role;

create or replace function public.lean_reserve_ai_budget_owner_v1(
 p_user uuid,p_identity text,p_daily_cap integer,p_tokens integer,p_limits jsonb
) returns boolean language plpgsql security invoker set search_path='' set timezone='UTC' as $$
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
revoke all on function public.lean_reserve_ai_budget_owner_v1(uuid,text,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.lean_reserve_ai_budget_owner_v1(uuid,text,integer,integer,jsonb) to service_role;

create or replace function public.lean_record_ai_result_owner_v1(
 p_user uuid, p_provider text, p_success boolean, p_retry_ms integer
) returns void language plpgsql security invoker set search_path='' as $$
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
revoke all on function public.lean_record_ai_result_owner_v1(uuid,text,boolean,integer) from public,anon,authenticated;
grant execute on function public.lean_record_ai_result_owner_v1(uuid,text,boolean,integer) to service_role;

create function public.lean_reserve_live_admission_owner_v1(
 p_user uuid,p_identity text,p_daily_cap integer,p_requests_per_minute integer,
 p_requests_per_day integer,p_duration_seconds integer
) returns boolean language plpgsql security invoker set search_path='' as $$
declare stamp timestamptz; day_start timestamptz; minute_count bigint; day_count bigint;
begin
 if p_user is null or p_identity is null or length(p_identity) not between 1 and 512
 or p_daily_cap is null or p_daily_cap not between 1 and 1000000
 or p_requests_per_minute is null or p_requests_per_minute not between 1 and 10
 or p_requests_per_day is null or p_requests_per_day not between 1 and 1000
 or p_duration_seconds is null or p_duration_seconds not between 30 and 600 then
  raise exception 'Invalid Live admission configuration';
 end if;
 -- Shared owner lock prevents cross-model concurrent token issuance, across instances.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 stamp:=pg_catalog.clock_timestamp();
 if exists(select 1 from public.lean_live_owner_lease where user_id=p_user and lease_until>stamp) then return false; end if;
 if exists(select 1 from public.lean_ai_state where user_id=p_user and provider=p_identity and cooldown_until>stamp) then return false; end if;
 -- Count all owner admissions, conservatively sharing limits across Live models.
 -- Cover both rolling 24h and the provider's Pacific calendar day (including DST).
 day_start:=least(stamp-interval '24 hours',date_trunc('day',stamp at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles');
 select count(*) filter(where admitted_at>stamp-interval '60 seconds'),count(*)
 into minute_count,day_count from public.lean_live_admissions where user_id=p_user and admitted_at>=day_start;
 if minute_count>=p_requests_per_minute or day_count>=least(p_requests_per_day,greatest(1,floor(p_daily_cap*.9))) then return false; end if;
 -- Covers max session duration plus the 60-second new-session start window.
 -- Failure/abandonment deliberately retains the lease and admission count.
 insert into public.lean_live_owner_lease(user_id,lease_until) values(p_user,stamp+make_interval(secs=>p_duration_seconds+60))
 on conflict(user_id) do update set lease_until=excluded.lease_until;
 insert into public.lean_live_admissions(user_id,model_identity,admitted_at) values(p_user,p_identity,stamp);
 return true;
end; $$;
revoke all on function public.lean_reserve_live_admission_owner_v1(uuid,text,integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.lean_reserve_live_admission_owner_v1(uuid,text,integer,integer,integer,integer) to service_role;

create or replace function public.lean_reserve_ai_budget(p_user uuid,p_identity text,p_daily_cap integer,p_tokens integer,p_limits jsonb) returns boolean language plpgsql security invoker set search_path='' set timezone='UTC' as $$
declare lim jsonb; seconds integer; req_cap bigint; tok_cap bigint; owner_req bigint; owner_tok bigint; start_at timestamptz; stamp timestamptz; v_pool text; limits jsonb; seen text[]:='{}'; total_req bigint; total_tok bigint; own_req bigint; own_tok bigint; beta boolean; activation timestamptz; legacy_req bigint; legacy_tok bigint; legacy_own_req bigint; legacy_own_tok bigint;
begin
 perform pg_catalog.pg_advisory_xact_lock(712611002);
 select enabled,activated_at into beta,activation from public.lean_beta_config where singleton;
 if beta=false and activation is null then return public.lean_reserve_ai_budget_owner_v1(p_user,p_identity,p_daily_cap,p_tokens,p_limits); end if;
 if beta is distinct from true then return false; end if;
 if p_user is null or p_identity is null or length(p_identity) not between 1 and 512 or p_daily_cap is null or p_daily_cap not between 1 and 1000000 or p_tokens is null or p_tokens not between 0 and 10000000 or p_limits is null or jsonb_typeof(p_limits)<>'array' or jsonb_array_length(p_limits) not between 1 and 20 then raise exception 'Invalid quota configuration'; end if;
 -- One shared quota lock is intentionally simple and bounded for a ten-person beta.
 perform pg_catalog.pg_advisory_xact_lock(712611002);
 select enabled into beta from public.lean_beta_config where singleton;
 if beta is null or (beta and not public.lean_beta_server_access(p_user)) then return false; end if;
 stamp:=pg_catalog.clock_timestamp();
 limits:=jsonb_build_array(jsonb_build_object('key','identity:'||p_identity,'requestsPerDay',p_daily_cap));
 for lim in select value from jsonb_array_elements(p_limits) loop
  if jsonb_typeof(lim)<>'object' or not (lim ?| array['requestsPerMinute','tokensPerMinute','requestsPerHour','requestsPerDay','tokensPerDay']) or lim->>'key' is null or length(lim->>'key') not between 1 and 200 or (lim->>'key')=any(seen) then raise exception 'Invalid quota pool'; end if;
  seen:=array_append(seen,lim->>'key');
  limits:=limits||jsonb_build_array(lim||jsonb_build_object('key','pool:'||(lim->>'key')));
 end loop;
 for lim in select value from jsonb_array_elements(limits) loop
  v_pool:=lim->>'key';
  if exists(select 1 from public.lean_beta_cooldown where pool=v_pool and cooldown_until>stamp) or exists(select 1 from public.lean_ai_state where provider=p_identity and cooldown_until>stamp) then return false; end if;
  for seconds,req_cap,tok_cap in select 60,(lim->>'requestsPerMinute')::bigint,(lim->>'tokensPerMinute')::bigint union all select 3600,(lim->>'requestsPerHour')::bigint,null union all select 86400,floor((lim->>'requestsPerDay')::numeric*.9)::bigint,floor((lim->>'tokensPerDay')::numeric*.9)::bigint loop
   if req_cap is null and tok_cap is null then continue; end if;
   if coalesce(req_cap,1) not between 1 and 10000000 or coalesce(tok_cap,1) not between 1 and 10000000 then return false; end if;
   start_at:=stamp-make_interval(secs=>seconds);
   if seconds=86400 then start_at:=least(start_at,date_trunc('day',stamp at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles'); end if;
   select coalesce(sum(requests),0),coalesce(sum(tokens),0),coalesce(sum(requests) filter(where user_id=p_user),0),coalesce(sum(tokens) filter(where user_id=p_user),0) into total_req,total_tok,own_req,own_tok from public.lean_beta_usage where pool=v_pool and reserved_at>start_at;
   -- Same window dimension only. Legacy bucket boundaries stay intact; no new event timestamps.
   if left(v_pool,5)='pool:' then
    select coalesce(sum(requests),0),coalesce(sum(tokens),0),coalesce(sum(requests) filter(where user_id=p_user),0),coalesce(sum(tokens) filter(where user_id=p_user),0)
    into legacy_req,legacy_tok,legacy_own_req,legacy_own_tok from public.lean_ai_usage
    where pool=substring(v_pool from 6) and window_seconds=seconds and window_start<=stamp and window_start+make_interval(secs=>seconds)>start_at;
    total_req:=total_req+legacy_req; total_tok:=total_tok+legacy_tok; own_req:=own_req+legacy_own_req; own_tok:=own_tok+legacy_own_tok;
   elsif seconds=86400 then
    select coalesce(sum(requests),0),coalesce(sum(requests) filter(where user_id=p_user),0) into legacy_req,legacy_own_req from public.lean_ai_state where provider=p_identity and usage_day::timestamptz<=stamp and (usage_day+1)::timestamptz>start_at;
    total_req:=total_req+legacy_req; own_req:=own_req+legacy_own_req;
   end if;
   if v_pool='pool:live:shared-account' or v_pool='identity:'||p_identity then
    select count(*),count(*) filter(where user_id=p_user) into legacy_req,legacy_own_req from public.lean_live_admissions where admitted_at>start_at and admitted_at<activation and (v_pool='pool:live:shared-account' or model_identity=p_identity);
    total_req:=total_req+legacy_req; own_req:=own_req+legacy_own_req;
   end if;
   owner_req:=case when beta and seconds in(3600,86400) then floor(req_cap/10.0)::bigint else req_cap end;
   owner_tok:=case when beta and seconds=86400 then floor(tok_cap/10.0)::bigint else tok_cap end;
   if (req_cap is not null and (total_req+1>req_cap or own_req+1>owner_req)) or (tok_cap is not null and (owner_tok<=0 or total_tok+p_tokens>tok_cap or own_tok+p_tokens>owner_tok)) then return false; end if;
  end loop;
 end loop;
 -- Write only after all global/own dimensions pass. Rejected attempts leave no partial reservation.
 for lim in select value from jsonb_array_elements(limits) loop
  v_pool:=lim->>'key';
  insert into public.lean_beta_usage(user_id,pool,tokens,reserved_at) values(p_user,v_pool,p_tokens,stamp);
  insert into public.lean_beta_identity_pools(identity,pool) values(p_identity,v_pool) on conflict do nothing;
 end loop;
 return true;
end; $$;
revoke all on function public.lean_reserve_ai_budget(uuid,text,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.lean_reserve_ai_budget(uuid,text,integer,integer,jsonb) to service_role;

create or replace function public.lean_record_ai_result(p_user uuid,p_provider text,p_success boolean,p_retry_ms integer) returns void language plpgsql security invoker set search_path='' as $$
declare wait_ms integer:=least(86400000,greatest(0,coalesce(p_retry_ms,0))); v_pool text;
begin
 perform pg_catalog.pg_advisory_xact_lock(712611002);
 if exists(select 1 from public.lean_beta_config where singleton and not enabled and activated_at is null) then perform public.lean_record_ai_result_owner_v1(p_user,p_provider,p_success,p_retry_ms); return; end if;
 if not exists(select 1 from public.lean_beta_config where singleton and enabled) then return; end if;
 if exists(select 1 from public.lean_beta_config where singleton and enabled) and not public.lean_beta_server_access(p_user) then return; end if;
 for v_pool in select pool from public.lean_beta_identity_pools where identity=p_provider loop
  insert into public.lean_beta_cooldown(pool) values(v_pool) on conflict do nothing;
  update public.lean_beta_cooldown set failures=case when p_success then 0 else failures+1 end,cooldown_until=case when p_success then cooldown_until when failures+1>=3 or wait_ms>300 then greatest(coalesce(cooldown_until,now()),now()+make_interval(secs=>greatest(wait_ms,case when failures+1>=3 then 60000 else 0 end)::double precision/1000)) else cooldown_until end where pool=v_pool;
 end loop;
 -- Preserve historical owner diagnostics without treating these as the quota authority.
 insert into public.lean_ai_state(user_id,provider,usage_day,requests) values(p_user,p_provider,current_date,0) on conflict do nothing;
 update public.lean_ai_state set failures=case when p_success then 0 else failures+1 end,cooldown_until=case when not p_success and wait_ms>300 then now()+make_interval(secs=>wait_ms::double precision/1000) else cooldown_until end where user_id=p_user and provider=p_provider and usage_day=current_date;
end; $$;
-- Legacy unbudgeted reservations must never bypass beta pool protection.
create or replace function public.lean_reserve_ai(p_user uuid,p_provider text,p_cap integer) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(712611002);
 if exists(select 1 from public.lean_beta_config where singleton and not enabled and activated_at is null) then return public.lean_reserve_ai_owner_v1(p_user,p_provider,p_cap); end if;
 return false;
end; $$;

-- Live conservative shared concurrency=ONE across all users/models; per-owner lease remains.
create or replace function public.lean_reserve_live_admission(p_user uuid,p_identity text,p_daily_cap integer,p_requests_per_minute integer,p_requests_per_day integer,p_duration_seconds integer) returns boolean language plpgsql security invoker set search_path='' as $$
declare stamp timestamptz; beta boolean;
begin
 if p_user is null or p_identity is null or length(p_identity) not between 1 and 512 or p_daily_cap is null or p_daily_cap not between 1 and 1000000 or p_requests_per_minute is null or p_requests_per_minute not between 1 and 10 or p_requests_per_day is null or p_requests_per_day not between 1 and 1000 or p_duration_seconds is null or p_duration_seconds not between 30 and 600 then raise exception 'Invalid Live admission configuration'; end if;
 perform pg_catalog.pg_advisory_xact_lock(712611002);
 if exists(select 1 from public.lean_beta_config where singleton and not enabled and activated_at is null) then return public.lean_reserve_live_admission_owner_v1(p_user,p_identity,p_daily_cap,p_requests_per_minute,p_requests_per_day,p_duration_seconds); end if;
 select enabled into beta from public.lean_beta_config where singleton;
 if beta is null or (beta and not public.lean_beta_server_access(p_user)) then return false; end if;
 stamp:=pg_catalog.clock_timestamp();
 if exists(select 1 from public.lean_live_owner_lease where lease_until>stamp) then return false; end if;
 if not public.lean_reserve_ai_budget(p_user,p_identity,p_daily_cap,0,jsonb_build_array(jsonb_build_object('key','live:shared-account','requestsPerMinute',p_requests_per_minute,'requestsPerDay',p_requests_per_day))) then return false; end if;
 insert into public.lean_live_owner_lease(user_id,lease_until) values(p_user,stamp+make_interval(secs=>p_duration_seconds+60)) on conflict(user_id) do update set lease_until=excluded.lease_until;
 insert into public.lean_live_admissions(user_id,model_identity,admitted_at) values(p_user,p_identity,stamp);
 return true;
end; $$;
commit;



