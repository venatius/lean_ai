begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000009912');
do $test$
declare u uuid:='00000000-0000-4000-8000-000000009912'; q jsonb:='[{"key":"groq-shared","requestsPerMinute":2,"tokensPerMinute":100,"requestsPerDay":10,"tokensPerDay":1000}]'; before_tokens bigint; n integer;
begin
if has_function_privilege('anon','public.lean_reserve_ai_budget(uuid,text,integer,integer,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.lean_reserve_ai_budget(uuid,text,integer,integer,jsonb)','EXECUTE') then raise exception 'client grant'; end if;
if not has_function_privilege('service_role','public.lean_reserve_ai_budget(uuid,text,integer,integer,jsonb)','EXECUTE') then raise exception 'server grant missing'; end if;
if not public.lean_reserve_ai_budget(u,'groq:model-a',10,40,q) then raise exception 'first denied'; end if;
if not public.lean_reserve_ai_budget(u,'groq:model-b',10,40,q) then raise exception 'second denied'; end if;
select sum(tokens) into before_tokens from public.lean_ai_usage where user_id=u;
if public.lean_reserve_ai_budget(u,'groq:model-a',10,1,q) then raise exception 'shared RPM bypass'; end if;
if (select sum(tokens) from public.lean_ai_usage where user_id=u)<>before_tokens then raise exception 'refusal changed tokens'; end if;
if (select requests from public.lean_ai_state where user_id=u and provider='groq:model-a')<>1 then raise exception 'refusal changed model count'; end if;
if not public.lean_reserve_ai_budget(u,'gemini:a',2,0,'[{"key":"gemini-a","requestsPerMinute":5}]') then raise exception 'daily first denied'; end if;
if public.lean_reserve_ai_budget(u,'gemini:a',2,0,'[{"key":"gemini-a","requestsPerMinute":5}]') then raise exception 'daily threshold bypass'; end if;
if not public.lean_reserve_ai_budget(u,'gemini:b',2,0,'[{"key":"gemini-b","requestsPerMinute":5}]') then raise exception 'model isolation failure'; end if;
if not public.lean_reserve_ai_budget(u,'token:a',10,90,'[{"key":"token-pool","tokensPerMinute":100}]') then raise exception 'token first denied'; end if;
if public.lean_reserve_ai_budget(u,'token:b',10,11,'[{"key":"token-pool","tokensPerMinute":100}]') then raise exception 'token cap bypass'; end if;
if not public.lean_reserve_ai_budget(u,'usda:a',10000,0,'[{"key":"usda-hour","requestsPerHour":1}]') then raise exception 'hour first denied'; end if;
if public.lean_reserve_ai_budget(u,'usda:a',10000,0,'[{"key":"usda-hour","requestsPerHour":1}]') then raise exception 'hour cap bypass'; end if;
begin perform public.lean_reserve_ai_budget(u,'invalid',null,0,'[]'); raise exception 'null config accepted'; exception when raise_exception then if SQLERRM<>'Invalid quota configuration' then raise; end if; end;
begin perform public.lean_reserve_ai_budget(u,'invalid',10,0,'[{"key":"empty"}]'); raise exception 'empty limits accepted'; exception when raise_exception then if SQLERRM<>'Invalid quota limits' then raise; end if; end;
end $test$;
set local role authenticated;
do $deny$
begin
begin perform public.lean_reserve_ai_budget('00000000-0000-4000-8000-000000009912','x',20,1,'[]'); raise exception 'authenticated execution allowed'; exception when insufficient_privilege then null; end;
end $deny$;
reset role;
rollback;
