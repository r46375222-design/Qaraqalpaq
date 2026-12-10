-- =====================================================================
-- Qaraqalpaq Tili — D4: "My profile" — change your name
-- Run ONCE in Supabase → SQL Editor, AFTER 02_accounts.sql (03 / 04 not needed). Safe to run again.
-- Then test_05_profile.sql (rolls back; expected: one row, every column = true).
-- The profile page reads only what exists (my_profile(), my_rank() from 03); the one new thing it
-- can WRITE is the signed-in person's own username — under the same rules as at sign-up
-- (username_ok: 3–20 letters incl. á ǵ ı ń ó ú / Cyrillic, digits, "_"; unique without case,
-- Í = ı). At most 5 changes a day, so a name can't be used to spam the leaderboard.
-- Nothing new is stored (the name already is), so privacy.html stays as it is.
-- =====================================================================

alter table public.profiles add column if not exists renamed_at timestamptz[] not null default '{}';

create or replace function public.set_username(p_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(p_name);
  v_recent timestamptz[];
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if not public.username_ok(v_name) then raise exception 'bad_name'; end if;
  if exists (select 1 from public.profiles
             where id <> v_uid and public.username_key(username) = public.username_key(v_name)) then
    raise exception 'username_taken';
  end if;
  select array(select t from unnest(renamed_at) t where t > now() - interval '1 day') into v_recent
    from public.profiles where id = v_uid for update;
  if coalesce(array_length(v_recent, 1), 0) >= 5 then raise exception 'too_many_changes'; end if;
  update public.profiles set username = v_name, renamed_at = v_recent || now(), updated_at = now() where id = v_uid;
  return json_build_object('username', v_name);
end;
$$;

revoke all on function public.set_username(text) from public;
grant execute on function public.set_username(text) to authenticated;
