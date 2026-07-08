-- LearnPerk schema — Architecture v2.1
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New query → paste → Run).
-- Tables: profiles, videos, offers, lp_transactions, pending_sessions, sync_log.

-- ---------------------------------------------------------------------------
-- profiles  (the v2.1 `users` table, keyed to Supabase Auth)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  name           varchar    not null default '',
  email          varchar    not null default '',
  lp_balance     integer    not null default 0 check (lp_balance >= 0),
  category_prefs varchar[]   not null default '{}',          -- LRU, capped at 5 in app code
  is_new_user    boolean    not null default true,
  watch_history  uuid[]     not null default '{}',
  txn_history    jsonb      not null default '[]',           -- last 20, display only
  session_count  integer    not null default 0,
  last_seen_at   timestamptz,
  lp_expires_at  timestamptz not null default (now() + interval '12 months'),
  status         varchar    not null default 'active',       -- 'active' | 'deleted'
  deleted_at     timestamptz,
  profile_status varchar    not null default 'creating',     -- 'creating' | 'ready'
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- videos
-- ---------------------------------------------------------------------------
create table if not exists public.videos (
  video_id     uuid primary key default gen_random_uuid(),
  title        varchar not null,
  category     varchar not null,
  duration_sec integer not null,
  lp_reward    integer not null,
  youtube_id   varchar,                                       -- YouTube video id (embedded player)
  asset_path   varchar,                                       -- CDN path (alt to YouTube)
  partner_id   varchar,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- offers
-- ---------------------------------------------------------------------------
create table if not exists public.offers (
  offer_id        uuid primary key default gen_random_uuid(),
  partner_id      varchar not null,
  partner_label   varchar not null,
  title           varchar not null,
  lp_cost         integer not null check (lp_cost between 10 and 10000),
  category        varchar not null default 'general',
  valid_until     date    not null,
  stock_count     integer not null default 0 check (stock_count >= 0),
  redeemed_count  integer not null default 0,
  last_redeemed_at timestamptz,
  last_synced_at  timestamptz,
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- lp_transactions  (global audit log)
-- ---------------------------------------------------------------------------
create table if not exists public.lp_transactions (
  txn_id           uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  type             varchar not null,   -- earn|redeem|refund|bonus|adjustment|forfeiture
  lp_delta         integer not null,
  lp_balance_after integer not null,
  source_type      varchar,            -- 'video' | 'offer'
  source_id        uuid,
  status           varchar not null default 'success',  -- 'success' | 'failed'
  reason           varchar,            -- for adjustment / forfeiture
  partner_id       varchar,
  created_at       timestamptz not null default now()
);
create index if not exists lp_transactions_user_idx
  on public.lp_transactions (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- pending_sessions  (crash-protection checkpoints)
-- ---------------------------------------------------------------------------
create table if not exists public.pending_sessions (
  checkpoint_id     uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  video_id          uuid not null,
  lp_earned         integer not null,
  session_watch_sec integer not null,
  resolved          boolean not null default false,
  created_at        timestamptz not null default now()
);
create index if not exists pending_sessions_unresolved_idx
  on public.pending_sessions (user_id) where resolved = false;

-- ---------------------------------------------------------------------------
-- sync_log  (ops monitoring)
-- ---------------------------------------------------------------------------
create table if not exists public.sync_log (
  log_id        uuid primary key default gen_random_uuid(),
  partner_id    varchar not null,
  synced_at     timestamptz not null default now(),
  success       boolean not null,
  rows_affected integer not null default 0,
  error_message varchar
);

-- ---------------------------------------------------------------------------
-- Auto-create a profile row when a user signs up (Gap 1 / 29).
-- SECURITY DEFINER so it can write past RLS.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, profile_status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email,''), '@', 1)),
    'ready'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.lp_transactions  enable row level security;
alter table public.pending_sessions enable row level security;
alter table public.videos           enable row level security;
alter table public.offers           enable row level security;
alter table public.sync_log         enable row level security;

-- Users read/update only their own profile.
create policy "own profile read"   on public.profiles for select using (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Users read their own ledger / checkpoints.
create policy "own txns read"       on public.lp_transactions  for select using (auth.uid() = user_id);
create policy "own checkpoints read" on public.pending_sessions for select using (auth.uid() = user_id);

-- Catalogue is readable by any signed-in user.
create policy "videos read" on public.videos for select using (auth.role() = 'authenticated');
create policy "offers read" on public.offers for select using (auth.role() = 'authenticated');

-- sync_log: no policy → only the service-role key (server) can touch it.

-- ---------------------------------------------------------------------------
-- Seed offers (videos are seeded separately with verified YouTube ids).
-- ---------------------------------------------------------------------------
insert into public.offers (partner_id, partner_label, title, lp_cost, category, valid_until, stock_count, redeemed_count)
values
  ('gvb',     'GVB',          '€2 off a day ticket',           60,  'travel',    now() + interval '30 days', 5,  0),
  ('gvb',     'GVB',          'Tram museum entry',             120, 'lifestyle', now() + interval '60 days', 2,  0),
  ('gvb',     'GVB',          'Free 1-hour journey extension', 30,  'travel',    now() + interval '45 days', 8,  0),
  ('foodco',  'Albert Heijn', '€1 coffee',                     40,  'food',      now() + interval '10 days', 0,  31),
  ('pathe',   'Pathé',        '€3 off a cinema ticket',        200, 'lifestyle', now() + interval '90 days', 9,  4),
  ('foodco',  'FoodCo',       '10% off lunch',                 80,  'food',      now() + interval '20 days', 12, 7),
  -- Shoppable partners: redeeming hands the rider store credit they spend in a
  -- mock storefront (/shop/amazon, /shop/bol, /shop/jhoop) with a mock payment.
  ('amazon',  'Amazon.nl',    '€10 Amazon.nl shopping credit', 500, 'lifestyle', now() + interval '30 days', 20, 0),
  ('bol',     'bol.com',      '€12 bol.com shopping credit',   600, 'lifestyle', now() + interval '30 days', 20, 0),
  ('jhoop',   'jhoop',        '€15 jhoop fashion voucher',     750, 'lifestyle', now() + interval '30 days', 20, 0)
on conflict do nothing;
