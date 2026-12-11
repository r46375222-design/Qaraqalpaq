-- =====================================================================
-- Qaraqalpaq Tili — Part 4b: Duel (1 on 1), mode "Words"
-- Run ONCE in Supabase → SQL Editor → New query → paste → Run, AFTER 03_rating.sql + 03b_words.sql
-- (the duel takes its words from public.words). Then test_04_duel.sql (rolls back; expected: one
-- row, every column = true). Safe to run again.
--
-- How a duel goes
--   create  → a 10-word duel + a share link (?d=<code>); the creator is seat 1.
--   join    → whoever opens the link first and gives a nickname is seat 2.
--   LIVE    → both on the page, seat 1 presses Start: 10 rounds; the same word + the same 4 options
--             for both; the FIRST correct answer wins the round, a wrong answer is out of that round;
--             15 s per round, 2.5 s pause, a 3 s countdown before round 1. The SERVER decides who was
--             first: answers are taken one at a time under a row lock and timed with clock_timestamp()
--             — client clocks are never used.
--   ASYNC   → the friend is not online: each player plays the same 10 words alone (15 s per word,
--             timed from the moment the server served it); result = right answers, tie → less time.
--             The link keeps working for 14 days, so it never "goes dead" before the friend plays.
--   done    → result + the 10 words with their translations; Rematch = a new duel, same two players.
-- Identity: guests play with a nickname; every seat gets a random TOKEN (returned once, kept by the
-- browser; only its sha256 is stored). Signed-in players are also linked to their account (their
-- name is their username) and see their duels in the profile (my_duels). No Elo change.
-- Realtime: the functions broadcast a small "something changed" ping on the public channel
-- "duel:<code>" (realtime.send); the page then reads the truth with duel_state(). A broadcast is
-- NEVER trusted for scores (anyone with the link could send one). "Is my friend here?" = Realtime
-- presence on the same channel (browser-side, nothing stored).
-- The browser can read / write NO duel table directly — only these functions.
-- Limits: a signed-in player creates <= 20 duels an hour; all duels together <= 500 an hour (a
-- circuit breaker against guest spam — no IP addresses are used); one answer per seat per round
-- (primary key); state polling is cheap (one duel row).
-- Cleanup: duel_cleanup() deletes duels 90 days after creation (never-played ones after 30 days);
-- it runs a little on every duel_create, and can be scheduled with pg_cron (see the end).
-- =====================================================================

create table if not exists public.duels (
  id          uuid        primary key default gen_random_uuid(),
  code        text        not null unique check (code ~ '^[a-km-np-z2-9]{10}$'),
  mode        text        not null default 'words' check (mode = 'words'),   -- "Numbers" only after Musa's OK
  lang        text        not null check (lang in ('en', 'ru')),
  category    text,                                                         -- null = all topics
  status      text        not null default 'waiting' check (status in ('waiting', 'live', 'async', 'done', 'expired')),
  rounds      jsonb       not null,       -- [{ "w": word id, "kk": word, "opts": [4 texts] }] — what players may see
  answer_key  smallint[]  not null,       -- the right option (0–3) per round: sent only after a round is closed
  created_by  uuid        references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz,
  expires_at  timestamptz not null default now() + interval '14 days'
);
create index if not exists duels_created on public.duels (created_at);

create table if not exists public.duel_players (
  duel_id     uuid        not null references public.duels (id) on delete cascade,
  seat        smallint    not null check (seat in (1, 2)),
  user_id     uuid        references auth.users (id) on delete set null,
  nickname    text        not null,
  token_hash  text        not null,
  async_round smallint    not null default 0,       -- the last async round this seat finished
  finished_at timestamptz,                           -- async: all 10 answered
  joined_at   timestamptz not null default now(),
  primary key (duel_id, seat)
);
create index if not exists duel_players_user on public.duel_players (user_id) where user_id is not null;

