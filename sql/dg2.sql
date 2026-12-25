-- Xl7 draw & guess (ported from Wasla): two-seat, server-authoritative
create table if not exists public.dg_bank (word text primary key, cat text not null);
alter table public.dg_bank enable row level security;

create table if not exists public.dg2 (
  id int primary key,
  phase text not null default 'idle',
  round int not null default 0,
  rounds int not null default 4,
  drawer int,
  word text,
  cat text,
  revealed int[] not null default '{}',
  choices text[] not null default '{}',
  deadline timestamptz,
  started_at timestamptz,
  scores jsonb not null default '{"1":0,"2":0}'::jsonb,
  guessed int[] not null default '{}',
  ops jsonb not null default '[]'::jsonb,
  redo jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  chat jsonb not null default '[]'::jsonb,
  last_word text,
  updated_at timestamptz not null default now()
);
alter table public.dg2 enable row level security;
insert into public.dg2 (id) values (1) on conflict (id) do nothing;

create or replace function public.dg2_norm(p text) returns text
language sql immutable as $$
  select trim(regexp_replace(
    regexp_replace(
      translate(
        translate(translate(translate(coalesce(p,''), 'أإآٱ', 'اااا'), 'ى', 'ي'), 'ة', 'ه'),
        'ًٌٍَُِّْٰـءؤئ', ''),
      '[^ء-يa-zA-Z0-9 ]', ' ', 'g'),
    '\s+', ' ', 'g'));
$$;

create or replace function public.dg2_bare(p text) returns text
language sql immutable as $$
  select case when dg2_norm(p) like 'ال%' and length(dg2_norm(p)) > 3
              then substr(dg2_norm(p), 3) else dg2_norm(p) end;
$$;

create or replace function public.dg2_pick_words(n int, exclude text) returns text[]
language sql security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(word), '{}') from (
    select word from public.dg_bank
     where dg2_norm(word) <> dg2_norm(coalesce(exclude, ''))
     order by random() limit n) t;
$$;

create or replace function public.dg2_view() returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; me int; w text; i int; m text; lbl text;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  me := public.my_seat();
  select * into s from public.dg2 where id = 1;
  m := '';
  if s.word is not null then
    for i in 1..length(s.word) loop
      lbl := substr(s.word, i, 1);
      if lbl = ' ' then m := m || ' ';
      elsif i = any (coalesce(s.revealed, '{}')) then m := m || lbl;
      else m := m || '_'; end if;
    end loop;
  end if;
  return jsonb_build_object(
    'ok', true, 'phase', s.phase, 'round', s.round, 'rounds', s.rounds, 'drawer', s.drawer,
    'me', me, 'is_drawer', (s.drawer = me),
    'cat', case when s.drawer = me then s.cat else coalesce(s.cat, '') end,
    'word', case when s.drawer = me then s.word else null end,
    'mask', m, 'choices', case when s.drawer = me and s.phase = 'choose' then to_jsonb(s.choices) else '[]'::jsonb end,
    'left', greatest(0, coalesce(round(extract(epoch from (s.deadline - now())) * 1000)::bigint, 0)),
    'duration', case when s.phase = 'draw' then 60000 when s.phase = 'choose' then 20000 else 6000 end,
    'scores', s.scores, 'guessed', to_jsonb(s.guessed),
    'ops', s.ops, 'history', s.history, 'chat', s.chat, 'word_len', coalesce(length(s.word), 0));
end $$;

create or replace function public.dg2_start() returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare d int;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  d := 1 + floor(random() * 2)::int;
  update public.dg2 set phase = 'choose', round = 1, rounds = 4, drawer = d, word = null, cat = null,
    revealed = '{}', guessed = '{}', ops = '[]', redo = '[]', history = '[]', chat = '[]',
    scores = '{"1":0,"2":0}'::jsonb, choices = public.dg2_pick_words(3, last_word),
    started_at = now(), deadline = now() + interval '20 seconds', updated_at = now()
   where id = 1;
  return jsonb_build_object('ok', true, 'drawer', d);
end $$;

create or replace function public.dg2_begin_round(p_round int, p_drawer int) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  update public.dg2 set phase = 'choose', round = p_round, drawer = p_drawer, word = null, cat = null,
    revealed = '{}', guessed = '{}', ops = '[]', redo = '[]', choices = public.dg2_pick_words(3, last_word),
    deadline = now() + interval '20 seconds', updated_at = now() where id = 1;
end $$;

