begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
insert into storage.objects(bucket_id,name) values ('lean-photos','00000000-0000-4000-8000-000000000001/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
do $$ begin
 if (select count(*) from storage.objects where name='00000000-0000-4000-8000-000000000001/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')<>1 then raise exception 'Owner storage read failed'; end if;
 begin
 insert into storage.objects(bucket_id,name) values ('lean-photos','00000000-0000-4000-8000-000000000002/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
 raise exception 'Cross-owner storage insert permitted'; exception when insufficient_privilege then null; end;
end $$;
do $$ declare touched integer; begin
 update storage.objects set metadata='{}' where name='00000000-0000-4000-8000-000000000001/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
 get diagnostics touched=row_count;
 if touched<>0 then raise exception 'Storage mutation permitted'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ begin
 if (select count(*) from storage.objects where name='00000000-0000-4000-8000-000000000001/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')<>0 then raise exception 'Cross-owner photo metadata visible'; end if;
end $$;
rollback;
