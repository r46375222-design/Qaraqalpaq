-- =====================================================================
-- Qaraqalpaq Tili — Part 3a: anonymous retention stats
-- Run ONCE in Supabase → SQL Editor → New query → paste → Run.
-- Safe to run again (everything is "create or replace" / "if not exists").
--
-- What is stored: one row per device per local day — a random device id
-- (made in the browser, not tied to a person), the first page of the day and
-- four counters. NO IP address, NO user agent, NO e-mail.
-- If the visitor is signed in (Part 3b), the row is also linked to the
-- account (user_id); deleting the account unlinks it (the anonymous counters stay).
--
-- Nobody can read or write the table directly: RLS is on and there are no
-- policies. The browser only calls the two functions below.
-- =====================================================================

create table if not exists public.device_days (
  device_id     uuid        not null,
  day           date        not null,
  user_id       uuid        references auth.users (id) on delete set null,
  first_page    text        not null default 'index',
  views         integer     not null default 0,
  quiz_answers  integer     not null default 0,
  sozle_games   integer     not null default 0,
  words_learned integer     not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (device_id, day)
);
create index if not exists device_days_day_idx  on public.device_days (day);
create index if not exists device_days_user_idx on public.device_days (user_id) where user_id is not null;

alter table public.device_days enable row level security;
-- no policies on purpose: anon / authenticated cannot select, insert, update or delete
revoke all on public.device_days from anon, authenticated;

-- ---------------------------------------------------------------------
-- log_day: add one batch of activity for (device, day).
--   p_kind 'view'  → also counts a page view
--   p_kind 'batch' → counters only
-- The day must be within one day of the server's date (time zones), counters
-- are clamped, the page must be one of the site's pages. A day row cannot
-- grow beyond sane limits, so a broken client cannot inflate the numbers.
-- ---------------------------------------------------------------------
create or replace function public.log_day(
  p_device_id uuid,
  p_day       date,
  p_page      text,
  p_kind      text    default 'view',
  p_quiz      integer default 0,
  p_sozle     integer default 0,
  p_learned   integer default 0
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_page text := case when p_page in ('index', 'dictionary', 'flashcards', 'quiz', 'game', 'leaderboard', '404') then p_page else 'other' end;
  v_view int  := case when p_kind = 'view' then 1 else 0 end;
  v_quiz int  := least(greatest(coalesce(p_quiz, 0), 0), 200);
  v_soz  int  := least(greatest(coalesce(p_sozle, 0), 0), 20);
  v_learn int := least(greatest(coalesce(p_learned, 0), 0), 200);
begin
  if p_device_id is null or p_day is null then return; end if;
  if p_day < current_date - 1 or p_day > current_date + 1 then return; end if;
  if v_view + v_quiz + v_soz + v_learn = 0 then return; end if;

  insert into public.device_days as d (device_id, day, user_id, first_page, views, quiz_answers, sozle_games, words_learned)
  values (p_device_id, p_day, auth.uid(), v_page, v_view, v_quiz, v_soz, v_learn)
  on conflict (device_id, day) do update set
    user_id       = coalesce(auth.uid(), d.user_id),
    views         = least(d.views + v_view, 1000),
    quiz_answers  = least(d.quiz_answers + v_quiz, 5000),
    sozle_games   = least(d.sozle_games + v_soz, 100),
    words_learned = least(d.words_learned + v_learn, 2000),
    updated_at    = now();
end;
$$;

-- ---------------------------------------------------------------------
-- public_stats: aggregates only, nothing personal.
--   devices   — unique devices ever seen
--   learners  — devices that practised at least once (quiz, Sózle or a learned word)
--   returning — devices active on 2 or more different days
--   active7   — devices active in the last 7 days
--   accounts  — registered accounts
-- ---------------------------------------------------------------------
create or replace function public.public_stats()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'devices',   (select count(distinct device_id) from public.device_days),
    'learners',  (select count(distinct device_id) from public.device_days
                   where quiz_answers + sozle_games + words_learned > 0),
    'returning', (select count(*) from (select device_id from public.device_days
                   group by device_id having count(*) >= 2) r),
    'active7',   (select count(distinct device_id) from public.device_days
                   where day >= current_date - 6),
    'accounts',  (select count(*) from auth.users)
  );
$$;

revoke all on function public.log_day(uuid, date, text, text, integer, integer, integer) from public;
revoke all on function public.public_stats() from public;
grant execute on function public.log_day(uuid, date, text, text, integer, integer, integer) to anon, authenticated;
grant execute on function public.public_stats() to anon, authenticated;
