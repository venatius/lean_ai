begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000009911');
do $test$
declare u uuid:='00000000-0000-4000-8000-000000009911'; s public.lean_ai_state;
begin
if has_function_privilege('anon','public.lean_record_ai_result(uuid,text,boolean,integer)','EXECUTE') or has_function_privilege('authenticated','public.lean_record_ai_result(uuid,text,boolean,integer)','EXECUTE') then raise exception 'client RPC grant'; end if;
if not has_function_privilege('service_role','public.lean_record_ai_result(uuid,text,boolean,integer)','EXECUTE') then raise exception 'missing server grant'; end if;
perform public.lean_reserve_ai(u,'gemini',10);
perform public.lean_record_ai_result(u,'gemini',false,0);
perform public.lean_record_ai_result(u,'gemini',false,0);
perform public.lean_record_ai_result(u,'gemini',false,0);
select * into s from public.lean_ai_state where user_id=u and provider='gemini';
if s.failures<>3 or s.requests<>1 or s.cooldown_until < now()+interval '60 seconds' then raise exception 'circuit failure'; end if;
if public.lean_reserve_ai(u,'gemini',10) then raise exception 'cooling reservation allowed'; end if;
perform public.lean_record_ai_result(u,'gemini',true,0);
select * into s from public.lean_ai_state where user_id=u and provider='gemini';
if s.failures<>0 or s.requests<>1 or s.cooldown_until is not null then raise exception 'reset failure'; end if;
perform public.lean_record_ai_result(u,'gemini',false,120000);
select * into s from public.lean_ai_state where user_id=u and provider='gemini';
if s.cooldown_until < now()+interval '120 seconds' then raise exception 'retry-after failure'; end if;
perform public.lean_record_ai_result(u,'gemini',false,2147483647);
select * into s from public.lean_ai_state where user_id=u and provider='gemini';
if s.cooldown_until <> now()+interval '1 day' then raise exception 'clamp failure'; end if;
end $test$;
rollback;