create table if not exists public.duel_rounds (      -- LIVE rounds only
  duel_id   uuid        not null references public.duels (id) on delete cascade,
  n         smallint    not null check (n between 1 and 10),
  starts_at timestamptz not null,
  ends_at   timestamptz not null,
  closed_at timestamptz,
  winner    smallint,                                -- null = nobody (both wrong / time out)
  primary key (duel_id, n)
);

create table if not exists public.duel_answers (
  duel_id     uuid        not null references public.duels (id) on delete cascade,
  seat        smallint    not null,
  n           smallint    not null check (n between 1 and 10),
  kind        text        not null check (kind in ('live', 'async')),
  choice      smallint    check (choice between 0 and 3),
  correct     boolean,
  served_at   timestamptz,                           -- async: when the server showed the word
  answered_at timestamptz,
  ms          integer,
  primary key (duel_id, seat, n, kind)
);

alter table public.duels enable row level security;
alter table public.duel_players enable row level security;
alter table public.duel_rounds enable row level security;
alter table public.duel_answers enable row level security;
revoke all on public.duels, public.duel_players, public.duel_rounds, public.duel_answers from anon, authenticated;
-- (no policies on purpose: nobody reads these tables directly; the functions below are the only door)

-- ---------- small helpers (not callable from the browser) ----------
create or replace function public.duel_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

create or replace function public.duel_nick_ok(p text) returns boolean
language sql immutable set search_path = '' as $$
  select btrim(p) ~ '^[A-Za-zÁáǴǵÍıŃńÓóÚúА-Яа-яЁё0-9_ ]{2,20}$';
$$;

-- the ping on "duel:<code>"; a duel works without Realtime too (the page polls duel_state)
create or replace function public.duel_ping(p_code text, p_event text, p_extra jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(p_extra || jsonb_build_object('at', clock_timestamp()), p_event, 'duel:' || p_code, false);
exception when others then null;
end;
$$;

-- a new duel row with 10 words: distinct meanings among the 4 options, shuffled; returns its id
-- app.js foldKey(): lower case, á ǵ ı ń ó ú í → plain letters, punctuation → space (for the loanword filter below)
create or replace function public.qq_fold(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(lower(coalesce(p, '')), 'áǵıńóúí', 'aginoui'), '[^[:alnum:]]+', ' ', 'g'));
$$;