create or replace function public.dg2_pick(p_word text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; w text; c text;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into s from public.dg2 where id = 1 for update;
  if s.phase <> 'choose' then return jsonb_build_object('ok', false, 'error', 'not_now'); end if;
  if s.drawer <> public.my_seat() then return jsonb_build_object('ok', false, 'error', 'not_drawer'); end if;
  select word, cat into w, c from public.dg_bank
   where dg2_norm(word) = dg2_norm(p_word) and dg2_norm(word) = any (select dg2_norm(x) from unnest(s.choices) x)
   limit 1;
  if w is null then return jsonb_build_object('ok', false, 'error', 'bad_word'); end if;
  update public.dg2 set word = w, cat = c, phase = 'draw', revealed = '{}', guessed = '{}',
    ops = '[]', redo = '[]', deadline = now() + interval '60 seconds', updated_at = now() where id = 1;
  return jsonb_build_object('ok', true, 'word', w);
end $$;

create or replace function public.dg2_round_end(p_why text) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; n int; gain int; allg boolean;
begin
  select * into s from public.dg2 where id = 1;
  n := coalesce(array_length(s.guessed, 1), 0);
  allg := n >= 1;
  gain := n * 25 + case when allg then 15 else 0 end;
  update public.dg2 set
    phase = 'reveal',
    scores = case when gain > 0 and s.drawer is not null
                  then jsonb_set(s.scores, array[s.drawer::text],
                        to_jsonb(coalesce((s.scores->>s.drawer::text)::int, 0) + gain))
                  else s.scores end,
    history = coalesce(s.history, '[]'::jsonb) || jsonb_build_object('round', s.round, 'word', s.word,
      'drawer', s.drawer, 'guessed', to_jsonb(s.guessed), 'why', p_why),
    deadline = now() + interval '6 seconds', updated_at = now()
   where id = 1;
end $$;

create or replace function public.dg2_tick() returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; wlen int; hints int; want int; idx int; elapsed numeric;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into s from public.dg2 where id = 1 for update;
  if s.phase = 'idle' then return jsonb_build_object('ok', true, 'phase', 'idle'); end if;

  if s.phase = 'choose' and s.deadline < now() then
    select word, cat into s.word, s.cat from public.dg_bank
     where dg2_norm(word) = dg2_norm(s.choices[1]) limit 1;
    update public.dg2 set word = s.word, cat = s.cat, phase = 'draw', revealed = '{}', guessed = '{}',
      ops = '[]', redo = '[]', deadline = now() + interval '60 seconds', updated_at = now() where id = 1;
    return jsonb_build_object('ok', true, 'phase', 'draw');

  elsif s.phase = 'draw' then
    wlen := coalesce(length(s.word), 0);
    hints := least(3, greatest(1, ceil(wlen / 3.0)::int));
    elapsed := extract(epoch from (now() - (s.deadline - interval '60 seconds')));
    want := least(hints, greatest(0, floor(elapsed / 18)::int));
    while coalesce(array_length(s.revealed, 1), 0) < want loop
      select i into idx from generate_series(1, wlen) i
       where not (i = any (coalesce(s.revealed, '{}'))) and i > 1 and i < wlen
       order by random() limit 1;
      exit when idx is null;
      s.revealed := array_append(coalesce(s.revealed, '{}'), idx);
      idx := null;
    end loop;
    if coalesce(array_length(s.revealed, 1), 0) <> coalesce(array_length((select revealed from public.dg2 where id = 1), 1), 0) then
      update public.dg2 set revealed = s.revealed, updated_at = now() where id = 1;
    end if;
    if s.deadline < now() then
      perform public.dg2_round_end('time');
      return jsonb_build_object('ok', true, 'phase', 'reveal');
    end if;

  elsif s.phase = 'reveal' and s.deadline < now() then
    if s.round >= s.rounds then
      update public.dg2 set phase = 'over', deadline = null, updated_at = now() where id = 1;
      return jsonb_build_object('ok', true, 'phase', 'over');
    else
      perform public.dg2_begin_round(s.round + 1, case when s.drawer = 1 then 2 else 1 end);
      return jsonb_build_object('ok', true, 'phase', 'choose');
    end if;
  end if;
  return jsonb_build_object('ok', true, 'phase', s.phase);
end $$;

create or replace function public.dg2_guess(p_text text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; me int; pts int; secs numeric; newg int[]; sc jsonb;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  me := public.my_seat();
  select * into s from public.dg2 where id = 1 for update;
  if s.phase <> 'draw' then return jsonb_build_object('ok', false, 'error', 'not_now'); end if;
  if s.drawer = me then return jsonb_build_object('ok', false, 'error', 'drawer_cant_guess'); end if;
  if me = any (coalesce(s.guessed, '{}')) then return jsonb_build_object('ok', false, 'error', 'already_right'); end if;

  if public.dg2_bare(p_text) = public.dg2_bare(s.word) then
    secs := greatest(0, least(1, extract(epoch from (s.deadline - now())) / 60));
    pts := 30 + round(90 * secs)::int + 20;
    sc := jsonb_set(s.scores, array[me::text], to_jsonb(coalesce((s.scores->>me::text)::int, 0) + pts));
    newg := coalesce(s.guessed, '{}') || me;
    update public.dg2 set scores = sc, guessed = newg,
      chat = coalesce(s.chat, '[]'::jsonb) || jsonb_build_object('seat', me, 'text', p_text, 'ok', true, 'points', pts),
      updated_at = now() where id = 1;
    perform public.dg2_round_end('all');
    return jsonb_build_object('ok', true, 'correct', true, 'points', pts, 'word', s.word);
  else
    update public.dg2 set chat = coalesce(s.chat, '[]'::jsonb) || jsonb_build_object('seat', me, 'text', p_text, 'ok', false),
      updated_at = now() where id = 1;
    return jsonb_build_object('ok', true, 'correct', false);
  end if;
end $$;

create or replace function public.dg2_say(p_text text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; me int;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  me := public.my_seat();
  select * into s from public.dg2 where id = 1 for update;
  if s.drawer = me and s.word is not null and public.dg2_bare(p_text) = public.dg2_bare(s.word) then
    return jsonb_build_object('ok', false, 'error', 'no_word');
  end if;
  update public.dg2 set chat = coalesce(s.chat, '[]'::jsonb) || jsonb_build_object('seat', me, 'text', p_text, 'ok', false),
    updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dg2_op(p_op jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into s from public.dg2 where id = 1 for update;
  if s.phase <> 'draw' or s.drawer <> public.my_seat() then return jsonb_build_object('ok', false, 'error', 'not_drawer'); end if;
  update public.dg2 set
    ops = case when jsonb_array_length(coalesce(s.ops, '[]'::jsonb)) >= 1500 then s.ops else coalesce(s.ops, '[]'::jsonb) || p_op end,
    redo = '[]'::jsonb, updated_at = now()
   where id = 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dg2_undo(p_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; keep jsonb; drop_op jsonb;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into s from public.dg2 where id = 1 for update;
  if s.phase <> 'draw' or s.drawer <> public.my_seat() then return jsonb_build_object('ok', false, 'error', 'not_drawer'); end if;
  select jsonb_agg(o) into keep from jsonb_array_elements(coalesce(s.ops, '[]'::jsonb)) o where o->>'id' <> p_id;
  select o into drop_op from jsonb_array_elements(coalesce(s.ops, '[]'::jsonb)) o where o->>'id' = p_id limit 1;
  update public.dg2 set ops = coalesce(keep, '[]'::jsonb),
    redo = case when drop_op is null then coalesce(s.redo, '[]'::jsonb) else coalesce(s.redo, '[]'::jsonb) || drop_op end,
    updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dg2_clear() returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into s from public.dg2 where id = 1 for update;
  if s.phase <> 'draw' or s.drawer <> public.my_seat() then return jsonb_build_object('ok', false, 'error', 'not_drawer'); end if;
  update public.dg2 set ops = '[]', redo = '[]', updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dg2_leave() returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  update public.dg2 set phase = 'idle', deadline = null, updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.dg2_view(), public.dg2_start(), public.dg2_pick(text), public.dg2_guess(text),
  public.dg2_say(text), public.dg2_op(jsonb), public.dg2_undo(text), public.dg2_clear(), public.dg2_tick(),
  public.dg2_leave(), public.dg2_norm(text), public.dg2_bare(text) to authenticated;
truncate public.dg_bank;
insert into public.dg_bank (word, cat) values
('قطه','حيوانات'),
('كلب','حيوانات'),
('اسد','حيوانات'),
('فيل','حيوانات'),
('زرافه','حيوانات'),
('قرد','حيوانات'),
('حصان','حيوانات'),
('خروف','حيوانات'),
('بطه','حيوانات'),
('فرخه','حيوانات'),
('تعبان','حيوانات'),
('نمله','حيوانات'),
('نحله','حيوانات'),
('فراشه','حيوانات'),
('تمساح','حيوانات'),
('غزال','حيوانات'),
('ديب','حيوانات'),
('سلحفاه','حيوانات'),
('ارنب','حيوانات'),
('فار','حيوانات'),
('عصفوره','حيوانات'),
('جمل','حيوانات'),
('ضفدع','حيوانات'),
('دوده','حيوانات'),
('قنفذ','حيوانات'),
('بغبغان','حيوانات'),
('ديك','حيوانات'),
('عجل','حيوانات'),
('قرش','حيوانات'),
('كشري','اكل مصري'),
('فول','اكل مصري'),
('طعميه','اكل مصري'),
('ملوخيه','اكل مصري'),
('باميه','اكل مصري'),
('محشي','اكل مصري'),
('رز','اكل مصري'),
('مكرونه','اكل مصري'),
('بيتزا','اكل مصري'),
('ساندوتش','اكل مصري'),
('شاي','اكل مصري'),
('قهوه','اكل مصري'),
('عصير','اكل مصري'),
('بطيخ','اكل مصري'),
('مانجا','اكل مصري'),
('جوافه','اكل مصري'),
('عسل','اكل مصري'),
('شوكولاته','اكل مصري'),
('فشار','اكل مصري'),
('ايس كريم','اكل مصري'),
('بيضه','اكل مصري'),
('جبنه','اكل مصري'),
('خبز','اكل مصري'),
('كبده','اكل مصري'),
('سمك','اكل مصري'),
('بطاطس','اكل مصري'),
('سلطه','اكل مصري'),
('شوربه','اكل مصري'),
('فطير','اكل مصري'),
('بسبوسه','اكل مصري'),
('كنافه','اكل مصري'),
('مخلل','اكل مصري'),
('زيتون','اكل مصري'),
('كباب','اكل مصري'),
('حمام','اكل مصري'),
('عيش','اكل مصري'),
('تين','اكل مصري'),
('لقمه','اكل مصري'),
('سمكه','اكل مصري'),
('تفاحه','اكل مصري'),
('تليفزيون','حاجات البيت'),
('ريموت','حاجات البيت'),
('موبايل','حاجات البيت'),
('شاحن','حاجات البيت'),
('كوبايه','حاجات البيت'),
('طبق','حاجات البيت'),
('معلقه','حاجات البيت'),
('سكينه','حاجات البيت'),
('شوكه','حاجات البيت'),
('حله','حاجات البيت'),
('كرسي','حاجات البيت'),
('طرابيزه','حاجات البيت'),
('سرير','حاجات البيت'),
('مخده','حاجات البيت'),
('بطانيه','حاجات البيت'),
('مروحه','حاجات البيت'),
('تكييف','حاجات البيت'),
('لمبه','حاجات البيت'),
('مفتاح','حاجات البيت'),
('باب','حاجات البيت'),
('شباك','حاجات البيت'),
('سلم','حاجات البيت'),
('مرايا','حاجات البيت'),
('مشط','حاجات البيت'),
('فرشاه','حاجات البيت'),
('صابونه','حاجات البيت'),
('فوطه','حاجات البيت'),
('شنطه','حاجات البيت'),
('ساعه','حاجات البيت'),
('محفظه','حاجات البيت'),
('قلم','حاجات البيت'),
('كراسه','حاجات البيت'),
('كتاب','حاجات البيت'),
('مقص','حاجات البيت'),
('مسطره','حاجات البيت'),
('شماعه','حاجات البيت'),
('شمسيه','حاجات البيت'),
('كوب','حاجات البيت'),
('مكنسه','حاجات البيت'),
('سله','حاجات البيت'),
('عربيه','مواصلات'),
('اتوبيس','مواصلات'),
('توك توك','مواصلات'),
('ميكروباص','مواصلات'),
('تاكسي','مواصلات'),
('مترو','مواصلات'),
('قطار','مواصلات'),
('طياره','مواصلات'),
('هليكوبتر','مواصلات'),
('مركب','مواصلات'),
('سفينه','مواصلات'),
('عجله','مواصلات'),
('موتوسيكل','مواصلات'),
('صاروخ','مواصلات'),
('لوري','مواصلات'),
('اسعاف','مواصلات'),
('شمس','طبيعة'),
('قمر','طبيعة'),
('نجمه','طبيعة'),
('سحابه','طبيعة'),
('مطر','طبيعة'),
('شتا','طبيعة'),
('شجره','طبيعة'),
('ورده','طبيعة'),
('نار','طبيعة'),
('ريح','طبيعة'),
('برق','طبيعة'),
('رعد','طبيعة'),
('بحر','طبيعة'),
('جبل','طبيعة'),
('صحراء','طبيعة'),
('نهر','طبيعة'),
('رمل','طبيعة'),
('قوس قزح','طبيعة'),
('ورقه','طبيعة'),
('بحيره','طبيعة'),
('كهف','طبيعة'),
('حجر','طبيعة'),
('شمعه','طبيعة'),
('بيت','أماكن'),
('مدرسه','أماكن'),
('جامع','أماكن'),
('كنيسه','أماكن'),
('مستشفي','أماكن'),
('سوق','أماكن'),
('ملعب','أماكن'),
('مطار','أماكن'),
('محطه','أماكن'),
('حديقه','أماكن'),
('برج','أماكن'),
('كوبري','أماكن'),
('نادي','أماكن'),
('سينما','أماكن'),
('مطعم','أماكن'),
('كافيه','أماكن'),
('صيدليه','أماكن'),
('بنك','أماكن'),
('مكتب','أماكن'),
('مزرعه','أماكن'),
('خيمه','أماكن'),
('مصنع','أماكن'),
('قميص','لبس وجسم'),
('بنطلون','لبس وجسم'),
('تيشيرت','لبس وجسم'),
('جاكيت','لبس وجسم'),
('جزمه','لبس وجسم'),
('شراب','لبس وجسم'),
('طرحه','لبس وجسم'),
('نظاره','لبس وجسم'),
('كاب','لبس وجسم'),
('شنب','لبس وجسم'),
('دقن','لبس وجسم'),
('شعر','لبس وجسم'),
('سنان','لبس وجسم'),
('عين','لبس وجسم'),
('ودن','لبس وجسم'),
('ايد','لبس وجسم'),
('رجل','لبس وجسم'),
('صباع','لبس وجسم'),
('لسان','لبس وجسم'),
('قلب','لبس وجسم'),
('رقبه','لبس وجسم'),
('وش','لبس وجسم'),
('ضهر','لبس وجسم'),
('كوره','لعب ورياضه'),
('سباحه','لعب ورياضه'),
('جري','لعب ورياضه'),
('ملاكمه','لعب ورياضه'),
('تنس','لعب ورياضه'),
('كورة سله','لعب ورياضه'),
('جمباز','لعب ورياضه'),
('شطرنج','لعب ورياضه'),
('كوتشينه','لعب ورياضه'),
('بلوت','لعب ورياضه'),
('استغمايه','لعب ورياضه'),
('كراسي','لعب ورياضه'),
('نطه حبل','لعب ورياضه'),
('زحليقه','لعب ورياضه'),
('مرجيجه','لعب ورياضه'),
('بازل','لعب ورياضه'),
('مكعبات','لعب ورياضه'),
('دكتور','شغل ومهن'),
('مهندس','شغل ومهن'),
('سواق','شغل ومهن'),
('طباخ','شغل ومهن'),
('نجار','شغل ومهن'),
('حلاق','شغل ومهن'),
('مدرس','شغل ومهن'),
('شرطي','شغل ومهن'),
('مطافي','شغل ومهن'),
('طيار','شغل ومهن'),
('فلاح','شغل ومهن'),
('صياد','شغل ومهن'),
('خياط','شغل ومهن'),
('سباك','شغل ومهن'),
('كهربائي','شغل ومهن'),
('رسام','شغل ومهن');
select count(*) as words from public.dg_bank;
create or replace function public.dg2_op_upsert(p_op jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; newops jsonb; has boolean;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into s from public.dg2 where id = 1 for update;
  if s.phase <> 'draw' or s.drawer <> public.my_seat() then return jsonb_build_object('ok', false, 'error', 'not_drawer'); end if;
  has := exists (select 1 from jsonb_array_elements(coalesce(s.ops, '[]'::jsonb)) o where o->>'id' = p_op->>'id');
  select coalesce(jsonb_agg(case when o->>'id' = p_op->>'id' then p_op else o end), '[]'::jsonb)
    into newops from jsonb_array_elements(coalesce(s.ops, '[]'::jsonb)) o;
  if not has then newops := newops || p_op; end if;
  update public.dg2 set ops = newops, updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.dg2_redo() returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare s public.dg2; n int; op jsonb; rest jsonb;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  select * into s from public.dg2 where id = 1 for update;
  if s.phase <> 'draw' or s.drawer <> public.my_seat() then return jsonb_build_object('ok', false, 'error', 'not_drawer'); end if;
  n := coalesce(jsonb_array_length(s.redo), 0);
  if n = 0 then return jsonb_build_object('ok', false, 'error', 'nothing'); end if;
  op := s.redo->(n - 1);
  select coalesce(jsonb_agg(t.o), '[]'::jsonb) into rest
    from jsonb_array_elements(s.redo) with ordinality t(o, i) where t.i < n;
  update public.dg2 set ops = coalesce(s.ops, '[]'::jsonb) || op, redo = rest, updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function public.dg2_op_upsert(jsonb), public.dg2_redo() to authenticated;
select 'dg2 installed' as r;
