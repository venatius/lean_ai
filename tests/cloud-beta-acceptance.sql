-- Transactional acceptance. Run only against reviewed migration; every fixture/change rolls back.
-- Synthetic UUIDs and rows only. This script does NOT invite users or call providers.
begin;
insert into auth.users(id) select ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from generate_series(101,111) n on conflict(id) do nothing;
update public.lean_beta_members set status='disabled';
set local role service_role;
do $$ declare n integer; u uuid; begin
 for n in 101..110 loop
  u:=('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
  if not public.lean_set_beta_member(u,true) then raise exception 'Valid member rejected'; end if;
 end loop;
 if public.lean_set_beta_member('00000000-0000-4000-8000-000000000111',true) then raise exception 'Eleventh member admitted'; end if;
 if not public.lean_set_beta_member('00000000-0000-4000-8000-000000000101',true) then raise exception 'Idempotent activation failed'; end if;
 begin
  insert into public.lean_beta_members(user_id,status) values('00000000-0000-4000-8000-000000000111','active');
  raise exception 'Direct DML bypassed capacity';
 exception when check_violation then null; end;
 if not public.lean_enable_beta('00000000-0000-4000-8000-000000000101') then raise exception 'Owner bootstrap failed'; end if;
end $$;
reset role;

do $$ begin
 if has_table_privilege('authenticated','public.lean_beta_members','SELECT') or has_table_privilege('anon','public.lean_beta_config','SELECT') or has_table_privilege('authenticated','public.lean_beta_usage','INSERT') or has_function_privilege('authenticated','public.lean_enable_beta(uuid)','EXECUTE') or has_function_privilege('authenticated','public.lean_set_beta_member(uuid,boolean)','EXECUTE') or has_function_privilege('authenticated','public.lean_beta_server_access(uuid)','EXECUTE') or has_sequence_privilege('authenticated','public.lean_beta_usage_id_seq','USAGE') then raise exception 'Client privileged access'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',true);
insert into public.lean_records(id,user_id,entity_id,kind,device_id,created_at,payload)
values('10000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000101','beta-test-A','profile','synthetic',now(),'{"fixture":"A"}');
insert into storage.objects(bucket_id,name) values('lean-photos','00000000-0000-4000-8000-000000000101/'||repeat('a',64));
do $$ begin
 if not (public.lean_get_beta_access()->>'active')::boolean then raise exception 'Own access unavailable'; end if;
 if public.lean_is_beta_member('00000000-0000-4000-8000-000000000102') then raise exception 'Membership oracle'; end if;
 begin
  insert into public.lean_records(id,user_id,entity_id,kind,device_id,created_at,payload) values('10000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000102','forged','profile','synthetic',now(),'{}');
  raise exception 'Cross-owner insert allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',true);
do $$ begin
 if exists(select 1 from public.lean_records where entity_id='beta-test-A') then raise exception 'Cross-owner read allowed'; end if;
 if exists(select 1 from storage.objects where bucket_id='lean-photos' and name='00000000-0000-4000-8000-000000000101/'||repeat('a',64)) then raise exception 'Cross-owner storage read allowed'; end if;
 begin
  insert into storage.objects(bucket_id,name) values('lean-photos','00000000-0000-4000-8000-000000000101/'||repeat('b',64));
  raise exception 'Cross-owner storage insert allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
select public.lean_set_beta_member('00000000-0000-4000-8000-000000000101',false);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',true);
do $$ begin
 if (public.lean_get_beta_access()->>'active')::boolean or exists(select 1 from public.lean_records where entity_id='beta-test-A') or exists(select 1 from storage.objects where name='00000000-0000-4000-8000-000000000101/'||repeat('a',64)) then raise exception 'Disabled member online access'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000111',true);
do $$ begin
 if (public.lean_get_beta_access()->>'active')::boolean then raise exception 'Nonmember access'; end if;
end $$;
reset role;
set local role service_role;
select public.lean_set_beta_member('00000000-0000-4000-8000-000000000101',true);
do $$ declare n integer; before_count bigint; limits jsonb:='[{"key":"beta-test-shared","requestsPerMinute":10,"requestsPerDay":12,"tokensPerDay":1200}]'; begin
 for n in 101..110 loop
  if not public.lean_reserve_ai_budget(('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'beta-test-model',12,100,limits) then raise exception 'Fair user share rejected %',n; end if;
 end loop;
 select count(*) into before_count from public.lean_beta_usage where pool='pool:beta-test-shared';
 if public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000101','beta-test-model',12,1,limits) then raise exception 'Owner borrowed another share'; end if;
 if (select count(*) from public.lean_beta_usage where pool='pool:beta-test-shared')<>before_count then raise exception 'Partial rejected reservation'; end if;
 if public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000111','beta-test-model',12,1,limits) then raise exception 'Nonmember reserved'; end if;
 if public.lean_reserve_ai('00000000-0000-4000-8000-000000000101','legacy-bypass',100) then raise exception 'Legacy budget bypass'; end if;
 -- Global token minute limit, with fresh identities so daily owner limit is not the deciding guard.
 if not public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000101','beta-token-A',1000,200,'[{"key":"beta-token-shared","tokensPerMinute":250}]') then raise exception 'Initial token reservation rejected'; end if;
 if public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000102','beta-token-B',1000,100,'[{"key":"beta-token-shared","tokensPerMinute":250}]') then raise exception 'Global tokens multiplied by users'; end if;
 -- Cooldown crosses owners and model aliases sharing the same pool.
 if not public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000101','beta-cool-A',1000,1,'[{"key":"beta-cool-shared","requestsPerDay":1000}]') then raise exception 'Cooldown setup failed'; end if;
 perform public.lean_record_ai_result('00000000-0000-4000-8000-000000000101','beta-cool-A',false,60000);
 if public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000000102','beta-cool-B',1000,1,'[{"key":"beta-cool-shared","requestsPerDay":1000}]') then raise exception 'Shared cooldown bypass'; end if;
end $$;
reset role;
-- Existing real Live leases must not affect the synthetic assertion; rollback restores them.
update public.lean_live_owner_lease set lease_until=now()-interval '1 second';
set local role service_role;
do $$ begin
 if not public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000101','beta-live-A',100,10,100,30) then raise exception 'Live setup failed'; end if;
 if public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000102','beta-live-B',100,10,100,30) then raise exception 'Cross-user Live concurrency bypass'; end if;
end $$;
reset role;
select 'PASS: cap10/direct DML/idempotency/bootstrap/RLS/storage/disabled/nonmember/quota fairness/global token/shared cooldown/Live concurrency; sequential SQL assertions, NOT concurrent sessions' as result;
rollback;
