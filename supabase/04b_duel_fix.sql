-- 04b_duel_fix.sql (NEXT_MESSAGE_14 §1.5) — duel_async_next reads the clock ONCE (v_now) for the insert, served_at,
-- ends_at and now: it returned a second clock_timestamp() 1.3 ms after the stored one (test reload_keeps_clock).
-- Same function as in 04_duel.sql (fixed there too for a fresh install). Safe to run again.
-- Part 2 (NEXT_MESSAGE_16 §1.3): duel_new skips loanwords that answer themselves (18 of 1308 words), via qq_fold.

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

revoke all on function public.duel_async_next(text, text) from public;
grant execute on function public.duel_async_next(text, text) to anon, authenticated;

-- ---------- part 2: no loanword questions in a duel (NEXT_MESSAGE_16 §1.3) ----------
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

revoke all on function public.qq_fold(text), public.duel_new(text, text, uuid) from public;
