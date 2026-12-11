-- 04b_duel_fix.sql (NEXT_MESSAGE_14 §1.5) — duel_async_next reads the clock ONCE (v_now) for the insert, served_at,
-- ends_at and now: it returned a second clock_timestamp() 1.3 ms after the stored one (test reload_keeps_clock).
-- Same function as in 04_duel.sql (fixed there too for a fresh install). Safe to run again.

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
