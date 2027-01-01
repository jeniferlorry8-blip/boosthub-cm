-- SMM reseller panel schema (isolated `smm` schema so it can live inside any shared Postgres project).
-- Already applied to the connected Supabase project; also used by the embedded local database for development.

CREATE SCHEMA IF NOT EXISTS smm;

CREATE TABLE IF NOT EXISTS smm.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_service_id text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  cost_per_1k numeric(14,6) NOT NULL DEFAULT 0,
  min_qty integer NOT NULL DEFAULT 0,
  max_qty integer NOT NULL DEFAULT 1000000,
  dripfeed boolean NOT NULL DEFAULT false,
  refill text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  markup_pct numeric(10,2),
  markup_fixed_xaf integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS smm.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref text NOT NULL UNIQUE,
  service_id uuid REFERENCES smm.services(id) ON DELETE SET NULL,
  service_name text NOT NULL DEFAULT '',
  platform text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  link text NOT NULL,
  quantity integer NOT NULL,
  cost_usd numeric(14,6) NOT NULL DEFAULT 0,
  price_xaf integer NOT NULL DEFAULT 0,
  profit_xaf integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'XAF',
  status text NOT NULL DEFAULT 'pending_payment',
  supplier_order_id text,
  supplier_status text,
  supplier_remains integer,
  supplier_start_count integer,
  payment_id uuid,
  customer_email text NOT NULL DEFAULT '',
  customer_name text NOT NULL DEFAULT '',
  customer_phone text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

CREATE TABLE IF NOT EXISTS smm.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES smm.orders(id) ON DELETE CASCADE,
  gateway text NOT NULL DEFAULT 'mooniepay',
  gateway_tx_id text,
  external_id text,
  amount_xaf integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'XAF',
  status text NOT NULL DEFAULT 'pending',
  payment_method text,
  fee_xaf integer,
  raw jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS smm.settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS smm.sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action text NOT NULL,
  status text NOT NULL DEFAULT 'ok',
  message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON smm.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON smm.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_email ON smm.orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_payments_tx ON smm.payments(gateway_tx_id);
