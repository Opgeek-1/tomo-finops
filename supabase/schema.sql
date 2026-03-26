-- FinOps MVP: 交易表（用于 analytics + AI 查询）
-- 在 Supabase Dashboard -> SQL Editor 里执行这段即可

create extension if not exists pgcrypto;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  date timestamptz not null default now(),
  amount double precision not null,
  currency text not null,
  type text not null,
  category text not null,
  service_name text not null default 'Unknown Service',
  account text not null default 'default',
  project text,
  description text,
  raw_text text,
  created_at timestamptz not null default now()
);

create index if not exists transactions_date_idx on public.transactions (date);
create index if not exists transactions_type_idx on public.transactions (type);
create index if not exists transactions_category_idx on public.transactions (category);

-- 强约束：固定分类枚举 + 必填服务名称
alter table public.transactions add column if not exists service_name text;
update public.transactions set service_name = 'Unknown Service' where service_name is null or btrim(service_name) = '';
alter table public.transactions alter column service_name set not null;
create index if not exists transactions_service_name_idx on public.transactions (service_name);

-- ===== 支付轨道（Crypto / Fiat）=====
alter table public.transactions add column if not exists payment_rail text;
alter table public.transactions add column if not exists tx_hash text;
alter table public.transactions add column if not exists receipt_text text;
alter table public.transactions add column if not exists receipt_image_url text;

update public.transactions
set payment_rail = case
  when payment_rail in ('crypto', 'fiat') then payment_rail
  when lower(account) in ('dev', 'pushcar') then 'crypto'
  when lower(currency) = 'usdt' then 'crypto'
  else 'fiat'
end
where payment_rail is null or btrim(payment_rail) = '';

alter table public.transactions alter column payment_rail set default 'fiat';
alter table public.transactions alter column payment_rail set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'transactions_payment_rail_check'
  ) then
    alter table public.transactions
      add constraint transactions_payment_rail_check
      check (payment_rail in ('crypto', 'fiat'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'transactions_crypto_hash_required_check'
  ) then
    alter table public.transactions
      add constraint transactions_crypto_hash_required_check
      check (
        payment_rail <> 'crypto'
        or (tx_hash is not null and btrim(tx_hash) <> '')
      );
  end if;
end $$;

create index if not exists transactions_payment_rail_idx on public.transactions (payment_rail);
create index if not exists transactions_tx_hash_idx on public.transactions (tx_hash);

-- 历史数据归一化：把旧分类映射到固定 6 类，避免 check constraint 添加失败
update public.transactions
set category = case
  when category is null or btrim(category) = '' then 'Data & API'
  when lower(category) like '%cloud%' or lower(category) like '%infra%' or category ilike '%aws%' or category ilike '%gcp%' or category ilike '%azure%' or category ilike '%云%' then 'Cloud Infra'
  when lower(category) like '%web3%' or category ilike '%alchemy%' or category ilike '%infura%' or category ilike '%rpc%' or category ilike '%链%' then 'Web3 Infra'
  when lower(category) like '%dev%' or category ilike '%github%' or category ilike '%cursor%' or category ilike '%开发工具%' then 'Dev Tools'
  when lower(category) like '%growth%' or lower(category) like '%product%' or category ilike '%marketing%' or category ilike '%增长%' then 'Product & Growth'
  when lower(category) like '%ops%' or lower(category) like '%collaboration%' or category ilike '%协作%' or category ilike '%办公%' or category ilike '%notion%' or category ilike '%slack%' then 'Ops & Collaboration'
  when lower(category) like '%api%' or lower(category) like '%data%' or category ilike '%openai%' or category ilike '%数据%' or category ilike '%服务%' then 'Data & API'
  else 'Data & API'
end;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'transactions_fixed_category_check'
  ) then
    alter table public.transactions
      add constraint transactions_fixed_category_check
      check (
        category in (
          'Cloud Infra',
          'Web3 Infra',
          'Dev Tools',
          'Product & Growth',
          'Ops & Collaboration',
          'Data & API'
        )
      );
  end if;
end $$;

-- ===== FinOps Copilot: 统一币种视图（把 CNY/USDT 转到 USD）=====
alter table public.transactions add column if not exists amount_usd double precision;
alter table public.transactions add column if not exists fx_rate double precision;

-- 兑换率：1 from_currency = rate to_currency
create table if not exists public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  from_currency text not null,
  to_currency text not null default 'USD',
  rate double precision not null,
  created_at timestamptz not null default now(),
  unique (date, from_currency, to_currency)
);

create index if not exists exchange_rates_date_idx on public.exchange_rates (date);
create index if not exists exchange_rates_from_idx on public.exchange_rates (from_currency);

-- ===== 开发月度费用（矩阵表归一化后）=====
create table if not exists public.dev_monthly_costs (
  id uuid primary key default gen_random_uuid(),
  year int not null,
  month int not null,
  vendor text not null,
  amount_usd double precision not null default 0,
  source text not null default 'sheet_import',
  created_at timestamptz not null default now(),
  unique (year, month, vendor, source)
);

create index if not exists dev_monthly_costs_ym_idx on public.dev_monthly_costs (year, month);
create index if not exists dev_monthly_costs_vendor_idx on public.dev_monthly_costs (vendor);

-- ===== 总余额快照 =====
create table if not exists public.balance_snapshots (
  id uuid primary key default gen_random_uuid(),
  snapshot_at timestamptz not null default now(),
  wage_usd double precision not null default 0,
  dev_usd double precision not null default 0,
  pushcar_usd double precision not null default 0,
  total_usd double precision not null default 0,
  source text not null default 'sheet_import'
);

create index if not exists balance_snapshots_time_idx on public.balance_snapshots (snapshot_at desc);

-- ===== 团队与成员（Onboarding + 权限管理）=====
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid,
  email text not null,
  full_name text,
  role text not null default 'member',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_id, email)
);

create index if not exists team_members_team_idx on public.team_members (team_id);
create index if not exists team_members_user_idx on public.team_members (user_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'team_members_role_check'
  ) then
    alter table public.team_members
      add constraint team_members_role_check
      check (role in ('owner', 'admin', 'member', 'viewer'));
  end if;
end $$;


