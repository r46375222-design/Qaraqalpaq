-- =====================================================================
-- Qaraqalpaq Tili — retention metrics for Musa
-- Supabase → SQL Editor → paste ONE block → select it → Run.
-- Read-only: none of these queries change anything.
-- "Device" = one browser on one phone / computer (a random id in localStorage).
-- Days are the visitor's local calendar days.
-- =====================================================================

-- 1. Everything in one line
select * from json_to_record(public.public_stats())
  as s(devices int, learners int, returning int, active7 int, accounts int);

-- 2. Total devices, and how many practised at least once
select count(distinct device_id) as devices,
       count(distinct device_id) filter (where quiz_answers + sozle_games + words_learned > 0) as learners
from public.device_days;

-- 3. Returning devices (active on 2+ different days), and the share
with d as (select device_id, count(*) as days from public.device_days group by device_id)
select count(*) as devices,
       count(*) filter (where days >= 2) as returning,
       round(100.0 * count(*) filter (where days >= 2) / nullif(count(*), 0), 1) as returning_pct
from d;

-- 4. D1 / D7 retention by cohort (cohort = the device's first day)
--    d1 = came back exactly the next day; d7 = came back on any day 7–13 days later
--    (a cohort younger than that shows NULL — it cannot be measured yet)
with first as (
  select device_id, min(day) as cohort from public.device_days group by device_id
)
select f.cohort,
       count(*) as new_devices,
       case when f.cohort + 1 <= current_date then
         round(100.0 * count(*) filter (where exists (select 1 from public.device_days x
           where x.device_id = f.device_id and x.day = f.cohort + 1)) / count(*), 1) end as d1_pct,
       case when f.cohort + 13 <= current_date then
         round(100.0 * count(*) filter (where exists (select 1 from public.device_days x
           where x.device_id = f.device_id and x.day between f.cohort + 7 and f.cohort + 13)) / count(*), 1) end as d7_pct
from first f
group by f.cohort
order by f.cohort desc;

-- 5. Active devices per day, last 30 days (+ how many were new that day)
with first as (select device_id, min(day) as cohort from public.device_days group by device_id)
select d.day,
       count(*) as active_devices,
       count(*) filter (where f.cohort = d.day) as new_devices,
       sum(d.views) as page_views,
       sum(d.quiz_answers) as quiz_answers,
       sum(d.sozle_games) as sozle_games,
       sum(d.words_learned) as words_learned
from public.device_days d join first f using (device_id)
where d.day >= current_date - 29
group by d.day
order by d.day desc;

-- 6. Registrations per day
select created_at::date as day, count(*) as new_accounts
from auth.users
group by 1
order by 1 desc;

-- 7. Rated answers per day (works after Part 4 creates public.rated_answers)
-- select created_at::date as day, count(*) as answers, count(*) filter (where correct) as correct,
--        count(distinct user_id) as players
-- from public.rated_answers group by 1 order by 1 desc;

-- 8. Sózle games per day, and how many devices played
select day, sum(sozle_games) as games, count(*) filter (where sozle_games > 0) as players
from public.device_days
where sozle_games > 0
group by day
order by day desc;

-- 9. Which page people land on first each day (last 30 days)
select first_page, count(*) as device_days
from public.device_days
where day >= current_date - 29
group by 1
order by 2 desc;
