-- Solana Invoice schema
-- Run this in the Supabase SQL editor (or via psql) before using the app.

create extension if not exists pgcrypto;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  freelancer_name text not null,
  client_name text not null,
  description text not null default '',
  currency text not null check (currency in ('USD', 'NGN', 'EUR', 'GBP')),
  amount_fiat numeric(20, 2) not null check (amount_fiat > 0),
  fx_rate numeric(30, 12) not null check (fx_rate > 0),  -- fiat units per 1 USD, locked at creation
  usd_micros bigint not null check (usd_micros > 0),       -- SOURCE OF TRUTH: invoice value in USD micros
  freelancer_wallet text not null,
  auto_convert_usdc boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  paid_at timestamptz,
  paid_signature text,
  paid_mint text,
  paid_amount_raw text,
  paid_amount_display text
);

comment on column public.invoices.usd_micros is 'Invoice value in USD micros (1 USD = 1,000,000). Source of truth — no floats.';
comment on column public.invoices.fx_rate is 'Fiat units per 1 USD at creation time. Locked, never updated.';

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  token_mint text not null,
  token_symbol text not null,
  token_decimals integer not null check (token_decimals >= 0 and token_decimals <= 18),
  token_price_usd numeric(30, 18) not null check (token_price_usd > 0),
  token_amount_raw text not null,       -- locked amount in token base units (integer string)
  token_amount_display text not null,   -- human-readable locked amount
  usd_micros bigint not null,
  expires_at timestamptz not null,
  price_impact_bps numeric(12, 4),
  execution_loss_bps numeric(12, 4),
  reference_key text not null unique,   -- Solana public key used for on-chain payment detection
  status text not null default 'active' check (status in ('active', 'expired', 'paid'))
);

create index if not exists quotes_invoice_id_idx on public.quotes(invoice_id);
create index if not exists quotes_reference_key_idx on public.quotes(reference_key);
create index if not exists quotes_invoice_created_idx on public.quotes(invoice_id, created_at desc);
create index if not exists invoices_status_idx on public.invoices(status);

-- RLS: lock down. The app uses the service role key server-side only.
alter table public.invoices enable row level security;
alter table public.quotes enable row level security;

-- No anon/authenticated policies: all access goes through server routes using the service role key.
