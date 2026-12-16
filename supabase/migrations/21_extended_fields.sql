-- Migration 21: Extended fields for parties, transport master, order-invoice linking
-- Run this in your Supabase SQL Editor

-- ─── 1. Add extended fields to customers ──────────────────────────────────────
ALTER TABLE customers 
  ADD COLUMN IF NOT EXISTS pan_number TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS delivery_address TEXT,
  ADD COLUMN IF NOT EXISTS delivery_city TEXT,
  ADD COLUMN IF NOT EXISTS delivery_pincode TEXT;

-- ─── 2. Add extended fields to vendors ────────────────────────────────────────
ALTER TABLE vendors
  ADD COLUMN IF NOT EXISTS pan_number TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS delivery_address TEXT,
  ADD COLUMN IF NOT EXISTS delivery_city TEXT,
  ADD COLUMN IF NOT EXISTS delivery_pincode TEXT;

-- ─── 3. Add GSTIN + extended fields to agents ─────────────────────────────────
ALTER TABLE agents
  ADD COLUMN IF NOT EXISTS tax_number TEXT,
  ADD COLUMN IF NOT EXISTS pan_number TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS delivery_address TEXT,
  ADD COLUMN IF NOT EXISTS delivery_city TEXT,
  ADD COLUMN IF NOT EXISTS delivery_pincode TEXT;

-- ─── 4. Transports master table ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transports (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  tax_number       TEXT,
  pan_number       TEXT,
  phone            TEXT,
  email            TEXT,
  address          TEXT,
  city             TEXT,
  pincode          TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE transports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON transports FOR ALL
  USING (organization_id IN (
    SELECT organization_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- ─── 5. Add transport_id to sales_orders, purchase_orders, challans ──────────
ALTER TABLE sales_orders    ADD COLUMN IF NOT EXISTS transport_id UUID REFERENCES transports(id);
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS transport_id UUID REFERENCES transports(id);
ALTER TABLE challans        ADD COLUMN IF NOT EXISTS transport_id UUID REFERENCES transports(id);
ALTER TABLE invoices        ADD COLUMN IF NOT EXISTS transport_id UUID REFERENCES transports(id);
ALTER TABLE invoices        ADD COLUMN IF NOT EXISTS sales_order_id UUID REFERENCES sales_orders(id);

-- ─── 6. Fix sales_order_lines — add missing columns the code expects ──────────
-- The schema has: quantity, unit_price, tax_rate, tax_amount, line_total
-- But code uses:  qty, unit_price, tax_pct, amount
-- Add aliases so both work:
ALTER TABLE sales_order_lines
  ADD COLUMN IF NOT EXISTS qty         NUMERIC(19,4),
  ADD COLUMN IF NOT EXISTS unit        TEXT,
  ADD COLUMN IF NOT EXISTS tax_pct     NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS amount      NUMERIC(19,4);

-- ─── 7. Admins can update organizations (for Industry Type saving) ────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'organizations' AND policyname = 'Admins can update organizations'
  ) THEN
    CREATE POLICY "Admins can update organizations" ON organizations
      FOR UPDATE USING (
        id IN (
          SELECT organization_id FROM organization_members
          WHERE user_id = auth.uid() AND role IN ('OWNER', 'ADMIN')
        )
      );
  END IF;
END $$;
