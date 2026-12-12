-- Self-test for 05_profile.sql. Runs inside a transaction and ROLLS BACK. Expected: one row, every column = true.
begin;
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values ('00000000-0000-4000-8000-0000000000e1', 'test-e1@example.invalid', '{"username":"Old_name"}', 'authenticated', 'authenticated'),
         ('00000000-0000-4000-8000-0000000000e2', 'test-e2@example.invalid', '{"username":"Taken_one"}', 'authenticated', 'authenticated');
  create temp table r (k text primary key, ok boolean) on commit drop;
  select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
  do $$
  begin
    perform public.set_username('  Áliya_Q  ');
    insert into r values ('renamed_trimmed', (select username = 'Áliya_Q' from public.profiles where id = '00000000-0000-4000-8000-0000000000e1'));
    begin perform public.set_username('tAKEN_ONE'); insert into r values ('taken_any_case', false);
    exception when others then insert into r values ('taken_any_case', sqlerrm = 'username_taken'); end;
    begin perform public.set_username('x'); insert into r values ('bad_name', false);
    exception when others then insert into r values ('bad_name', sqlerrm = 'bad_name'); end;
    perform public.set_username('Name_2'); perform public.set_username('Name_3'); perform public.set_username('Name_4'); perform public.set_username('Name_5');
    begin perform public.set_username('Name_6'); insert into r values ('five_a_day', false);
    exception when others then insert into r values ('five_a_day', sqlerrm = 'too_many_changes'); end;
  exception when others then insert into r values ('unexpected: ' || sqlerrm, false);
  end $$;
  select bool_and(ok) as all_ok, string_agg(k, ', ') filter (where not ok) as failed, count(*) as checks from r;
rollback;
