-- yarikuri: データベース定義
-- 新しいSupabaseプロジェクトの「SQL Editor」で、このファイルの内容を1回だけ実行する。

-- ================================
-- テーブル
-- ================================

create table categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  type text not null check (type in ('expense', 'income')),
  archived boolean not null default false,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, type, name),
  unique (id, user_id, type)
);

-- 支出と臨時収入。固定費と毎月の収入はrecurring_itemsで扱う。
create table entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid not null,
  type text not null check (type in ('expense', 'income')),
  amount integer not null check (amount > 0),
  name text check (char_length(name) <= 100),
  occurred_on date not null,
  client_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- 追加ボタンの連打で二重に記録されるのを防ぐ
  unique (user_id, client_id),
  -- 他人のカテゴリや、種別の違うカテゴリとは結びつけられない
  foreign key (category_id, user_id, type) references categories (id, user_id, type)
);
create index entries_user_date_idx on entries (user_id, occurred_on desc);

-- 毎月の収入と固定費。to_monthは最後に適用する月(空なら継続中)。
create table recurring_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'fixed')),
  name text not null check (char_length(name) between 1 and 50),
  amount integer not null check (amount > 0),
  from_month date not null check (extract(day from from_month) = 1),
  to_month date check (extract(day from to_month) = 1 and to_month >= from_month),
  created_at timestamptz not null default now()
);
create index recurring_items_user_idx on recurring_items (user_id);

create table savings_goal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 30),
  target integer not null check (target > 0),
  deadline date not null,
  start_date date not null,
  start_amount integer not null default 0 check (start_amount >= 0),
  check (deadline > start_date)
);

-- 貯金への入金。取り崩しはマイナスで記録する。
create table savings_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  amount integer not null check (amount <> 0),
  deposited_on date not null,
  client_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);

-- ウィジェットとショートカットの鍵。鍵そのものは保存せず、ハッシュだけを持つ。
create table access_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('widget', 'shortcut')),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  unique (user_id, kind)
);

-- ================================
-- 権限: ログインした本人の行だけを読み書きできる
-- ================================

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'entries', 'recurring_items', 'savings_goal', 'savings_deposits', 'access_tokens']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format(
      'create policy "own rows" on %I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ================================
-- 集計
-- ================================

-- 予算計算に使う値を集める。呼び出した人の権限で動くので、他人のIDを渡しても空になる。
create function build_inputs(p_user uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with d as (
    select
      (now() at time zone 'Asia/Tokyo')::date as today,
      date_trunc('month', now() at time zone 'Asia/Tokyo')::date as first,
      (date_trunc('month', now() at time zone 'Asia/Tokyo') + interval '1 month')::date as next
  )
  select jsonb_build_object(
    'today', d.today,
    'income', (select coalesce(sum(r.amount), 0) from public.recurring_items r
      where r.user_id = p_user and r.type = 'income'
        and r.from_month <= d.first and (r.to_month is null or r.to_month >= d.first)),
    'fixed', (select coalesce(sum(r.amount), 0) from public.recurring_items r
      where r.user_id = p_user and r.type = 'fixed'
        and r.from_month <= d.first and (r.to_month is null or r.to_month >= d.first)),
    'extraIncome', (select coalesce(sum(e.amount), 0) from public.entries e
      where e.user_id = p_user and e.type = 'income'
        and e.occurred_on >= d.first and e.occurred_on < d.next),
    'expenses', (select coalesce(jsonb_agg(jsonb_build_object('date', e.occurred_on, 'amount', e.amount)), '[]')
      from public.entries e
      where e.user_id = p_user and e.type = 'expense'
        and e.occurred_on >= d.first and e.occurred_on < d.next),
    'goal', (select jsonb_build_object('title', g.title, 'target', g.target, 'deadline', g.deadline,
        'startDate', g.start_date, 'startAmount', g.start_amount)
      from public.savings_goal g where g.user_id = p_user),
    'deposits', (select coalesce(jsonb_agg(jsonb_build_object('date', s.deposited_on, 'amount', s.amount)), '[]')
      from public.savings_deposits s where s.user_id = p_user)
  )
  from d;
$$;

create function overview_inputs()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select public.build_inputs(auth.uid()) $$;

-- 毎月の収入・固定費を今月から変更する。先月までの額は履歴として残す。
create function change_recurring(p_id uuid, p_name text, p_amount integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_first date := date_trunc('month', now() at time zone 'Asia/Tokyo')::date;
  v_item public.recurring_items;
begin
  select * into v_item from public.recurring_items
  where id = p_id and to_month is null for update;
  if not found then return false; end if;

  if v_item.from_month >= v_first then
    update public.recurring_items set name = p_name, amount = p_amount where id = p_id;
  else
    update public.recurring_items set to_month = (v_first - interval '1 month')::date where id = p_id;
    insert into public.recurring_items (type, name, amount, from_month)
    values (v_item.type, p_name, p_amount, v_first);
  end if;
  return true;
end;
$$;

-- ================================
-- 鍵で使う関数(ウィジェット・ショートカット用)
-- ================================

create function token_owner(p_token text, p_kind text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select user_id from public.access_tokens
  where kind = p_kind and token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

create function widget_inputs(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.token_owner(p_token, 'widget');
begin
  if v_user is null then return null; end if;
  return public.build_inputs(v_user);
end;
$$;

create function shortcut_categories(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.token_owner(p_token, 'shortcut');
begin
  if v_user is null then return null; end if;
  return (
    select coalesce(jsonb_agg(c.name order by c.sort, c.created_at, c.name), '[]')
    from public.categories c
    where c.user_id = v_user and c.type = 'expense' and not c.archived
  );
end;
$$;

create function shortcut_add(p_token text, p_category text, p_amount integer, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.token_owner(p_token, 'shortcut');
  v_category uuid;
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'reason', 'token');
  end if;

  select c.id into v_category from public.categories c
  where c.user_id = v_user and c.type = 'expense' and not c.archived and c.name = p_category;
  if v_category is null then
    return jsonb_build_object('ok', false, 'reason', 'category');
  end if;

  insert into public.entries (user_id, category_id, type, amount, name, occurred_on)
  values (v_user, v_category, 'expense', p_amount, nullif(btrim(p_name), ''),
    (now() at time zone 'Asia/Tokyo')::date);

  return jsonb_build_object('ok', true, 'inputs', public.build_inputs(v_user));
end;
$$;

revoke execute on function
  build_inputs(uuid), overview_inputs(), change_recurring(uuid, text, integer), token_owner(text, text),
  widget_inputs(text), shortcut_categories(text), shortcut_add(text, text, integer, text)
from public, anon, authenticated;
grant execute on function build_inputs(uuid), overview_inputs(), change_recurring(uuid, text, integer) to authenticated;
grant execute on function
  widget_inputs(text), shortcut_categories(text), shortcut_add(text, text, integer, text)
to anon;
