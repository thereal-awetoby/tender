-- Tender schema. Run it in the Supabase SQL editor. It is safe to run more than once.
-- The app reads and writes these tables only on the server, with the service role key,
-- so row level security is on with no policies.

create extension if not exists pgcrypto;

-- The first build used tables with the same names and different columns.
-- Keep that data under new names so the tables below can be created.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'invoices' and column_name = 'freelancer_wallet'
  ) and to_regclass('public.invoices_v0') is null then
    alter table public.invoices rename to invoices_v0;
  end if;
  if to_regclass('public.quotes') is not null and to_regclass('public.quotes_v0') is null then
    alter table public.quotes rename to quotes_v0;
  end if;
end $$;

-- Invoices. The value in US dollars (usd_micros, 1 USD = 1,000,000) and the exchange rate are
-- locked when the invoice is created and never change.
create table if not exists public.invoices (
  id text primary key,
  recipient text not null,
  freelancer_name text not null,
  client_name text,
  description text not null,
  fiat_currency text not null check (fiat_currency in ('USD', 'NGN', 'EUR', 'GBP')),
  fiat_amount numeric(20, 2) not null check (fiat_amount > 0),
  fx_rate numeric(30, 12) not null check (fx_rate > 0),
  usd_micros bigint not null check (usd_micros > 0),
  locked_at timestamptz not null,
  auto_convert boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  paid_at timestamptz,
  paid_signature text,
  paid_quote_id uuid,
  due_date date,
  viewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Added after the first release: when payment is due, and when the client first opened the link.
alter table public.invoices add column if not exists due_date date;
alter table public.invoices add column if not exists viewed_at timestamptz;

-- Token amounts held for 5 minutes. Each quote has its own reference key, which the payment
-- transaction carries, so the payment can be found on-chain.
create table if not exists public.payment_quotes (
  id uuid primary key default gen_random_uuid(),
  invoice_id text not null references public.invoices (id) on delete cascade,
  mint text not null,
  symbol text not null,
  decimals integer not null check (decimals between 0 and 18),
  token_program text not null,
  price_usd text not null,
  amount_raw text not null,
  receive_mint text not null,
  receive_raw text not null,
  receive_decimals integer not null check (receive_decimals between 0 and 18),
  reference text not null unique,
  auto_convert boolean not null default false,
  expires_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'paid')),
  signature text,
  created_at timestamptz not null default now()
);

-- Public Pay Me pages, one per wallet.
create table if not exists public.profiles (
  wallet text primary key,
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  display_name text not null,
  bio text,
  default_currency text not null default 'USD' check (default_currency in ('USD', 'NGN', 'EUR', 'GBP')),
  auto_convert boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reusable invoices.
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  description text not null,
  fiat_currency text not null check (fiat_currency in ('USD', 'NGN', 'EUR', 'GBP')),
  fiat_amount numeric(20, 2) not null check (fiat_amount > 0),
  auto_convert boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists tender_invoices_recipient_idx on public.invoices (recipient, created_at desc);
create index if not exists tender_quotes_invoice_idx on public.payment_quotes (invoice_id, created_at desc);
create index if not exists tender_templates_owner_idx on public.templates (owner, created_at desc);

alter table public.invoices enable row level security;
alter table public.payment_quotes enable row level security;
alter table public.profiles enable row level security;
alter table public.templates enable row level security;

-- Added for the Android app: Expo push tokens, so a payment reaches the freelancer's phone.
create table if not exists public.push_tokens (
  token text primary key,
  wallet text not null,
  created_at timestamptz not null default now()
);

create index if not exists tender_push_tokens_wallet_idx on public.push_tokens (wallet);

alter table public.push_tokens enable row level security;
