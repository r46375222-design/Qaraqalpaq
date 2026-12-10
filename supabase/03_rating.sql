-- =====================================================================
-- Qaraqalpaq Tili — Part 4: Elo rating (the word is the opponent) + leaderboard
-- Run ONCE in Supabase → SQL Editor → New query → paste → Run, AFTER 02_accounts.sql.
-- Then run 03b_words.sql (made by supabase/tools/words_sql.py from public/data/words.json) to fill
-- the words. Then test_03_rating.sql (it rolls back; expected: one row, every column = true).
-- Safe to run again.
--
-- Like lichess puzzles: every WORD has a rating, the learner plays against it.
--   E = 1 / (1 + 10^((R_word − R_player) / 400)),  S = 1 (right) or 0 (wrong)
--   player: K = 40 for the first 20 rated answers (shown with "?"), then 20
--   word:   K = 10, scored from its side (1 − S against 1 − E)
--   both change in ONE transaction, inside submit_answer() — the server checks the answer.
-- Anti-farming: one word gives rating to one player at most once per 24 h (later answers are
-- plain practice: stored, rated = false); at most 200 rated answers per hour; at most 600 stored
-- answers per hour per player (beyond that nothing is written).
-- The browser can WRITE nothing here directly: no insert / update / delete grants; it only calls
-- submit_answer() and reads the leaderboards through functions that return name, rating, answer
-- count and live streak — never an e-mail or a user id.
-- =====================================================================

-- ---------- the words (the opponents) ----------
create table if not exists public.words (
  id          text        primary key,                 -- = wordId() in app.js = "category::kk"
  kk          text        not null,
  en          text        not null,
  ru          text        not null,
  category    text        not null,
  rating      integer     not null default 1000,
  answers     integer     not null default 0,          -- rated answers against this word
  active      boolean     not null default true,       -- false = gone from words.json (history keeps it)
  updated_at  timestamptz not null default now()
);
alter table public.words enable row level security;
revoke all on public.words from anon, authenticated;
grant select on public.words to anon, authenticated;   -- public data anyway (it is words.json + a number)
drop policy if exists "words: everyone reads" on public.words;
create policy "words: everyone reads" on public.words for select to anon, authenticated using (true);

-- ---------- every answer a signed-in learner gives in the quiz ----------
create table if not exists public.rated_answers (
  id            bigint      generated always as identity primary key,
  user_id       uuid        not null references auth.users (id) on delete cascade,
  word_id       text        not null references public.words (id) on update cascade,
  lang          text        not null check (lang in ('en', 'ru')),
  correct       boolean     not null,
  rated         boolean     not null,                  -- false = plain practice (24 h cooldown / hourly cap)
  delta         integer     not null default 0,        -- the player's rating change
  player_before integer,
  word_before   integer,
  created_at    timestamptz not null default now()
);
create index if not exists rated_answers_user_word on public.rated_answers (user_id, word_id, created_at desc);
create index if not exists rated_answers_user_time on public.rated_answers (user_id, created_at desc);
create index if not exists rated_answers_week on public.rated_answers (created_at) where rated and correct;
alter table public.rated_answers enable row level security;
revoke all on public.rated_answers from anon, authenticated;
grant select on public.rated_answers to authenticated;
drop policy if exists "own answers: read" on public.rated_answers;
create policy "own answers: read" on public.rated_answers for select to authenticated using (user_id = auth.uid());

-- ---------- "today" and "this week" on the site's clock (Nukus = Asia/Tashkent) ----------
create or replace function public.qq_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Tashkent')::date; $$;
create or replace function public.qq_week_start() returns timestamptz
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';   -- Monday 00:00
$$;

