-- =========================================================
-- Xl7 migration m1 — messenger layer + seat-lock hardening
-- =========================================================

-- ---------- messages: messenger columns ----------
alter table public.messages
  add column if not exists reply_to uuid,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_all boolean not null default false,
  add column if not exists hidden_for int[] not null default '{}'::int[],
  add column if not exists pinned_at timestamptz,
  add column if not exists starred_by int[] not null default '{}'::int[],
  add column if not exists reactions jsonb not null default '{}'::jsonb,
  add column if not exists forwarded_from int,
  add column if not exists meta jsonb not null default '{}'::jsonb;

create index if not exists messages_pinned_idx on public.messages (pinned_at desc nulls last);

-- ---------- read state (ticks + unread divider) ----------
create table if not exists public.read_state (
  seat int primary key references public.seats(id),
  last_read_at timestamptz not null default now()
);
alter table public.read_state enable row level security;
drop policy if exists read_state_read on public.read_state;
create policy read_state_read on public.read_state for select to authenticated using (public.is_member());

create or replace function public.mark_read() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me int; t timestamptz := now();
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  me := public.my_seat();
  insert into public.read_state(seat, last_read_at) values (me, t)
    on conflict (seat) do update set last_read_at = greatest(public.read_state.last_read_at, t);
  return jsonb_build_object('ok', true, 'at', t);
end $$;

