-- Self-test for 03_rating.sql. Runs inside a transaction and ROLLS BACK: nothing stays in the
-- database (test words, test accounts, answers). Expected result: one row, every column = true.
begin;
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values ('00000000-0000-4000-8000-0000000000c1', 'test-c1@example.invalid', '{"username":"Íssı_rate"}', 'authenticated', 'authenticated'),
         ('00000000-0000-4000-8000-0000000000c2', 'test-c2@example.invalid', '{"username":"Test_two"}', 'authenticated', 'authenticated');
  insert into public.words (id, kk, en, ru, category) values
    ('Test::Bir', 'Bir', 'one', 'один', 'Test'), ('Test::Eki', 'Eki', 'two', 'два', 'Test'),
    ('Test::Úsh', 'Úsh', 'three', 'три', 'Test'), ('Test::Tórt', 'Tórt', 'four', 'четыре', 'Test');

  create temp table r (k text primary key, v json) on commit drop;
  select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
  insert into r select 'right',    public.submit_answer('Test::Bir', 'en', ' one ');   -- 1000 v 1000: +20, word −5
  insert into r select 'again',    public.submit_answer('Test::Bir', 'en', 'one');     -- same word in 24 h: practice
  insert into r select 'wrong',    public.submit_answer('Test::Eki', 'ru', 'три');     -- 1020 v 1000: −21, word +5
  -- 198 more rated answers in the last hour → 200 → the next one is over the hourly cap
  insert into public.rated_answers (user_id, word_id, lang, correct, rated)
    select '00000000-0000-4000-8000-0000000000c1', 'Test::Úsh', 'en', true, true from generate_series(1, 198);
  insert into r select 'capped',   public.submit_answer('Test::Tórt', 'en', 'four');

  -- streaks: c1 practised 2 days ago and yesterday was a rest day → alive; c2 missed yesterday → 0
  update public.profiles set streak = 7, streak_date = public.qq_today() - 2 where id = '00000000-0000-4000-8000-0000000000c1';
  insert into public.progress (user_id, data) values ('00000000-0000-4000-8000-0000000000c1',
    jsonb_build_object('progress', jsonb_build_object('restDays', jsonb_build_array(to_char(public.qq_today() - 1, 'YYYY-MM-DD')))))
    on conflict (user_id) do update set data = excluded.data;
  update public.profiles set streak = 4, streak_date = public.qq_today() - 2, rating = 1300, rated_count = 25
    where id = '00000000-0000-4000-8000-0000000000c2';

  select
    ((select v from r where k = 'right') ->> 'delta')::int = 20                                   as first_right_plus_20,
    ((select v from r where k = 'right') ->> 'provisional')::boolean                              as provisional_under_20,
    ((select v from r where k = 'again') ->> 'rated')::boolean = false
      and (select v from r where k = 'again') ->> 'reason' = 'cooldown'
      and ((select v from r where k = 'again') ->> 'delta')::int = 0                              as same_word_24h_is_practice,
    ((select v from r where k = 'again') ->> 'correct')::boolean                                  as practice_still_checked,
    ((select v from r where k = 'wrong') ->> 'correct')::boolean = false
      and ((select v from r where k = 'wrong') ->> 'delta')::int = -21                            as wrong_minus_21,
    (select rating from public.words where id = 'Test::Bir') = 995                                as word_lost_5,
    (select rating from public.words where id = 'Test::Eki') = 1005                               as word_won_5,
    (select v from r where k = 'capped') ->> 'reason' = 'hourly_cap'                              as hourly_cap_200,
    (select rating = 999 and rated_count = 2 from public.profiles where id = '00000000-0000-4000-8000-0000000000c1') as player_999_after_2,
    (select count(*) = 1 from public.rated_answers where user_id = '00000000-0000-4000-8000-0000000000c1' and word_id = 'Test::Bir' and not rated) as practice_row_stored,
    public.live_streak('00000000-0000-4000-8000-0000000000c1') = 7                                 as rest_day_keeps_streak,
    public.live_streak('00000000-0000-4000-8000-0000000000c2') = 0                                 as missed_day_breaks_it,
    (select place < (select place from public.leaderboard(50) where username = 'Íssı_rate')
       from public.leaderboard(50) where username = 'Test_two')                                    as leaderboard_order,
    (select is_me and provisional from public.leaderboard(50) where username = 'Íssı_rate')        as own_row_marked,
    (select streak = 7 from public.leaderboard(50) where username = 'Íssı_rate')                   as leaderboard_live_streak,
    (select points = 199 from public.leaderboard_week(50) where username = 'Íssı_rate')            as week_counts_right_rated,
    (select bool_and(not (row_to_json(l)::jsonb ?| array['email', 'id', 'user_id'])) from public.leaderboard(50) l) as no_email_no_id,
    (public.my_profile() ->> 'live_streak')::int = 7                                               as my_profile_live_streak,
    (public.my_rank() ->> 'place')::int = (select place from public.leaderboard(100) where username = 'Íssı_rate')
      and (public.my_rank() ->> 'players')::int >= 2 and (public.my_rank() ->> 'provisional')::boolean as my_rank_place,
    (public.my_rank() ->> 'week_points')::int = 199
      and (public.my_rank() ->> 'week_place')::int = (select place from public.leaderboard_week(100) where username = 'Íssı_rate') as my_rank_week,
    (public.my_rank() ->> 'place')::int = (public.my_profile() ->> 'place')::int                   as rank_matches_profile,
    (public.my_rank() ->> 'accuracy')::int = 100                                                as my_accuracy_199_of_200_rounds_100,
    (select week_change = -1 from public.leaderboard(100) where username = 'Íssı_rate')           as week_change_plus20_minus21,
    (select week_change = -1 and points = 199 from public.leaderboard_week(100) where username = 'Íssı_rate') as week_board_change;
rollback;

-- Also expected (run separately, each must FAIL):
--   select public.submit_answer('Test::Bir', 'en', 'one');            -- without a signed-in user: not_signed_in
--   (signed in) select public.submit_answer('No::Such', 'en', 'x');   -- unknown_word
--   (as the browser) insert into public.words ... / update public.profiles set rating = 3000 ... -- permission denied
