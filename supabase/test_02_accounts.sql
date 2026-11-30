-- Self-test for 02_accounts.sql. Runs inside a transaction and ROLLS BACK:
-- nothing stays in the database. Expected result: one row, every column = true.
begin;
  -- two fake accounts (the trigger makes their profiles)
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values ('00000000-0000-4000-8000-0000000000a1', 'test-a1@example.invalid', '{"username":"Íssı_test"}', 'authenticated', 'authenticated'),
         ('00000000-0000-4000-8000-0000000000a2', 'test-a2@example.invalid', '{"username":"bad name!"}', 'authenticated', 'authenticated');

  -- act as account a1
  select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
  select public.save_progress('{"progress":{"streak":5,"lastPracticeDate":"2026-01-01","learned":{"x::y":{"at":1}}},"sozle":{}}');

  select
    (select username from public.profiles where id = '00000000-0000-4000-8000-0000000000a1') = 'Íssı_test' as name_saved,
    (select username like 'learner_%' from public.profiles where id = '00000000-0000-4000-8000-0000000000a2') as bad_name_replaced,
    public.username_available('ıssı_TEST') = false as case_insensitive_with_i,
    public.username_available('Sálem_2026') = true as free_name,
    public.username_available('ab') = false as too_short,
    (public.my_profile() ->> 'rating')::int = 1000 as rating_starts_1000,
    (public.my_profile() ->> 'streak')::int = 5 as streak_copied,
    (public.get_progress() #>> '{data,progress,learned,x::y,at}') = '1' as progress_saved;
rollback;

-- Also expected (run separately if you like, it must FAIL with "username_taken"):
-- begin;
--   insert into auth.users (id, email, raw_user_meta_data, aud, role) values
--     ('00000000-0000-4000-8000-0000000000b1', 'b1@example.invalid', '{"username":"Twin"}', 'authenticated', 'authenticated'),
--     ('00000000-0000-4000-8000-0000000000b2', 'b2@example.invalid', '{"username":"tWIN"}', 'authenticated', 'authenticated');
-- rollback;
