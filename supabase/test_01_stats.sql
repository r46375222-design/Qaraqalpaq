-- Self-test for 01_stats.sql. Runs inside a transaction and ROLLS BACK:
-- nothing stays in the database. Expected result: one row, ok = true.
begin;
  select public.log_day('00000000-0000-4000-8000-000000000001', current_date, 'index', 'view');
  select public.log_day('00000000-0000-4000-8000-000000000001', current_date, 'quiz', 'batch', 3, 0, 1);
  select public.log_day('00000000-0000-4000-8000-000000000001', current_date - 1, 'game', 'batch', 0, 1, 0);
  select public.log_day('00000000-0000-4000-8000-000000000001', current_date - 5, 'index', 'view');   -- too old: ignored
  select public.log_day('00000000-0000-4000-8000-000000000001', current_date, 'index', 'batch', 99999); -- clamped to 200
  select
    (select count(*) from public.device_days where device_id = '00000000-0000-4000-8000-000000000001') = 2
    and (select views + quiz_answers + words_learned from public.device_days
         where device_id = '00000000-0000-4000-8000-000000000001' and day = current_date) = 1 + 203 + 1
    and (select first_page from public.device_days
         where device_id = '00000000-0000-4000-8000-000000000001' and day = current_date) = 'index'
    and (public.public_stats() ->> 'returning')::int >= 1
    as ok;
rollback;
