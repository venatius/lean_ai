-- Rollback regression for migration quota transition. No provider calls or persistent changes.
begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000000201'),('00000000-0000-4000-8000-000000000202') on conflict(id) do nothing;
-- Simulate existing minute/hour/day counters recording the SAME three calls.
insert into public.lean_ai_usage(user_id,pool,window_seconds,window_start,requests,tokens)
select '00000000-0000-4000-8000-000000000201','beta-transition-owner',seconds,to_timestamp(floor(extract(epoch from now())/seconds)*seconds),3,30 from unnest(array[60,3600,86400]) seconds;
insert into public.lean_ai_state(user_id,provider,usage_day,requests) values('00000000-0000-4000-8000-000000000201','beta-transition-owner-model',current_date,3);
set local role service_role;
do $$ begin
 if not public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000201','beta-transition-owner-model',1000,10,'[{"key":"beta-transition-owner","requestsPerMinute":10,"requestsPerHour":100,"requestsPerDay":1000,"tokensPerDay":10000}]') then raise exception 'Beta-off owner budget changed'; end if;
 if exists(select 1 from public.lean_beta_usage where user_id='00000000-0000-4000-8000-000000000201') then raise exception 'Beta-off fabricated event backfill'; end if;
 if (select requests from public.lean_ai_usage where user_id='00000000-0000-4000-8000-000000000201' and pool='beta-transition-owner' and window_seconds=60 order by window_start desc limit 1)<>4 then raise exception 'Original counter not updated'; end if;
 perform public.lean_record_ai_result('00000000-0000-4000-8000-000000000201','beta-transition-owner-model',true,0);
 if not public.lean_reserve_ai('00000000-0000-4000-8000-000000000201','beta-transition-legacy',1000) then raise exception 'Beta-off legacy delegate'; end if;
 if not public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000201','beta-transition-live',1000,10,100,30) then raise exception 'Beta-off Live delegate'; end if;
end $$;
reset role;
update public.lean_beta_members set status='disabled';
set local role service_role;
select public.lean_set_beta_member('00000000-0000-4000-8000-000000000202',true);
select public.lean_enable_beta('00000000-0000-4000-8000-000000000201');
reset role;
insert into public.lean_ai_usage(user_id,pool,window_seconds,window_start,requests,tokens)
select '00000000-0000-4000-8000-000000000201','beta-transition-shared',seconds,to_timestamp(floor(extract(epoch from now())/seconds)*seconds),3,30 from unnest(array[60,3600,86400]) seconds;
set local role service_role;
do $$ declare limits jsonb:='[{"key":"beta-transition-shared","requestsPerMinute":4,"requestsPerHour":100,"requestsPerDay":10000,"tokensPerDay":10000}]'; begin
 if not public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000201','beta-transition-new',10000,10,limits) then raise exception 'Overlapping dimensions counted more than once'; end if;
 if public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000202','beta-transition-new',10000,10,limits) then raise exception 'Historical shared minute usage ignored'; end if;
 if (select count(*) from public.lean_beta_usage where pool='pool:beta-transition-shared')<>1 then raise exception 'Fabricated historical event or partial reservation'; end if;
end $$;
reset role;
-- Age only historical minute buckets. Hour/day still contain the same three calls.
update public.lean_ai_usage set window_start=now()-interval '3 minutes' where user_id='00000000-0000-4000-8000-000000000201' and pool='beta-transition-shared' and window_seconds=60;
set local role service_role;
do $$ begin
 if not public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000202','beta-transition-new',10000,10,'[{"key":"beta-transition-shared","requestsPerMinute":4,"requestsPerHour":100,"requestsPerDay":10000,"tokensPerDay":10000}]') then raise exception 'Expired legacy minute bucket extended to fresh day'; end if;
end $$;
reset role;
select 'PASS: beta-off owner/legacy/Live delegation; same-window legacy usage included once; expiry preserved; no synthetic historical event timestamps' as result;
rollback;
