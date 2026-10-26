-- Lean v1. Immutable revisions; clients cannot update or destroy history.
create table if not exists public.lean_records (
 id uuid primary key, user_id uuid not null references auth.users(id),
 entity_id text not null, kind text not null check (kind in ('profile','equipment','plan','set','food','weight','water','readiness','settings','workout','cardio','exercise','saved_meal','photo','correction','chat')),
 device_id text not null, created_at timestamptz not null,
 received_at timestamptz not null default now(), base_id uuid,
 payload jsonb not null, deleted boolean not null default false,
 check (octet_length(payload::text) <= 1048576)
);
create index if not exists lean_records_owner_received on public.lean_records(user_id,received_at,id);
create index if not exists lean_records_entity on public.lean_records(user_id,kind,entity_id);
alter table public.lean_records enable row level security;
create policy "Read own revisions" on public.lean_records for select to authenticated using ((select auth.uid())=user_id);
create policy "Append own revisions" on public.lean_records for insert to authenticated with check ((select auth.uid())=user_id);
revoke all on public.lean_records from anon,authenticated;
grant select,insert on public.lean_records to authenticated;
grant select,insert on public.lean_records to service_role;
-- Arrival time is assigned by the server even if a client supplies a value.
create or replace function public.lean_set_received_at()
returns trigger language plpgsql security invoker set search_path=public as $$
begin
 new.received_at = clock_timestamp();
 return new;
end; $$;
revoke all on function public.lean_set_received_at() from public,anon,authenticated;
create trigger lean_records_received_at before insert on public.lean_records
for each row execute function public.lean_set_received_at();
create table if not exists public.lean_ai_state (
 user_id uuid not null references auth.users(id), provider text not null,
 usage_day date not null default current_date, requests integer not null default 0,
 failures integer not null default 0, cooldown_until timestamptz,
 primary key(user_id,provider,usage_day)
);
alter table public.lean_ai_state enable row level security;
revoke all on public.lean_ai_state from anon,authenticated;
create table if not exists public.lean_ai_cache (
 user_id uuid not null references auth.users(id), cache_key text not null,
 result jsonb not null, model text not null, provider text not null,
 created_at timestamptz not null default now(), primary key(user_id,cache_key)
);
alter table public.lean_ai_cache enable row level security;
revoke all on public.lean_ai_cache from anon,authenticated;
grant select,insert,update,delete on public.lean_ai_state,public.lean_ai_cache to service_role;
-- Server-only atomic quota reservation: callers cannot reset their own usage.
create or replace function public.lean_reserve_ai(p_user uuid,p_provider text,p_cap integer)
returns boolean language plpgsql security invoker set search_path=public as $$
declare reserved integer;
begin
 insert into lean_ai_state(user_id,provider,usage_day,requests) values(p_user,p_provider,current_date,0) on conflict do nothing;
 update lean_ai_state set requests=requests+1 where user_id=p_user and provider=p_provider and usage_day=current_date
 and requests < greatest(0,floor(p_cap*0.9)) and (cooldown_until is null or cooldown_until<=now()) returning requests into reserved;
 return reserved is not null;
end; $$;
revoke all on function public.lean_reserve_ai(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.lean_reserve_ai(uuid,text,integer) to service_role;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='lean_records') then
  alter publication supabase_realtime add table public.lean_records;
 end if;
end $$;

-- Applied additive contract amendment, 2026-10-12.
alter table public.lean_records drop constraint lean_records_kind_check;
alter table public.lean_records add constraint lean_records_kind_check check (kind in ('profile','equipment','plan','set','food','weight','water','readiness','settings','workout','cardio','exercise','saved_meal','photo','correction','chat','product'));

