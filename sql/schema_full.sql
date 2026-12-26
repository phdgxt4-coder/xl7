-- =========================================================
-- Xl7 — المخطط الكامل لقاعدة البيانات (نسخة موثقة من المشروع الحي)
-- المصدر: مشروع Supabase tmxvjezrydvuncpgeidg، مستخرج من information_schema/pg_catalog
-- الغرض: توثيق المخطط + إمكانية إنشاء بيئة اختبار مطابقة
-- ملاحظة: أجسام الدوال (function bodies) تُضاف في الجزء الثاني من الملف
--        (pg_get_functiondef) — الأسماء والتواقيع كلها مسجلة تحت.
-- =========================================================

-- ---------- الجداول (26) ----------
create table if not exists public.app_config (id int primary key default 1, pass_hash text not null, updated_at timestamptz not null default now(), sticker_owner_seat int);
create table if not exists public.auth_log (id bigint primary key default nextval('auth_log_id_seq'::regclass), ts timestamptz not null default now(), action text not null, ok boolean not null, note text, uid uuid, device text, ip text);
create table if not exists public.call_config (id int primary key default 1, turn jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.chat_settings (id int primary key default 1, wallpaper jsonb not null default '{"id": "midnight", "type": "preset"}'::jsonb, updated_at timestamptz not null default now(), updated_by int, reset_at timestamptz);
create table if not exists public.devices (id text primary key, seat int, uid uuid, label text, first_seen timestamptz not null default now(), last_seen timestamptz not null default now());
create table if not exists public.dg2 (id int primary key, phase text not null default 'idle', round int not null default 0, rounds int not null default 4, drawer int, word text, cat text, revealed int[] not null default '{}', choices text[] not null default '{}', deadline timestamptz, started_at timestamptz, scores jsonb not null default '{"1": 0, "2": 0}'::jsonb, guessed int[] not null default '{}', ops jsonb not null default '[]'::jsonb, redo jsonb not null default '[]'::jsonb, history jsonb not null default '[]'::jsonb, chat jsonb not null default '[]'::jsonb, last_word text, updated_at timestamptz not null default now());
create table if not exists public.dg_bank (word text primary key, cat text not null);
create table if not exists public.dg_secret (id int primary key default 1, drawer int, word text, used int[] not null default '{}');
create table if not exists public.dg_words (id bigint primary key default nextval('dg_words_id_seq'::regclass), word text not null unique);
create table if not exists public.games (id text primary key, game text not null, state jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.messages (id uuid primary key default gen_random_uuid(), seat int not null, author_uid uuid not null default auth.uid(), author_name text not null, kind text not null default 'text', body text, media_path text, media_name text, media_type text, media_size bigint, created_at timestamptz not null default now(), reply_to uuid, edited_at timestamptz, deleted_all boolean not null default false, hidden_for int[] not null default '{}', pinned_at timestamptz, starred_by int[] not null default '{}', reactions jsonb not null default '{}'::jsonb, forwarded_from int, meta jsonb not null default '{}'::jsonb);
create table if not exists public.mora_content (id int primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.mq_questions (id bigint primary key default nextval('mq_questions_id_seq'::regclass), q text not null, opts jsonb not null, correct int not null, cat text);
create table if not exists public.mq_state (id int primary key default 1, qid int, turn int default 1, scores jsonb default '{"1": 0, "2": 0}'::jsonb, round int default 0, status text default 'idle', last_answer int, last_correct int);
create table if not exists public.pass_state (key text primary key, fails int not null default 0, stage int not null default 0, lock_until timestamptz, updated_at timestamptz not null default now());
create table if not exists public.push_config (id int primary key default 1, public_key text, subject text default 'mailto:xl7@example.com', updated_at timestamptz not null default now(), private_key text, dispatch_token text);
create table if not exists public.push_probe (id uuid primary key default gen_random_uuid(), seat int, kind text, body text, author_name text);
create table if not exists public.push_subs (id bigint primary key default nextval('push_subs_id_seq'::regclass), seat int, endpoint text not null unique, p256dh text not null, auth text not null, ua text, created_at timestamptz not null default now());
create table if not exists public.read_state (seat int primary key, last_read_at timestamptz not null default now());
create table if not exists public.seats (id int primary key, name text, code_hash text, uids uuid[] not null default '{}'::uuid[], created_at timestamptz, last_seen timestamptz);
create table if not exists public.sticker_events (id bigint primary key default nextval('sticker_events_id_seq'::regclass), seat int not null, sticker_id uuid not null, kind text not null, at timestamptz not null default now());
create table if not exists public.sticker_packs (id uuid primary key default gen_random_uuid(), seat int, name text not null, kind text not null default 'custom', cover text, source_url text, created_at timestamptz not null default now());
create table if not exists public.stickers (id uuid primary key default gen_random_uuid(), pack_id uuid not null, name text not null, body text, path text, url text, animated boolean not null default false, created_at timestamptz not null default now());

-- ---------- الفهارس الإضافية ----------
create index if not exists messages_created_idx on public.messages using btree (created_at desc);
create index if not exists messages_pinned_idx on public.messages using btree (pinned_at desc nulls last);

-- ---------- سياسات RLS ----------
-- تعتمد على الدالتين is_member() و my_seat()، فيجب إنشاؤهما أولًا.
create policy cs_read on public.chat_settings for select to authenticated using (is_member());
create policy cs_write on public.chat_settings for update to authenticated using (is_member()) with check (is_member());
create policy games_read on public.games for select to authenticated using (is_member());
create policy games_write on public.games for insert to authenticated with check (is_member());
create policy games_update on public.games for update to authenticated using (is_member()) with check (is_member());
create policy mora_content_read on public.mora_content for select to authenticated, anon using (true);
create policy mora_content_write on public.mora_content for all to authenticated using (((auth.jwt() ->> 'email') = 'mora-admin@mora-xl7.local')) with check (((auth.jwt() ->> 'email') = 'mora-admin@mora-xl7.local'));
create policy messages_read on public.messages for select to authenticated using (is_member());
create policy messages_insert on public.messages for insert to authenticated with check ((is_member() and (author_uid = auth.uid()) and (seat = my_seat())));
create policy messages_delete on public.messages for delete to authenticated using ((is_member() and (author_uid = auth.uid())));
create policy read_state_read on public.read_state for select to authenticated using (is_member());
create policy devices_read on public.devices for select to authenticated using (is_member());
create policy auth_log_read on public.auth_log for select to authenticated using (is_member());
create policy sp_read on public.sticker_packs for select to authenticated using (is_member());
create policy st_read on public.stickers for select to authenticated using (is_member());
create policy se_read on public.sticker_events for select to authenticated using (is_member());

-- ---------- الدوال المطلوبة (53) ----------
-- الأجسام متاحة من pg_get_functiondef (انظر الجزء الثاني أدناه).
-- site_state(), is_member(), my_seat(), members(), mark_read(), msg_action(uuid,text,text), search_msgs(text,int),
-- check_pass(text,text), claim_seat(text,text,text,text), reclaim_seat(text,text,text,text), pass_lock_seconds(int), rl_block(text),
-- req_ip(), log_auth(text,boolean,text,text),
-- call_ice(), push_public(), push_sub(text,text,text,text), push_drop(text), push_dispatch(text), xl7_push_hook(),
-- sticker_perms(), sticker_owner(), sticker_pack_new(text,text,jsonb,text), sticker_pack_del(uuid), sticker_add(uuid,text,text,boolean),
-- sticker_copy(uuid), stickers_all(), sticker_use(uuid), sticker_fav(uuid,boolean), sticker_marks(),
-- mq_start(), mq_answer(int),
-- dg_state(), dg_start(), dg_guess(text),
-- dg2_* (23 دالة: start, pick, guess, say, op, op_upsert, clear, tick, leave, norm, bare, redo, view, pick_words, begin_round, round_end, undo, ...)

-- ---------- Bucket التخزين ----------
-- bucket باسم media، خاص (private)، والوصول بروابط موقعة فقط.
-- المجلدات المستخدمة: chat/ (رسايل)، stickers/ (ستيكرات)، voice/ (فويس).