-- ---------- message actions (react / star / pin / edit / delete / hide) ----------
create or replace function public.msg_action(p_id uuid, p_action text, p_value text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me int; m public.messages; r jsonb;
begin
  if not public.is_member() then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  me := public.my_seat();
  select * into m from public.messages where id = p_id;
  if m.id is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;

  if p_action = 'react' then
    r := coalesce(m.reactions, '{}'::jsonb);
    if p_value is null or p_value = '' then r := r - (me::text);
    else r := jsonb_set(r, array[me::text], to_jsonb(p_value), true); end if;
    update public.messages set reactions = r where id = p_id;

  elsif p_action = 'star' then
    if me = any(m.starred_by) then
      update public.messages set starred_by = array_remove(m.starred_by, me) where id = p_id;
    else
      update public.messages set starred_by = m.starred_by || me where id = p_id;
    end if;

  elsif p_action = 'pin' then
    if m.pinned_at is not null then update public.messages set pinned_at = null where id = p_id;
    else update public.messages set pinned_at = now() where id = p_id; end if;

  elsif p_action = 'hide' then
    if not (me = any(m.hidden_for)) then
      update public.messages set hidden_for = m.hidden_for || me where id = p_id;
    end if;

  elsif p_action = 'edit' then
    if m.seat <> me then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
    if m.deleted_all then return jsonb_build_object('ok', false, 'error', 'deleted'); end if;
    if p_value is null or length(btrim(p_value)) = 0 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
    update public.messages set body = p_value, edited_at = now() where id = p_id;

  elsif p_action = 'delete_all' then
    if m.seat <> me then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
    update public.messages
       set deleted_all = true, body = null, media_path = null, media_name = null,
           reactions = '{}'::jsonb, pinned_at = null, meta = '{}'::jsonb
     where id = p_id;

  else
    return jsonb_build_object('ok', false, 'error', 'bad_action');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- search ----------
create or replace function public.search_msgs(p_q text, p_limit int default 40) returns setof public.messages
language sql stable security definer set search_path = public, pg_temp as $$
  select * from public.messages
   where public.is_member()
     and not deleted_all
     and not (public.my_seat() = any(hidden_for))
     and p_q is not null and length(btrim(p_q)) > 0
     and coalesce(body, '') ilike '%' || btrim(p_q) || '%'
   order by created_at desc
   limit least(coalesce(p_limit, 40), 100);
$$;

-- =========================================================
-- seat lock hardening
-- =========================================================

-- a seat is taken once it has a name. Clearing a device never frees it.
create table if not exists public.devices (
  id text primary key,
  seat int references public.seats(id) on delete cascade,
  uid uuid,
  label text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
alter table public.devices enable row level security;
drop policy if exists devices_read on public.devices;
create policy devices_read on public.devices for select to authenticated using (public.is_member());

create table if not exists public.auth_log (
  id bigserial primary key,
  ts timestamptz not null default now(),
  action text not null,
  ok boolean not null,
  note text,
  uid uuid,
  device text,
  ip text
);
alter table public.auth_log enable row level security;
drop policy if exists auth_log_read on public.auth_log;
create policy auth_log_read on public.auth_log for select to authenticated using (public.is_member());

create or replace function public.req_ip() returns text
language sql stable as $$
  select coalesce(
    split_part(coalesce(current_setting('request.headers', true), '{}')::json->>'x-forwarded-for', ',', 1),
    'unknown');
$$;

create or replace function public.log_auth(p_action text, p_ok boolean, p_note text default null, p_device text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.auth_log(action, ok, note, uid, device, ip)
  values (p_action, p_ok, p_note, auth.uid(), p_device, public.req_ip());
end $$;

-- returns retry_after seconds when the caller is over the limit
create or replace function public.rl_block(p_device text default null) returns int
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare n int; first_ts timestamptz;
begin
  select count(*), min(ts) into n, first_ts
    from public.auth_log
   where ok = false and ts > now() - interval '15 minutes'
     and (ip = public.req_ip() or (p_device is not null and device = p_device));
  if n >= 10 then
    return greatest(30, ceil(extract(epoch from (first_ts + interval '15 minutes' - now())))::int);
  end if;
  return 0;
end $$;

-- ---------- gate ----------
drop function if exists public.check_pass(text);
create or replace function public.check_pass(p_pass text, p_device text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare cfg public.app_config; taken int; blk int;
begin
  blk := public.rl_block(p_device);
  if blk > 0 then
    perform public.log_auth('check_pass', false, 'rate_limited', p_device);
    return jsonb_build_object('ok', false, 'error', 'rate_limited', 'retry_after', blk);
  end if;
  select * into cfg from public.app_config where id = 1;
  if cfg.id is null then return jsonb_build_object('ok', false, 'error', 'no_config'); end if;
  if p_pass is null or crypt(p_pass, cfg.pass_hash) <> cfg.pass_hash then
    perform public.log_auth('check_pass', false, 'bad_password', p_device);
    return jsonb_build_object('ok', false, 'error', 'bad_password');
  end if;
  select count(*) into taken from public.seats where name is not null;
  perform public.log_auth('check_pass', true, null, p_device);
  if p_device is not null then
    insert into public.devices(id, seat, uid, last_seen)
    values (p_device, public.my_seat(), auth.uid(), now())
    on conflict (id) do update set uid = excluded.uid, last_seen = now(),
      seat = coalesce(excluded.seat, public.devices.seat);
  end if;
  return jsonb_build_object('ok', true, 'taken', taken, 'locked', taken >= 2,
    'member', public.is_member(), 'seat', public.my_seat());
end $$;

drop function if exists public.claim_seat(text, text, text);
create or replace function public.claim_seat(p_pass text, p_name text, p_code text, p_device text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare cfg public.app_config; sid int; s public.seats; blk int;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'no_auth'); end if;
  blk := public.rl_block(p_device);
  if blk > 0 then
    perform public.log_auth('claim_seat', false, 'rate_limited', p_device);
    return jsonb_build_object('ok', false, 'error', 'rate_limited', 'retry_after', blk);
  end if;
  select * into cfg from public.app_config where id = 1;
  if cfg.id is null then return jsonb_build_object('ok', false, 'error', 'no_config'); end if;
  if p_pass is null or crypt(p_pass, cfg.pass_hash) <> cfg.pass_hash then
    perform public.log_auth('claim_seat', false, 'bad_password', p_device);
    return jsonb_build_object('ok', false, 'error', 'bad_password');
  end if;
  if public.is_member() then
    return jsonb_build_object('ok', true, 'existing', true, 'seat', public.my_seat());
  end if;
  if p_name is null or length(btrim(p_name)) < 2 then return jsonb_build_object('ok', false, 'error', 'bad_name'); end if;
  if p_code is null or length(btrim(p_code)) < 6 then return jsonb_build_object('ok', false, 'error', 'short_code'); end if;
  select id into sid from public.seats
   where name is null and coalesce(array_length(uids, 1), 0) = 0
   order by id limit 1 for update;
  if sid is null then
    perform public.log_auth('claim_seat', false, 'locked', p_device);
    return jsonb_build_object('ok', false, 'error', 'locked');
  end if;
  update public.seats
     set name = btrim(p_name), code_hash = crypt(btrim(p_code), gen_salt('bf', 10)),
         uids = array[auth.uid()], created_at = now(), last_seen = now()
   where id = sid returning * into s;
  if p_device is not null then
    insert into public.devices(id, seat, uid, last_seen) values (p_device, s.id, auth.uid(), now())
    on conflict (id) do update set seat = excluded.seat, uid = excluded.uid, last_seen = now();
  end if;
  perform public.log_auth('claim_seat', true, 'seat ' || s.id, p_device);
  return jsonb_build_object('ok', true, 'existing', false, 'seat', s.id, 'name', s.name);
end $$;

drop function if exists public.reclaim_seat(text, text, text);
create or replace function public.reclaim_seat(p_pass text, p_name text, p_code text, p_device text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare cfg public.app_config; s public.seats; nu uuid[]; devs int; blk int;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'no_auth'); end if;
  blk := public.rl_block(p_device);
  if blk > 0 then
    perform public.log_auth('reclaim_seat', false, 'rate_limited', p_device);
    return jsonb_build_object('ok', false, 'error', 'rate_limited', 'retry_after', blk);
  end if;
  select * into cfg from public.app_config where id = 1;
  if cfg.id is null or p_pass is null or crypt(p_pass, cfg.pass_hash) <> cfg.pass_hash then
    perform public.log_auth('reclaim_seat', false, 'bad_password', p_device);
    return jsonb_build_object('ok', false, 'error', 'bad_password');
  end if;
  select * into s from public.seats
   where name is not null and lower(btrim(name)) = lower(btrim(coalesce(p_name, ''))) limit 1 for update;
  if s.id is null then
    perform public.log_auth('reclaim_seat', false, 'no_seat', p_device);
    return jsonb_build_object('ok', false, 'error', 'no_seat');
  end if;
  if s.code_hash is null or crypt(btrim(coalesce(p_code, '')), s.code_hash) <> s.code_hash then
    perform public.log_auth('reclaim_seat', false, 'bad_code seat ' || s.id, p_device);
    return jsonb_build_object('ok', false, 'error', 'bad_code');
  end if;
  -- device budget: 4 devices per seat; a device already bound to the seat is always welcome
  select count(*) into devs from public.devices where seat = s.id and id <> coalesce(p_device, '');
  if devs >= 4 and not (auth.uid() = any(s.uids)) then
    perform public.log_auth('reclaim_seat', false, 'device_limit seat ' || s.id, p_device);
    return jsonb_build_object('ok', false, 'error', 'device_limit');
  end if;
  select array_agg(distinct u) into nu from unnest(s.uids || array[auth.uid()]) u;
  update public.seats set uids = nu, last_seen = now() where id = s.id;
  if p_device is not null then
    insert into public.devices(id, seat, uid, last_seen) values (p_device, s.id, auth.uid(), now())
    on conflict (id) do update set seat = excluded.seat, uid = excluded.uid, last_seen = now();
  end if;
  perform public.log_auth('reclaim_seat', true, 'seat ' || s.id, p_device);
  return jsonb_build_object('ok', true, 'seat', s.id, 'name', s.name);
end $$;

-- keep the identity count honest everywhere
create or replace function public.site_state() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare taken int;
begin
  select count(*) into taken from public.seats where name is not null;
  return jsonb_build_object(
    'taken', taken,
    'locked', taken >= 2,
    'member', public.is_member(),
    'seat', public.my_seat(),
    'devices', (select count(*) from public.devices where seat = public.my_seat())
  );
end $$;
