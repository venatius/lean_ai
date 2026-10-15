-- Credential admissions only. These are not measured Live audio/token usage.
-- Client close cannot release this conservative server lease early.
create table public.lean_live_owner_lease (
 user_id uuid primary key references auth.users(id),
 lease_until timestamptz not null
);
create table public.lean_live_admissions (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id),
 model_identity text not null check(length(model_identity) between 1 and 512),
 admitted_at timestamptz not null
);
create index lean_live_admissions_owner_time on public.lean_live_admissions(user_id,admitted_at);
alter table public.lean_live_owner_lease enable row level security;
alter table public.lean_live_admissions enable row level security;
revoke all on public.lean_live_owner_lease,public.lean_live_admissions from public,anon,authenticated;
grant select,insert,update on public.lean_live_owner_lease to service_role;
grant select,insert on public.lean_live_admissions to service_role;
revoke all on sequence public.lean_live_admissions_id_seq from public,anon,authenticated;
grant usage,select on sequence public.lean_live_admissions_id_seq to service_role;

create function public.lean_reserve_live_admission(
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
revoke all on function public.lean_reserve_live_admission(uuid,text,integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.lean_reserve_live_admission(uuid,text,integer,integer,integer,integer) to service_role;
