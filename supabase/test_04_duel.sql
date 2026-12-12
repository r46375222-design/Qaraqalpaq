-- Self-test for 04_duel.sql. Runs inside a transaction and ROLLS BACK: nothing stays in the
-- database. It plays a whole live duel, an async duel, an expired link, a rematch, the cleanup and
-- a signed-in player, as the browser would (calls only), and moves the clock by editing round times.
-- Expected result: ONE row — all_ok = true, failed = null.
begin;
  create temp table t (name text, ok boolean) on commit drop;
  insert into public.words (id, kk, en, ru, category)
    select 'TestDuel::W' || i, 'W' || i, 'en' || i, 'ru' || i, 'TestDuel' from generate_series(1, 12) i;
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values ('00000000-0000-4000-8000-0000000000d1', 'test-d1@example.invalid', '{"username":"Duel_user"}', 'authenticated', 'authenticated');

  do $$
  declare
    c json; s json; a json; v_code text; v_new text; v3 text; v5 text; t1 text; t2 text; t3 text; t4 text; t5 text;
    did uuid; d3 uuid; k smallint[]; k3 smallint[]; i int; n int; served timestamptz;
  begin
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);   -- a guest

    -- create + share
    c := public.duel_create('Musa test', 'en', 'TestDuel'); v_code := c ->> 'code'; t1 := c ->> 'token';
    select id, answer_key into did, k from public.duels where code = v_code;
    insert into t values ('code_format', v_code ~ '^[a-km-np-z2-9]{10}$');
    insert into t values ('token_only_hashed', not exists (select 1 from public.duel_players where token_hash = t1)
                                         and exists (select 1 from public.duel_players where token_hash = public.duel_hash(t1)));
    insert into t values ('ten_rounds_four_options', jsonb_array_length((select rounds from public.duels where id = did)) = 10
                          and (select bool_and(jsonb_array_length(x -> 'opts') = 4) from jsonb_array_elements((select rounds from public.duels where id = did)) x));
    s := public.duel_state(v_code, null);
    insert into t values ('visitor_can_join', (s ->> 'can_join')::boolean and s ->> 'me' is null);
    insert into t values ('no_key_in_state', position('answer_key' in s::text) = 0);

    begin perform public.duel_start(v_code, 'wrong-token'); insert into t values ('wrong_token', false);
    exception when others then insert into t values ('wrong_token', sqlerrm = 'not_a_player'); end;
    begin perform public.duel_start(v_code, t1); insert into t values ('start_needs_friend', false);
    exception when others then insert into t values ('start_needs_friend', sqlerrm = 'no_friend_yet'); end;

    -- the friend joins; a third person cannot
    c := public.duel_join(v_code, 'Friend'); t2 := c ->> 'token';
    insert into t values ('friend_is_seat_2', (c ->> 'seat')::int = 2);
    begin perform public.duel_join(v_code, 'Third'); insert into t values ('third_refused', false);
    exception when others then insert into t values ('third_refused', sqlerrm = 'full'); end;
    begin perform public.duel_start(v_code, t2); insert into t values ('only_host_starts', false);
    exception when others then insert into t values ('only_host_starts', sqlerrm = 'host_starts'); end;

    -- LIVE: countdown → no word yet, no early answers
    s := public.duel_start(v_code, t1);
    insert into t values ('live_countdown_hides_word', s ->> 'status' = 'live' and (s -> 'round' ->> 'n')::int = 1 and s -> 'round' ->> 'kk' is null);
    begin perform public.duel_answer(v_code, t2, 1, 0); insert into t values ('no_early_answer', false);
    exception when others then insert into t values ('no_early_answer', sqlerrm = 'too_early'); end;

    -- round 1: seat 2 wrong (out), seat 1 right → seat 1 wins
    update public.duel_rounds set starts_at = clock_timestamp() - interval '1 second', ends_at = clock_timestamp() + interval '14 seconds' where duel_id = did and n = 1;
    s := public.duel_state(v_code, t2);
    insert into t values ('word_shown_right_hidden', s -> 'round' ->> 'kk' is not null and s -> 'round' ->> 'right' is null);
    a := public.duel_answer(v_code, t2, 1, (k[1] + 1) % 4);
    insert into t values ('wrong_is_wrong', (a ->> 'correct')::boolean = false);
    begin perform public.duel_answer(v_code, t2, 1, k[1]); insert into t values ('wrong_is_out_of_round', false);
    exception when others then insert into t values ('wrong_is_out_of_round', sqlerrm = 'already_answered'); end;
    a := public.duel_answer(v_code, t1, 1, k[1]);
    insert into t values ('right_wins_round', (a ->> 'correct')::boolean and (select winner from public.duel_rounds where duel_id = did and n = 1) = 1);
    insert into t values ('next_round_after_pause', (select r2.starts_at > r1.closed_at from public.duel_rounds r1, public.duel_rounds r2
                                                     where r1.duel_id = did and r2.duel_id = did and r1.n = 1 and r2.n = 2));

    -- round 2: both right — the one the server took FIRST wins, the other is late
    update public.duel_rounds set starts_at = clock_timestamp() - interval '1 second', ends_at = clock_timestamp() + interval '14 seconds' where duel_id = did and n = 2;
    a := public.duel_answer(v_code, t2, 2, k[2]);
    a := public.duel_answer(v_code, t1, 2, k[2]);
    insert into t values ('first_right_wins', (a ->> 'late')::boolean and (select winner from public.duel_rounds where duel_id = did and n = 2) = 2);

    -- round 3: both wrong → nobody
    update public.duel_rounds set starts_at = clock_timestamp() - interval '1 second', ends_at = clock_timestamp() + interval '14 seconds' where duel_id = did and n = 3;
    perform public.duel_answer(v_code, t1, 3, (k[3] + 1) % 4);
    perform public.duel_answer(v_code, t2, 3, (k[3] + 2) % 4);
    insert into t values ('both_wrong_nobody', (select closed_at is not null and winner is null from public.duel_rounds where duel_id = did and n = 3));

    -- rounds 4–10: everybody left; the next read catches the clock up (time-outs) → done
    update public.duel_rounds set starts_at = clock_timestamp() - interval '300 seconds', ends_at = clock_timestamp() - interval '285 seconds' where duel_id = did and n = 4;
    s := public.duel_state(v_code, t1);
    insert into t values ('timeouts_finish_duel', s ->> 'status' = 'done' and (select count(*) = 10 from public.duel_rounds where duel_id = did));
    insert into t values ('live_score_1_1', (s -> 'players' -> 0 ->> 'score')::int = 1 and (s -> 'players' -> 1 ->> 'score')::int = 1);
    insert into t values ('review_10_words', json_array_length(s -> 'review') = 10 and s -> 'review' -> 0 ->> 'right' = 'en' || substr(s -> 'review' -> 0 ->> 'kk', 2));

    -- rematch: a new duel; the friend's old token works there
    c := public.duel_rematch(v_code, t1); v_new := c ->> 'code';
    s := public.duel_state(v_new, t2);
    insert into t values ('rematch_same_seats', (s ->> 'me')::int = 2 and s ->> 'status' = 'waiting');

    -- ASYNC: the friend is not online
    c := public.duel_create('Solo', 'ru', 'TestDuel'); v3 := c ->> 'code'; t3 := c ->> 'token';
    select id, answer_key into d3, k3 from public.duels where code = v3;
    a := public.duel_play_async(v3, t3);
    insert into t values ('async_first_word', (a ->> 'n')::int = 1 and json_array_length(a -> 'opts') = 4 and a ->> 'right' is null);
    served := (a ->> 'served_at')::timestamptz;
    a := public.duel_async_next(v3, t3);
    insert into t values ('reload_keeps_clock', (a ->> 'n')::int = 1 and (a ->> 'served_at')::timestamptz = served);
    a := public.duel_answer(v3, t3, 1, k3[1]);
    insert into t values ('async_right', (a ->> 'correct')::boolean);
    a := public.duel_async_next(v3, t3);
    update public.duel_answers set served_at = clock_timestamp() - interval '20 seconds' where duel_id = d3 and seat = 1 and n = 2;
    a := public.duel_answer(v3, t3, 2, k3[2]);
    insert into t values ('async_too_late_is_wrong', (a ->> 'correct')::boolean = false);
    for i in 3..10 loop
      a := public.duel_async_next(v3, t3);
      perform public.duel_answer(v3, t3, (a ->> 'n')::int, k3[(a ->> 'n')::int]);
    end loop;
    s := public.duel_state(v3, t3);
    insert into t values ('async_score_9_waiting_friend', s ->> 'status' = 'async' and (s -> 'players' -> 0 ->> 'score')::int = 9
                          and (s -> 'players' -> 0 ->> 'finished')::boolean and json_array_length(s -> 'review') = 10);
    c := public.duel_join(v3, 'Later'); t4 := c ->> 'token';
    for i in 1..10 loop
      a := public.duel_async_next(v3, t4);
      perform public.duel_answer(v3, t4, (a ->> 'n')::int, (k3[(a ->> 'n')::int] + 1) % 4);
    end loop;
    s := public.duel_state(v3, t4);
    insert into t values ('async_both_done', s ->> 'status' = 'done' and (s -> 'players' -> 1 ->> 'score')::int = 0);

    -- an expired link
    c := public.duel_create('Old', 'en', 'TestDuel'); v5 := c ->> 'code'; t5 := c ->> 'token';
    update public.duels set expires_at = now() - interval '1 second' where code = v5;
    s := public.duel_state(v5, null);
    insert into t values ('expired_link', s ->> 'status' = 'expired');
    begin perform public.duel_join(v5, 'Late'); insert into t values ('expired_no_join', false);
    exception when others then insert into t values ('expired_no_join', sqlerrm = 'closed'); end;

    -- cleanup of old duels
    update public.duels set created_at = now() - interval '91 days' where code = v_code;
    n := public.duel_cleanup(1000);   -- its own statement: a "not exists" in the same statement read the old snapshot
    insert into t values ('cleanup_old', n >= 1 and not exists (select 1 from public.duels where code = v_code));

    -- signed in: the name is the username, the duel shows in the profile
    perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
    c := public.duel_create('ignored', 'en', 'TestDuel');
    insert into t values ('signed_in_name', (select nickname = 'Duel_user' from public.duel_players p join public.duels d on d.id = p.duel_id where d.code = c ->> 'code'));
    insert into t values ('my_duels', json_array_length(public.my_duels()) = 1);
  end $$;

  select bool_and(ok) as all_ok, string_agg(name, ', ') filter (where not ok) as failed, count(*) as checks from t;
rollback;
