-- 04c_duel_loanwords.sql (NEXT_MESSAGE_17 §0.5) — duels never ask a loanword that answers itself, the same rule as
-- the quiz (app.js isGiveaway): the text equals a translation ("Supermarket"), is ONE letter from the English
-- ("Limon" / "Lemon"), contains it or sits inside it (English only, the shorter one at least 4 letters:
-- "Fortepiano" / "Piano", "Tramvay" / "Tram"), or is the Russian word in Latin letters ("Gazeta" = "Газета").
-- Run AFTER 04b_duel_fix.sql (04b has an older duel_new; running 04b again later would bring it back — then run
-- this file again). Changes only duel_new (+ three small helper functions). Safe to run again.
-- Check after it (of 1308 words, = `node .tmp/n17/giveaway.js`): English answers 54, Russian 206, either 214:
--   select count(*) from public.words where active and public.qq_giveaway(kk, en, null);   -- English answers
--   select count(*) from public.words where active and public.qq_giveaway(kk, null, ru);   -- Russian answers

-- lower case, á ǵ ı ń ó ú í → plain letters, punctuation → space (= foldKey; the same function as in 04b)
create or replace function public.qq_fold(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(lower(coalesce(p, '')), 'áǵıńóúí', 'aginoui'), '[^[:alnum:]]+', ' ', 'g'));
$$;

-- equal, or one letter added, dropped or changed (= near1)
create or replace function public.qq_near(a text, b text) returns boolean
language sql immutable set search_path = '' as $$
  select abs(length(a) - length(b)) <= 1 and exists (
    select 1 from generate_series(0, greatest(length(a), length(b))) i
    where left(a, i) = left(b, i)
      and (substr(a, i + 2) = substr(b, i + 2) or substr(a, i + 1) = substr(b, i + 2) or substr(a, i + 2) = substr(b, i + 1)));
$$;

create or replace function public.qq_giveaway(p_kk text, p_en text, p_ru text) returns boolean
language sql immutable set search_path = '' as $$
  -- v = every way a translation can be read: whole, without (notes), each part of "a / b, c" (= textVariants)
  with v as (
    select 'en' as lang, t.part from (select p_en as part union all select regexp_replace(p_en, '\([^)]*\)', ' ', 'g')
      union all select regexp_split_to_table(regexp_replace(p_en, '\([^)]*\)', ' ', 'g'), '[/,;]')) t
    union all
    select 'ru', t.part from (select p_ru as part union all select regexp_replace(p_ru, '\([^)]*\)', ' ', 'g')
      union all select regexp_split_to_table(regexp_replace(p_ru, '\([^)]*\)', ' ', 'g'), '[/,;]')) t
  ), f as (
    select lang, public.qq_fold(part) as k,
      -- Cyrillic → Latin (= RU_LATIN): the two-letter ones first, ъ and ь fall away
      public.qq_fold(translate(replace(replace(replace(replace(replace(replace(lower(part),
        'ё', 'yo'), 'ч', 'ch'), 'ш', 'sh'), 'щ', 'sh'), 'ю', 'yu'), 'я', 'ya'),
        'абвгдежзийклмнопрстуфхцыэъь', 'abvgdejziyklmnoprstufxcie')) as lat
    from v
  )
  select coalesce(bool_or(k = public.qq_fold(p_kk) or (lang = 'ru' and lat = public.qq_fold(p_kk)) or (lang = 'en' and exists (
    select 1 from unnest(array[public.qq_fold(p_kk), replace(public.qq_fold(p_kk), 'ks', 'x')]) kk
    where public.qq_near(kk, k) or (least(length(kk), length(k)) >= 4 and (strpos(kk, k) > 0 or strpos(k, kk) > 0))))), false)
  from f where k <> '';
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
             -- never a loanword that answers itself IN THE ANSWER LANGUAGE (app.js isGiveaway(w, lang)): "Avtobus" is
             -- fine with English answers ("Bus"), a giveaway with Russian ones ("Автобус")
             and not public.qq_giveaway(kk, case when p_lang = 'en' then en end, case when p_lang = 'ru' then ru end)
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

revoke all on function public.qq_fold(text), public.qq_near(text, text), public.qq_giveaway(text, text, text), public.duel_new(text, text, uuid) from public;
