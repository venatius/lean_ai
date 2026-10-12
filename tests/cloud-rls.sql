begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into public.lean_records(id,user_id,entity_id,kind,device_id,created_at,received_at,payload) values ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','synthetic-rls','water','test-device',now(),'2000-01-01','{"ml":250}');
do $$ begin
 if (select count(*) from public.lean_records where entity_id='synthetic-rls')<>1 then raise exception 'Own revision read failed'; end if;
 if (select received_at from public.lean_records where entity_id='synthetic-rls')<'2026-01-01' then raise exception 'Server timestamp trigger failed'; end if;
 begin
 insert into public.lean_records(id,user_id,entity_id,kind,device_id,created_at,payload) values ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','synthetic-cross','water','test-device',now(),'{"ml":250}');
 raise exception 'Cross-owner insertion permitted';
 exception when insufficient_privilege then null;
 end;
 begin
 update public.lean_records set payload='{}' where entity_id='synthetic-rls';
 raise exception 'Update permitted';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ begin
 if (select count(*) from public.lean_records where entity_id='synthetic-rls')<>0 then raise exception 'Other owner revision visible'; end if;
end $$;
rollback;