-- ---------- the LIVE streak (for the leaderboard flame) ----------
-- profiles.streak_date is the last practice day. A streak stays alive through ONE free rest day a
-- week (app.js "REST DAYS"), so a 2-day-old date can still be a live streak: alive when the last
-- practice was today or yesterday, or the day before yesterday when yesterday is one of the rest
-- days in the saved progress. Otherwise 0. (Dates are the learner's local days; the server
-- compares with Tashkent's — off by one at most for someone far away, never more.)
create or replace function public.live_streak(p_uid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case
    when p.streak_date is null then 0
    when p.streak_date >= public.qq_today() - 1 then p.streak
    when p.streak_date = public.qq_today() - 2
     and coalesce(g.data #> '{progress,restDays}', '[]'::jsonb) ? to_char(public.qq_today() - 1, 'YYYY-MM-DD') then p.streak
    else 0 end
  from public.profiles p left join public.progress g on g.user_id = p.id
  where p.id = p_uid;
$$;

-- ---------- one quiz answer ----------
-- p_chosen = the text of the option the learner picked (exactly as the quiz shows it: the word's
-- "en" or "ru" from words.json). Returns what the quiz needs to show "+12" / "−8".
create or replace function public.submit_answer(p_word_id text, p_lang text, p_chosen text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  w public.words%rowtype;
  p public.profiles%rowtype;
  v_correct boolean;
  v_rated boolean;
  v_reason text := null;
  v_e float8; v_s float8;
  v_kp int; v_dp int := 0; v_dw int := 0;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if p_lang not in ('en', 'ru') then raise exception 'bad_lang'; end if;
  if p_chosen is null or length(p_chosen) > 300 then raise exception 'bad_answer'; end if;

  -- one learner's answers run one after another (the profile row is the lock)
  select * into p from public.profiles where id = v_uid for update;
  if not found then raise exception 'no_profile'; end if;

  -- flood guard: past 600 stored answers in an hour nothing is written at all
  if (select count(*) from public.rated_answers where user_id = v_uid and created_at > now() - interval '1 hour') >= 600 then
    return json_build_object('correct', null, 'rated', false, 'reason', 'too_many', 'delta', 0,
                             'rating', p.rating, 'rated_count', p.rated_count, 'provisional', p.rated_count < 20);
  end if;

  select * into w from public.words where id = p_word_id and active for update;
  if not found then raise exception 'unknown_word'; end if;

  v_correct := btrim(p_chosen) = btrim(case p_lang when 'en' then w.en else w.ru end);

  if exists (select 1 from public.rated_answers
             where user_id = v_uid and word_id = w.id and rated and created_at > now() - interval '24 hours') then
    v_reason := 'cooldown';
  elsif (select count(*) from public.rated_answers
         where user_id = v_uid and rated and created_at > now() - interval '1 hour') >= 200 then
    v_reason := 'hourly_cap';
  end if;
  v_rated := v_reason is null;

  if v_rated then
    v_e  := 1.0 / (1.0 + power(10.0, (w.rating - p.rating) / 400.0));
    v_s  := case when v_correct then 1.0 else 0.0 end;
    v_kp := case when p.rated_count < 20 then 40 else 20 end;
    v_dp := round(v_kp * (v_s - v_e));
    v_dw := round(10 * ((1.0 - v_s) - (1.0 - v_e)));
    update public.profiles set rating = greatest(100, rating + v_dp), rated_count = rated_count + 1, updated_at = now()
      where id = v_uid;
    update public.words set rating = greatest(100, rating + v_dw), answers = answers + 1, updated_at = now()
      where id = w.id;
  end if;

  insert into public.rated_answers (user_id, word_id, lang, correct, rated, delta, player_before, word_before)
  values (v_uid, w.id, p_lang, v_correct, v_rated, v_dp, p.rating, w.rating);

  return json_build_object(
    'correct', v_correct, 'rated', v_rated, 'reason', v_reason, 'delta', v_dp,
    'rating', case when v_rated then greatest(100, p.rating + v_dp) else p.rating end,
    'rated_count', p.rated_count + case when v_rated then 1 else 0 end,
    'provisional', p.rated_count + case when v_rated then 1 else 0 end < 20);
end;
$$;

-- ---------- leaderboards (guests may look; nobody sees an e-mail or an id) ----------
-- week_change = my rating change this week (sum of the deltas of my rated answers since Monday 00:00
-- Tashkent) — the "+46 this week" column (NEXT_MESSAGE_9). Ties: equal rating = equal place.
-- (drop first: the column list changed, and "create or replace" cannot change a function's columns)
drop function if exists public.leaderboard(int);
drop function if exists public.leaderboard_week(int);

-- Tab "Rating": everybody with >= 1 rated answer, best first; the top p_limit rows plus the
-- caller's own row when it is outside them (is_me = true).
create or replace function public.leaderboard(p_limit int default 50)
returns table (place bigint, username text, rating int, rated_count int, provisional boolean, streak int, week_change bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select p.id, p.username, p.rating, p.rated_count,
           rank() over (order by p.rating desc) as place
    from public.profiles p where p.rated_count > 0
  ), wk as (
    select a.user_id, sum(a.delta) as change from public.rated_answers a
    where a.rated and a.created_at >= public.qq_week_start() group by a.user_id
  )
  select r.place, r.username, r.rating, r.rated_count, r.rated_count < 20, public.live_streak(r.id),
         coalesce(w.change, 0), r.id = auth.uid()
  from ranked r left join wk w on w.user_id = r.id
  where r.place <= least(greatest(coalesce(p_limit, 50), 1), 100) or r.id = auth.uid()
  order by r.place, r.username;
$$;

-- Tab "This week": correct RATED answers since Monday 00:00 Tashkent time (so a newcomer can be on top)
create or replace function public.leaderboard_week(p_limit int default 50)
returns table (place bigint, username text, points bigint, rating int, rated_count int, provisional boolean, streak int, week_change bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with pts as (
    select a.user_id, count(*) filter (where a.correct) as points, sum(a.delta) as change from public.rated_answers a
    where a.rated and a.created_at >= public.qq_week_start()
    group by a.user_id
  ), ranked as (
    select x.user_id, p.username, x.points, x.change, p.rating, p.rated_count, rank() over (order by x.points desc) as place
    from pts x join public.profiles p on p.id = x.user_id
    where x.points > 0
  )
  select r.place, r.username, r.points, r.rating, r.rated_count, r.rated_count < 20, public.live_streak(r.user_id),
         coalesce(r.change, 0), r.user_id = auth.uid()
  from ranked r
  where r.place <= least(greatest(coalesce(p_limit, 50), 1), 100) or r.user_id = auth.uid()
  order by r.place, r.username;
$$;

-- my_profile() (02_accounts.sql) gains the live streak + my place, for the profile pop-up
create or replace function public.my_profile() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('username', p.username, 'rating', p.rating, 'rated_count', p.rated_count,
                           'streak', p.streak, 'streak_date', p.streak_date, 'live_streak', public.live_streak(p.id),
                           'place', (select count(*) + 1 from public.profiles q where q.rated_count > 0
                                     and q.rating > p.rating))
  from public.profiles p where p.id = auth.uid();
$$;

-- my place, for the profile page (D4) and the leaderboard's "my row" (NEXT_MESSAGE_8): the same order
-- as leaderboard() (rating; equal rating = equal place) and leaderboard_week() (correct rated answers this week).
-- place / week_place = null while I have no rated answer / no point this week.
create or replace function public.my_rank() returns json
language sql stable security definer set search_path = '' as $$
  with me as (select id, rating, rated_count from public.profiles where id = auth.uid()),
  wk as (select a.user_id, count(*) as points from public.rated_answers a
         where a.rated and a.correct and a.created_at >= public.qq_week_start() group by a.user_id)
  select json_build_object(
    'place', case when me.rated_count > 0 then
               (select count(*) + 1 from public.profiles q where q.rated_count > 0
                  and q.rating > me.rating) end,
    'players', (select count(*) from public.profiles q where q.rated_count > 0),
    'rating', me.rating, 'rated_count', me.rated_count, 'provisional', me.rated_count < 20,
    'accuracy', (select round(100.0 * count(*) filter (where a.correct) / nullif(count(*), 0))::int
                 from public.rated_answers a where a.user_id = me.id and a.rated),
    'week_points', coalesce((select points from wk where wk.user_id = me.id), 0),
    'week_place', case when exists (select 1 from wk where wk.user_id = me.id) then
                    (select count(*) + 1 from wk where wk.points > (select w2.points from wk w2 where w2.user_id = me.id)) end,
    'week_players', (select count(*) from wk))
  from me;
$$;

revoke all on function public.qq_today(), public.qq_week_start(), public.live_streak(uuid),
  public.submit_answer(text, text, text), public.leaderboard(int), public.leaderboard_week(int), public.my_profile(), public.my_rank() from public;
grant execute on function public.qq_today(), public.qq_week_start() to anon, authenticated;
grant execute on function public.submit_answer(text, text, text), public.my_profile(), public.my_rank() to authenticated;
grant execute on function public.leaderboard(int), public.leaderboard_week(int) to anon, authenticated;
-- live_streak() is only called inside the functions above (security definer), never by the browser
