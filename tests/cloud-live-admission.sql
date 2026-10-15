begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000014');
do $$ begin
 if has_table_privilege('anon','public.lean_live_owner_lease','SELECT') or has_table_privilege('authenticated','public.lean_live_admissions','INSERT') or has_sequence_privilege('authenticated','public.lean_live_admissions_id_seq','USAGE') or has_function_privilege('authenticated','public.lean_reserve_live_admission(uuid,text,integer,integer,integer,integer)','EXECUTE') then raise exception 'Client access present'; end if;
 if not (select relrowsecurity from pg_class where oid='public.lean_live_owner_lease'::regclass) or not (select relrowsecurity from pg_class where oid='public.lean_live_admissions'::regclass) then raise exception 'RLS missing'; end if;
end $$;
set local role service_role;
do $$ begin
 if not public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000014','gemini:synthetic-live-a',20,10,20,30) then raise exception 'Initial admission rejected'; end if;
 if public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000014','gemini:synthetic-live-b',20,10,20,30) then raise exception 'Cross-model lease bypass'; end if;
 if (select count(*) from public.lean_live_admissions where user_id='00000000-0000-4000-8000-000000000014')<>1 then raise exception 'Rejected admission counted'; end if;
 update public.lean_live_owner_lease set lease_until=now()-interval '1 second' where user_id='00000000-0000-4000-8000-000000000014';
 if public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000014','gemini:synthetic-live-b',20,1,20,30) then raise exception 'Minute cap bypass'; end if;
 if public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000014','gemini:synthetic-live-b',2,10,2,30) then raise exception 'Daily safety cap bypass'; end if;
end $$;
reset role;
update public.lean_live_admissions set admitted_at=now()-interval '2 minutes' where user_id='00000000-0000-4000-8000-000000000014';
set local role service_role;
do $$ begin
 if not public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000014','gemini:synthetic-live-b',20,1,20,30) then raise exception 'Expired lease never recovers'; end if;
 begin
  perform public.lean_reserve_live_admission('00000000-0000-4000-8000-000000000014','gemini:synthetic-live-b',20,1,20,601);
  raise exception 'Invalid duration accepted';
 exception when raise_exception then
  if sqlerrm<>'Invalid Live admission configuration' then raise; end if;
 end;
end $$;
select 'PASS: service-only permissions, RLS, owner-wide lease, minute/day admission guards, expiry recovery and invalid duration' as result;
rollback;
