alter table public.lean_records drop constraint lean_records_kind_check;
alter table public.lean_records add constraint lean_records_kind_check check (kind in ('profile','equipment','plan','set','food','weight','water','readiness','settings','workout','cardio','exercise','saved_meal','photo','correction','chat','product'));