create or replace function public.duel_new(p_lang text, p_category text, p_by uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_code text; v_id uuid; v_b bytea; i int;
  v_rounds jsonb := '[]'::jsonb; v_key smallint[] := '{}';
  w record; v_right text; v_opts text[];
  abc constant text := 'abcdefghijkmnpqrstuvwxyz23456789';
begin
  if p_lang not in ('en', 'ru') then raise exception 'bad_lang'; end if;
  for w in select id, kk, en, ru from public.words
           where active and (p_category is null or category = p_category) and length(kk) <= 24
             -- never a loanword that answers itself ("Supermarket" = "Supermarket"; app.js isGiveaway, NEXT_MESSAGE_16)
             and not exists (select 1 from regexp_split_to_table(en || '/' || regexp_replace(en, '\([^)]*\)', ' ', 'g') || '/' || ru, '[/,;]') t(part)
                             where public.qq_fold(t.part) = public.qq_fold(kk))
           order by random() limit 10 loop
    v_right := case p_lang when 'en' then w.en else w.ru end;
    select array_agg(m order by random()) into v_opts from (
      select m from (select distinct case p_lang when 'en' then en else ru end as m from public.words
                     where active and id <> w.id) d
      where m <> v_right order by random() limit 3) x;
    v_opts := array(select o from unnest(v_opts || v_right) o order by random());
    v_rounds := v_rounds || jsonb_build_object('w', w.id, 'kk', w.kk, 'opts', to_jsonb(v_opts));
    v_key := v_key || (array_position(v_opts, v_right) - 1)::smallint;
  end loop;
  if jsonb_array_length(v_rounds) < 10 then raise exception 'too_few_words'; end if;
  loop
    v_b := extensions.gen_random_bytes(10); v_code := '';
    for i in 0..9 loop v_code := v_code || substr(abc, (get_byte(v_b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from public.duels where code = v_code);
  end loop;
  insert into public.duels (code, lang, category, rounds, answer_key, created_by)
  values (v_code, p_lang, p_category, v_rounds, v_key, p_by) returning id into v_id;
  return v_id;
end;
$$;

-- who is calling: the duel + the seat whose token this is (null seat = a visitor with the link)
create or replace function public.duel_seat(p_code text, p_token text) returns smallint
language sql stable security definer set search_path = '' as $$
  select p.seat from public.duels d join public.duel_players p on p.duel_id = d.id
  where d.code = p_code and p_token is not null and p.token_hash = public.duel_hash(p_token);
$$;

-- LIVE rounds catch up with the clock: a round past its end closes with no winner, the next one
-- is scheduled from that deadline; after round 10 the duel is done. Caller holds the duel row lock.
create or replace function public.duel_advance(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.duel_rounds%rowtype;
begin
  loop
    select * into r from public.duel_rounds where duel_id = p_id order by n desc limit 1;
    exit when not found or r.closed_at is not null or clock_timestamp() < r.ends_at;
    update public.duel_rounds set closed_at = r.ends_at where duel_id = p_id and n = r.n;
    perform public.duel_next(p_id, r.n, r.ends_at);
  end loop;
end;
$$;

create or replace function public.duel_next(p_id uuid, p_n smallint, p_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_n >= 10 then
    update public.duels set status = 'done', finished_at = p_at where id = p_id;
  else
    insert into public.duel_rounds (duel_id, n, starts_at, ends_at)
    values (p_id, p_n + 1, p_at + interval '2.5 seconds', p_at + interval '17.5 seconds');
  end if;
end;
$$;

-- scores: live = rounds won; async = right answers (+ total ms for the tie-break)
create or replace function public.duel_scores(p_id uuid)
returns table (seat smallint, nickname text, score bigint, ms bigint, finished boolean, user_id uuid)
language sql stable security definer set search_path = '' as $$
  select p.seat, p.nickname,
         case when exists (select 1 from public.duel_rounds r where r.duel_id = p_id)
              then (select count(*) from public.duel_rounds r where r.duel_id = p_id and r.winner = p.seat)
              else (select count(*) from public.duel_answers a where a.duel_id = p_id and a.seat = p.seat and a.kind = 'async' and a.correct) end,
         (select coalesce(sum(a.ms), 0) from public.duel_answers a where a.duel_id = p_id and a.seat = p.seat and a.kind = 'async'),
         p.finished_at is not null, p.user_id
  from public.duel_players p where p.duel_id = p_id order by p.seat;
$$;

-- ---------- what the page reads (everybody with the link; a token makes you a player) ----------
create or replace function public.duel_state(p_code text, p_token text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare
  d public.duels%rowtype; v_seat smallint; r public.duel_rounds%rowtype; v_round json := null; v_review json := null;
begin
  select * into d from public.duels where code = p_code for update;
  if not found then raise exception 'no_duel'; end if;
  if d.status in ('waiting', 'async') and now() > d.expires_at then
    update public.duels set status = case when exists (select 1 from public.duel_players p where p.duel_id = d.id and p.finished_at is not null)
                                          then 'done' else 'expired' end,
                            finished_at = coalesce(finished_at, now()) where id = d.id returning * into d;
  end if;
  if d.status = 'live' then perform public.duel_advance(d.id); select * into d from public.duels where id = d.id; end if;
  v_seat := public.duel_seat(p_code, p_token);
  select * into r from public.duel_rounds where duel_id = d.id order by n desc limit 1;
  if found and d.status = 'live' then
    v_round := json_build_object('n', r.n, 'starts_at', r.starts_at, 'ends_at', r.ends_at,
      'kk', case when clock_timestamp() >= r.starts_at then d.rounds -> (r.n - 1) ->> 'kk' end,
      'opts', case when clock_timestamp() >= r.starts_at then d.rounds -> (r.n - 1) -> 'opts' end,
      'closed', r.closed_at is not null,
      'winner', r.winner,
      'right', case when r.closed_at is not null then d.answer_key[r.n] end,
      'last', (select json_build_object('n', q.n, 'winner', q.winner, 'right', d.answer_key[q.n])
               from public.duel_rounds q where q.duel_id = d.id and q.closed_at is not null order by q.n desc limit 1),
      'answered', exists (select 1 from public.duel_answers a where a.duel_id = d.id and a.n = r.n and a.kind = 'live' and a.seat = v_seat));
  end if;
  -- the 10 words with translations: when the duel is done, or for a seat that finished its async play
  if d.status = 'done' or exists (select 1 from public.duel_players p where p.duel_id = d.id and p.seat = v_seat and p.finished_at is not null) then
    select json_agg(json_build_object('n', i, 'kk', w.kk, 'en', w.en, 'ru', w.ru,
             'right', d.rounds -> (i - 1) -> 'opts' ->> d.answer_key[i]::int,
             'seat1', (select coalesce(bool_or(a.correct), false) from public.duel_answers a where a.duel_id = d.id and a.n = i and a.seat = 1),
             'seat2', (select coalesce(bool_or(a.correct), false) from public.duel_answers a where a.duel_id = d.id and a.n = i and a.seat = 2))
             order by i)
      into v_review
      from generate_series(1, 10) i join public.words w on w.id = d.rounds -> (i - 1) ->> 'w';
  end if;
  return json_build_object('code', d.code, 'status', d.status, 'lang', d.lang, 'category', d.category,
    'now', clock_timestamp(), 'me', v_seat, 'expires_at', d.expires_at,
    'can_join', v_seat is null and d.status in ('waiting', 'async') and not exists (select 1 from public.duel_players p where p.duel_id = d.id and p.seat = 2),
    'players', (select json_agg(json_build_object('seat', s.seat, 'nick', s.nickname, 'score', s.score, 'ms', s.ms,
                                                  'finished', s.finished, 'me', s.seat = v_seat) order by s.seat)
                from public.duel_scores(d.id) s),
    'round', v_round, 'review', v_review);
end;
$$;

-- ---------- create / join ----------
create or replace function public.duel_create(p_nick text, p_lang text default 'en', p_category text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_nick text; v_id uuid; v_token text := encode(extensions.gen_random_bytes(18), 'hex');
begin
  if v_uid is not null then
    select username into v_nick from public.profiles where id = v_uid;
    if (select count(*) from public.duels where created_by = v_uid and created_at > now() - interval '1 hour') >= 20 then
      raise exception 'too_many_duels';
    end if;
  end if;
  v_nick := coalesce(v_nick, btrim(p_nick));
  if not public.duel_nick_ok(v_nick) then raise exception 'bad_nickname'; end if;
  if (select count(*) from public.duels where created_at > now() - interval '1 hour') >= 500 then
    raise exception 'busy_try_later';
  end if;
  perform public.duel_cleanup(200);
  v_id := public.duel_new(p_lang, p_category, v_uid);
  insert into public.duel_players (duel_id, seat, user_id, nickname, token_hash) values (v_id, 1, v_uid, v_nick, public.duel_hash(v_token));
  return json_build_object('code', (select code from public.duels where id = v_id), 'token', v_token, 'seat', 1);
end;
$$;

create or replace function public.duel_join(p_code text, p_nick text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); d public.duels%rowtype; v_nick text; v_token text := encode(extensions.gen_random_bytes(18), 'hex');
begin
  select * into d from public.duels where code = p_code for update;
  if not found then raise exception 'no_duel'; end if;
  if d.status not in ('waiting', 'async') or now() > d.expires_at then raise exception 'closed'; end if;
  if exists (select 1 from public.duel_players where duel_id = d.id and seat = 2) then raise exception 'full'; end if;
  if v_uid is not null and exists (select 1 from public.duel_players where duel_id = d.id and user_id = v_uid) then raise exception 'own_duel'; end if;
  if v_uid is not null then select username into v_nick from public.profiles where id = v_uid; end if;
  v_nick := coalesce(v_nick, btrim(p_nick));
  if not public.duel_nick_ok(v_nick) then raise exception 'bad_nickname'; end if;
  insert into public.duel_players (duel_id, seat, user_id, nickname, token_hash) values (d.id, 2, v_uid, v_nick, public.duel_hash(v_token));
  perform public.duel_ping(p_code, 'joined');
  return json_build_object('code', p_code, 'token', v_token, 'seat', 2);
end;
$$;

-- ---------- live ----------
create or replace function public.duel_start(p_code text, p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare d public.duels%rowtype; v_seat smallint := public.duel_seat(p_code, p_token);
begin
  select * into d from public.duels where code = p_code for update;
  if v_seat is null then raise exception 'not_a_player'; end if;
  if v_seat <> 1 then raise exception 'host_starts'; end if;
  if d.status <> 'waiting' then raise exception 'not_waiting'; end if;
  if not exists (select 1 from public.duel_players where duel_id = d.id and seat = 2) then raise exception 'no_friend_yet'; end if;
  update public.duels set status = 'live', started_at = now() where id = d.id;
  insert into public.duel_rounds (duel_id, n, starts_at, ends_at)
  values (d.id, 1, clock_timestamp() + interval '3 seconds', clock_timestamp() + interval '18 seconds');
  perform public.duel_ping(p_code, 'start');
  return public.duel_state(p_code, p_token);
end;
$$;

-- live: call it when a round's time is up (any page may; nothing happens early)
create or replace function public.duel_tick(p_code text, p_token text default null) returns json
language plpgsql security definer set search_path = '' as $$
begin
  return public.duel_state(p_code, p_token);   -- duel_state already catches the rounds up with the clock
end;
$$;

-- ---------- async (the friend plays later) ----------
create or replace function public.duel_play_async(p_code text, p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare d public.duels%rowtype; v_seat smallint := public.duel_seat(p_code, p_token);
begin
  select * into d from public.duels where code = p_code for update;
  if v_seat is null then raise exception 'not_a_player'; end if;
  if d.status = 'waiting' then update public.duels set status = 'async', started_at = coalesce(started_at, now()) where id = d.id;
  elsif d.status <> 'async' then raise exception 'not_async'; end if;
  return public.duel_async_next(p_code, p_token);
end;
$$;

-- the next word for this seat (the same word again while its 15 s run: a reload never resets the clock)
create or replace function public.duel_async_next(p_code text, p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  d public.duels%rowtype; v_seat smallint := public.duel_seat(p_code, p_token); a public.duel_answers%rowtype; v_n smallint;
  v_now timestamptz := clock_timestamp();   -- ONE clock reading: the stored served_at = the returned one (test reload_keeps_clock)
begin
  select * into d from public.duels where code = p_code for update;
  if v_seat is null then raise exception 'not_a_player'; end if;
  if d.status <> 'async' then raise exception 'not_async'; end if;
  select * into a from public.duel_answers where duel_id = d.id and seat = v_seat and kind = 'async' and answered_at is null;
  if found then
    if v_now < a.served_at + interval '15 seconds' then
      return json_build_object('n', a.n, 'kk', d.rounds -> (a.n - 1) ->> 'kk', 'opts', d.rounds -> (a.n - 1) -> 'opts',
                               'served_at', a.served_at, 'ends_at', a.served_at + interval '15 seconds', 'now', v_now);
    end if;
    perform public.duel_async_close(d.id, v_seat, a.n, null, a.served_at + interval '15 seconds');   -- time out = wrong
  end if;
  select async_round + 1 into v_n from public.duel_players where duel_id = d.id and seat = v_seat;
  if v_n > 10 then return json_build_object('finished', true, 'state', public.duel_state(p_code, p_token)); end if;
  insert into public.duel_answers (duel_id, seat, n, kind, served_at) values (d.id, v_seat, v_n, 'async', v_now);
  return json_build_object('n', v_n, 'kk', d.rounds -> (v_n - 1) ->> 'kk', 'opts', d.rounds -> (v_n - 1) -> 'opts',
                           'served_at', v_now, 'ends_at', v_now + interval '15 seconds', 'now', v_now);
end;
$$;

create or replace function public.duel_async_close(p_id uuid, p_seat smallint, p_n smallint, p_choice smallint, p_at timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a public.duel_answers%rowtype; v_ok boolean;
begin
  select * into a from public.duel_answers where duel_id = p_id and seat = p_seat and n = p_n and kind = 'async';
  v_ok := p_choice is not null and p_at <= a.served_at + interval '15 seconds'
          and p_choice = (select answer_key[p_n] from public.duels where id = p_id);
  update public.duel_answers set choice = p_choice, correct = v_ok, answered_at = p_at,
         ms = least(15000, greatest(0, round(extract(epoch from (p_at - a.served_at)) * 1000)))::int
   where duel_id = p_id and seat = p_seat and n = p_n and kind = 'async';
  update public.duel_players set async_round = p_n, finished_at = case when p_n >= 10 then p_at end
   where duel_id = p_id and seat = p_seat;
  if (select count(*) from public.duel_players where duel_id = p_id and finished_at is not null) = 2 then
    update public.duels set status = 'done', finished_at = p_at where id = p_id;
  end if;
  return v_ok;
end;
$$;

-- ---------- one answer (live or async) ----------
create or replace function public.duel_answer(p_code text, p_token text, p_n int, p_choice int) returns json
language plpgsql security definer set search_path = '' as $$
declare
  d public.duels%rowtype; v_seat smallint := public.duel_seat(p_code, p_token); r public.duel_rounds%rowtype;
  v_now timestamptz; v_ok boolean; v_ins int;
begin
  if p_choice is null or p_n is null or p_choice not between 0 and 3 or p_n not between 1 and 10 then raise exception 'bad_answer'; end if;
  select * into d from public.duels where code = p_code for update;      -- answers are taken ONE AT A TIME
  if v_seat is null then raise exception 'not_a_player'; end if;
  v_now := clock_timestamp();                                             -- the server's time, after the lock

  if d.status = 'async' then
    if not exists (select 1 from public.duel_answers where duel_id = d.id and seat = v_seat and n = p_n and kind = 'async' and answered_at is null) then
      raise exception 'not_served';
    end if;
    v_ok := public.duel_async_close(d.id, v_seat, p_n::smallint, p_choice::smallint, v_now);
    perform public.duel_ping(p_code, 'progress');
    return json_build_object('correct', v_ok, 'right', d.answer_key[p_n]);
  end if;

  if d.status <> 'live' then raise exception 'not_live'; end if;
  perform public.duel_advance(d.id);
  select * into r from public.duel_rounds where duel_id = d.id order by n desc limit 1;
  if r.n <> p_n or r.closed_at is not null then return json_build_object('late', true, 'state', public.duel_state(p_code, p_token)); end if;
  if v_now < r.starts_at then raise exception 'too_early'; end if;
  insert into public.duel_answers (duel_id, seat, n, kind, choice, correct, answered_at, ms)
  values (d.id, v_seat, p_n, 'live', p_choice, p_choice = d.answer_key[p_n], v_now,
          round(extract(epoch from (v_now - r.starts_at)) * 1000)::int)
  on conflict do nothing;
  get diagnostics v_ins = row_count;
  if v_ins = 0 then raise exception 'already_answered'; end if;
  v_ok := p_choice = d.answer_key[p_n];
  if v_ok then                                                            -- the first right answer wins the round
    update public.duel_rounds set closed_at = v_now, winner = v_seat where duel_id = d.id and n = p_n;
    perform public.duel_next(d.id, p_n::smallint, v_now);
  elsif (select count(*) from public.duel_answers where duel_id = d.id and n = p_n and kind = 'live') = 2 then
    update public.duel_rounds set closed_at = v_now where duel_id = d.id and n = p_n;   -- both wrong: nobody
    perform public.duel_next(d.id, p_n::smallint, v_now);
  end if;
  perform public.duel_ping(p_code, 'round');
  return json_build_object('correct', v_ok, 'right', d.answer_key[p_n], 'state', public.duel_state(p_code, p_token));
end;
$$;

-- ---------- rematch: a new duel, the same two seats (their tokens keep working) ----------
create or replace function public.duel_rematch(p_code text, p_token text) returns json
language plpgsql security definer set search_path = '' as $$
declare d public.duels%rowtype; v_seat smallint := public.duel_seat(p_code, p_token); v_id uuid; v_code text;
begin
  select * into d from public.duels where code = p_code for update;
  if v_seat is null then raise exception 'not_a_player'; end if;
  if d.status <> 'done' then raise exception 'not_done'; end if;
  if (select count(*) from public.duels where created_at > now() - interval '1 hour') >= 500 then raise exception 'busy_try_later'; end if;
  v_id := public.duel_new(d.lang, d.category, auth.uid());
  insert into public.duel_players (duel_id, seat, user_id, nickname, token_hash)
    select v_id, seat, user_id, nickname, token_hash from public.duel_players where duel_id = d.id;
  select code into v_code from public.duels where id = v_id;
  perform public.duel_ping(p_code, 'rematch', jsonb_build_object('code', v_code));   -- the page checks it with duel_state
  return json_build_object('code', v_code);
end;
$$;

-- ---------- the profile: my last 30 duels (signed-in only) ----------
create or replace function public.my_duels() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) from (
    select d.code, d.status, d.created_at, me.seat,
           (select s.score from public.duel_scores(d.id) s where s.seat = me.seat) as my_score,
           (select s.score from public.duel_scores(d.id) s where s.seat <> me.seat) as their_score,
           (select s.nickname from public.duel_scores(d.id) s where s.seat <> me.seat) as their_nick
    from public.duel_players me join public.duels d on d.id = me.duel_id
    where me.user_id = auth.uid() order by d.created_at desc limit 30) x;
$$;

-- ---------- cleanup ----------
create or replace function public.duel_cleanup(p_max int default 1000) returns integer
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  with old as (
    select id from public.duels
    where created_at < now() - interval '90 days'
       or (created_at < now() - interval '30 days' and status in ('waiting', 'expired'))
    limit p_max)
  delete from public.duels where id in (select id from old);
  get diagnostics v = row_count;
  return v;
end;
$$;

revoke all on function public.qq_fold(text), public.duel_hash(text), public.duel_nick_ok(text), public.duel_ping(text, text, jsonb),
  public.duel_new(text, text, uuid), public.duel_seat(text, text), public.duel_advance(uuid), public.duel_next(uuid, smallint, timestamptz),
  public.duel_scores(uuid), public.duel_async_close(uuid, smallint, smallint, smallint, timestamptz), public.duel_cleanup(int),
  public.duel_state(text, text), public.duel_create(text, text, text), public.duel_join(text, text), public.duel_start(text, text),
  public.duel_tick(text, text), public.duel_play_async(text, text), public.duel_async_next(text, text),
  public.duel_answer(text, text, int, int), public.duel_rematch(text, text), public.my_duels() from public;
grant execute on function public.duel_state(text, text), public.duel_create(text, text, text), public.duel_join(text, text),
  public.duel_start(text, text), public.duel_tick(text, text), public.duel_play_async(text, text),
  public.duel_async_next(text, text), public.duel_answer(text, text, int, int), public.duel_rematch(text, text) to anon, authenticated;
grant execute on function public.my_duels() to authenticated;
grant execute on function public.duel_nick_ok(text) to anon, authenticated;

-- Optional, once pg_cron is enabled (Dashboard → Database → Extensions → pg_cron):
--   select cron.schedule('duel-cleanup', '17 3 * * *', 'select public.duel_cleanup(5000)');
