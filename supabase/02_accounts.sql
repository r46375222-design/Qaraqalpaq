-- =====================================================================
-- Qaraqalpaq Tili — Part 3b: accounts (profiles + cloud progress)
-- Run ONCE in Supabase → SQL Editor → New query → paste → Run, AFTER 01_stats.sql.
-- Safe to run again.
--
-- profiles  — one row per account: the public name for the leaderboard, rating
--             (Part 4), the day streak. Created automatically on sign-up.
-- progress  — the learner's saved progress (learned words, quiz counts, streak,
--             Sózle stats) as one JSON document; the browser keeps a copy.
-- Both have RLS on; a person can read only their own rows, and every write goes
-- through the functions below (the rating can never be written by the browser).
-- Deleting the account (delete_account) removes the profile and the progress;
-- the anonymous day counters of 01_stats.sql lose their link to it.
-- =====================================================================

-- name: 3–20 letters (Latin incl. á ǵ ı ń ó ú, Cyrillic), digits, "_"
create or replace function public.username_ok(p text) returns boolean
language sql immutable set search_path = '' as $$
  select p ~ '^[A-Za-zÁáǴǵÍıŃńÓóÚúА-Яа-яЁё0-9_]{3,20}$';
$$;
-- the key for "unique without case": Karakalpak Í is the capital of ı (not of i)
create or replace function public.username_key(p text) returns text
language sql immutable set search_path = '' as $$
  select lower(translate(p, 'Í', 'ı'));
$$;

create table if not exists public.profiles (
  id           uuid        primary key references auth.users (id) on delete cascade,
  username     text        not null check (public.username_ok(username)),
  rating       integer     not null default 1000,
  rated_count  integer     not null default 0,
  streak       integer     not null default 0,
  streak_date  date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists profiles_username_key on public.profiles (public.username_key(username));
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
drop policy if exists "own profile: read" on public.profiles;
create policy "own profile: read" on public.profiles for select to authenticated using (id = auth.uid());

create table if not exists public.progress (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  data       jsonb       not null default '{}'::jsonb check (octet_length(data::text) < 400000),
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
revoke all on public.progress from anon, authenticated;
grant select on public.progress to authenticated;
drop policy if exists "own progress: read" on public.progress;
create policy "own progress: read" on public.progress for select to authenticated using (user_id = auth.uid());

-- a new account gets its profile at once; the name comes from the sign-up form
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := new.raw_user_meta_data ->> 'username';
begin
  if v_name is null or not public.username_ok(v_name) then
    v_name := 'learner_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  if exists (select 1 from public.profiles where public.username_key(username) = public.username_key(v_name)) then
    raise exception 'username_taken' using errcode = 'unique_violation';
  end if;
  insert into public.profiles (id, username) values (new.id, v_name);
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- is a name free? (answers only true / false — nothing else about anybody)
create or replace function public.username_available(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.username_ok(p_name)
     and not exists (select 1 from public.profiles where public.username_key(username) = public.username_key(p_name));
$$;

-- the signed-in person's own profile
create or replace function public.my_profile() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('username', username, 'rating', rating, 'rated_count', rated_count,
                           'streak', streak, 'streak_date', streak_date)
  from public.profiles where id = auth.uid();
$$;

-- the cloud copy of the progress
create or replace function public.get_progress() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('data', data, 'updated_at', updated_at)
  from public.progress where user_id = auth.uid();
$$;

-- save the progress; the streak in it is copied to the profile (for the leaderboard flame)
create or replace function public.save_progress(p_data jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_streak int;
  v_date date;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'bad_data'; end if;
  insert into public.progress (user_id, data, updated_at) values (v_uid, p_data, v_now)
  on conflict (user_id) do update set data = excluded.data, updated_at = v_now;
  begin
    v_streak := least(greatest(coalesce((p_data #>> '{progress,streak}')::int, 0), 0), 3650);
    v_date   := (p_data #>> '{progress,lastPracticeDate}')::date;
    if v_date > current_date + 1 then v_date := null; end if;
  exception when others then
    v_streak := 0; v_date := null;
  end;
  update public.profiles set streak = v_streak, streak_date = v_date, updated_at = v_now where id = v_uid;
  return v_now;
end;
$$;

-- delete the account and everything attached to it (profile, progress; the anonymous
-- day counters are unlinked by "on delete set null" in 01_stats.sql)
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.username_ok(text), public.username_key(text), public.handle_new_user(),
  public.username_available(text), public.my_profile(), public.get_progress(),
  public.save_progress(jsonb), public.delete_account() from public;
grant execute on function public.username_ok(text), public.username_key(text) to anon, authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.my_profile(), public.get_progress(), public.save_progress(jsonb),
  public.delete_account() to authenticated;
