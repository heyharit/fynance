-- ============================================================
-- MIGRATION 19 — CORE VOUCHER TYPES + MASTERS + INDUSTRY TYPE
-- ============================================================

-- 1. Industry type on organizations
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS industry_type TEXT DEFAULT 'GENERAL'
  CHECK (industry_type IN ('GENERAL', 'TEXTILE', 'MANUFACTURING', 'RETAIL', 'SERVICE'));

-- 2. Units of Measure Master
CREATE TABLE IF NOT EXISTS units_of_measure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  symbol TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(organization_id, symbol)
);
ALTER TABLE units_of_measure ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON units_of_measure FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- 3. Godowns / Warehouses Master
CREATE TABLE IF NOT EXISTS godowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  is_default BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE godowns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON godowns FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- 4. Agents / Brokers Master
CREATE TABLE IF NOT EXISTS agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  commission_rate NUMERIC(5,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON agents FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- 5. Sales Orders
CREATE TABLE IF NOT EXISTS sales_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id),
  agent_id UUID REFERENCES agents(id),
  order_date DATE NOT NULL,
  delivery_date DATE,
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PARTIAL', 'CLOSED', 'CANCELLED')),
  notes TEXT,
  subtotal NUMERIC(19,4) DEFAULT 0,
  tax_total NUMERIC(19,4) DEFAULT 0,
  grand_total NUMERIC(19,4) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sales_order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id UUID REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  quantity NUMERIC(19,4) NOT NULL,
  unit TEXT,
  unit_price NUMERIC(19,4) NOT NULL,
  tax_rate NUMERIC(5,2) DEFAULT 0,
  tax_amount NUMERIC(19,4) DEFAULT 0,
  line_total NUMERIC(19,4) NOT NULL
);
ALTER TABLE sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_order_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON sales_orders FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON sales_order_lines FOR ALL USING (
  sales_order_id IN (SELECT id FROM sales_orders WHERE organization_id IN (SELECT user_organizations()))
);

-- 6. Delivery Challans
CREATE TABLE IF NOT EXISTS challans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  challan_number TEXT NOT NULL,
  challan_date DATE NOT NULL,
  customer_id UUID REFERENCES customers(id),
  sales_order_id UUID REFERENCES sales_orders(id),
  godown_id UUID REFERENCES godowns(id),
  invoice_id UUID REFERENCES invoices(id),
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'BILLED', 'CANCELLED')),
  vehicle_number TEXT,
  notes TEXT,
  grand_total NUMERIC(19,4) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS challan_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challan_id UUID REFERENCES challans(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  quantity NUMERIC(19,4) NOT NULL,
  unit TEXT,
  rate NUMERIC(19,4) NOT NULL,
  amount NUMERIC(19,4) NOT NULL
);
ALTER TABLE challans ENABLE ROW LEVEL SECURITY;
ALTER TABLE challan_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON challans FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON challan_lines FOR ALL USING (
  challan_id IN (SELECT id FROM challans WHERE organization_id IN (SELECT user_organizations()))
);

-- 7. Credit Notes (Sales Returns)
CREATE TABLE IF NOT EXISTS credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  credit_note_number TEXT NOT NULL,
  credit_note_date DATE NOT NULL,
  customer_id UUID REFERENCES customers(id),
  invoice_id UUID REFERENCES invoices(id),
  reason TEXT,
  status TEXT DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'POSTED', 'VOID')),
  subtotal NUMERIC(19,4) DEFAULT 0,
  tax_total NUMERIC(19,4) DEFAULT 0,
  grand_total NUMERIC(19,4) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS credit_note_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_id UUID REFERENCES credit_notes(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  quantity NUMERIC(19,4) NOT NULL,
  unit_price NUMERIC(19,4) NOT NULL,
  tax_rate NUMERIC(5,2) DEFAULT 0,
  tax_amount NUMERIC(19,4) DEFAULT 0,
  line_total NUMERIC(19,4) NOT NULL
);
ALTER TABLE credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_note_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON credit_notes FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON credit_note_lines FOR ALL USING (
  credit_note_id IN (SELECT id FROM credit_notes WHERE organization_id IN (SELECT user_organizations()))
);

-- 8. Purchase Orders
CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  po_number TEXT NOT NULL,
  vendor_id UUID REFERENCES vendors(id),
  order_date DATE NOT NULL,
  expected_date DATE,
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PARTIAL', 'CLOSED', 'CANCELLED')),
  notes TEXT,
  subtotal NUMERIC(19,4) DEFAULT 0,
  tax_total NUMERIC(19,4) DEFAULT 0,
  grand_total NUMERIC(19,4) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS purchase_order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  quantity NUMERIC(19,4) NOT NULL,
  unit TEXT,
  unit_price NUMERIC(19,4) NOT NULL,
  tax_rate NUMERIC(5,2) DEFAULT 0,
  tax_amount NUMERIC(19,4) DEFAULT 0,
  line_total NUMERIC(19,4) NOT NULL
);
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON purchase_orders FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON purchase_order_lines FOR ALL USING (
  purchase_order_id IN (SELECT id FROM purchase_orders WHERE organization_id IN (SELECT user_organizations()))
);

-- 9. Debit Notes (Purchase Returns)
CREATE TABLE IF NOT EXISTS debit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  debit_note_number TEXT NOT NULL,
  debit_note_date DATE NOT NULL,
  vendor_id UUID REFERENCES vendors(id),
  bill_id UUID REFERENCES bills(id),
  reason TEXT,
  status TEXT DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'POSTED', 'VOID')),
  subtotal NUMERIC(19,4) DEFAULT 0,
  tax_total NUMERIC(19,4) DEFAULT 0,
  grand_total NUMERIC(19,4) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS debit_note_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  debit_note_id UUID REFERENCES debit_notes(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT,
  quantity NUMERIC(19,4) NOT NULL,
  unit_price NUMERIC(19,4) NOT NULL,
  tax_rate NUMERIC(5,2) DEFAULT 0,
  tax_amount NUMERIC(19,4) DEFAULT 0,
  line_total NUMERIC(19,4) NOT NULL
);
ALTER TABLE debit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE debit_note_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON debit_notes FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON debit_note_lines FOR ALL USING (
  debit_note_id IN (SELECT id FROM debit_notes WHERE organization_id IN (SELECT user_organizations()))
);

-- 10. Payment Entries (Receipt / Payment / Contra)
CREATE TABLE IF NOT EXISTS payment_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  entry_number TEXT NOT NULL,
  entry_date DATE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('RECEIPT', 'PAYMENT', 'CONTRA')),
  party_type TEXT CHECK (party_type IN ('CUSTOMER', 'VENDOR')),
  party_id UUID,
  account_id UUID REFERENCES accounts(id),
  contra_account_id UUID REFERENCES accounts(id),
  amount NUMERIC(19,4) NOT NULL,
  payment_mode TEXT DEFAULT 'CASH' CHECK (payment_mode IN ('CASH', 'CHEQUE', 'NEFT', 'RTGS', 'UPI', 'OTHER')),
  reference_number TEXT,
  cheque_date DATE,
  narration TEXT,
  status TEXT DEFAULT 'POSTED' CHECK (status IN ('DRAFT', 'POSTED', 'VOID')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS payment_entry_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_entry_id UUID REFERENCES payment_entries(id) ON DELETE CASCADE,
  document_type TEXT CHECK (document_type IN ('INVOICE', 'BILL', 'CREDIT_NOTE', 'DEBIT_NOTE')),
  document_id UUID,
  document_number TEXT,
  allocated_amount NUMERIC(19,4) NOT NULL
);
ALTER TABLE payment_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_entry_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON payment_entries FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON payment_entry_allocations FOR ALL USING (
  payment_entry_id IN (SELECT id FROM payment_entries WHERE organization_id IN (SELECT user_organizations()))
);

-- ============================================================
-- MIGRATION 20 — TEXTILE MODULES (industry_type = 'TEXTILE')
-- ============================================================

-- Fabric Quality Master (textile-specific)
CREATE TABLE IF NOT EXISTS textile_qualities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  construction TEXT,
  width_inches NUMERIC(5,2),
  gsm NUMERIC(7,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE textile_qualities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON textile_qualities FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- Grey Challans (flexible — INWARD from weavers, OUTWARD to mills/job workers, TRANSFER between godowns)
CREATE TABLE IF NOT EXISTS grey_challans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  challan_number TEXT NOT NULL,
  challan_date DATE NOT NULL,
  challan_type TEXT NOT NULL CHECK (challan_type IN ('INWARD', 'OUTWARD', 'TRANSFER', 'RETURN')),
  sub_type TEXT, -- 'WEAVER','MILL','JOB_WORKER','GREY_SALES' etc — free text for flexibility
  party_id UUID,
  party_type TEXT CHECK (party_type IN ('CUSTOMER', 'VENDOR')),
  quality_id UUID REFERENCES textile_qualities(id),
  godown_id UUID REFERENCES godowns(id),
  to_godown_id UUID REFERENCES godowns(id),
  vehicle_number TEXT,
  lr_number TEXT,
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'BILLED', 'CANCELLED')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS grey_challan_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grey_challan_id UUID REFERENCES grey_challans(id) ON DELETE CASCADE,
  design_number TEXT,
  colour TEXT,
  takas INTEGER DEFAULT 0,
  metres NUMERIC(10,2) DEFAULT 0,
  weight_kg NUMERIC(10,3) DEFAULT 0,
  rate NUMERIC(19,4) DEFAULT 0,
  amount NUMERIC(19,4) DEFAULT 0,
  notes TEXT
);
ALTER TABLE grey_challans ENABLE ROW LEVEL SECURITY;
ALTER TABLE grey_challan_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON grey_challans FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON grey_challan_lines FOR ALL USING (
  grey_challan_id IN (SELECT id FROM grey_challans WHERE organization_id IN (SELECT user_organizations()))
);

-- Job Work Transactions (flexible — covers Mill, Cutting, Embroidery, any job work)
CREATE TABLE IF NOT EXISTS job_work_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  transaction_number TEXT NOT NULL,
  transaction_date DATE NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('ISSUE', 'RECEIVE', 'BILL', 'RETURN')),
  job_type TEXT, -- 'MILL','CUTTING','EMBROIDERY','DYEING','PRINTING' — free text
  party_id UUID,
  party_type TEXT CHECK (party_type IN ('CUSTOMER', 'VENDOR')),
  quality_id UUID REFERENCES textile_qualities(id),
  godown_id UUID REFERENCES godowns(id),
  reference_number TEXT,
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'BILLED', 'CLOSED', 'CANCELLED')),
  process_charges NUMERIC(19,4) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS job_work_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_work_id UUID REFERENCES job_work_transactions(id) ON DELETE CASCADE,
  description TEXT,
  design_number TEXT,
  colour TEXT,
  takas INTEGER DEFAULT 0,
  metres NUMERIC(10,2) DEFAULT 0,
  weight_kg NUMERIC(10,3) DEFAULT 0,
  rate NUMERIC(19,4) DEFAULT 0,
  amount NUMERIC(19,4) DEFAULT 0
);
ALTER TABLE job_work_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_work_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON job_work_transactions FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON job_work_lines FOR ALL USING (
  job_work_id IN (SELECT id FROM job_work_transactions WHERE organization_id IN (SELECT user_organizations()))
);

-- LR (Lorry Receipt) entries
CREATE TABLE IF NOT EXISTS lr_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  lr_number TEXT NOT NULL,
  lr_date DATE NOT NULL,
  lr_type TEXT CHECK (lr_type IN ('INWARD', 'OUTWARD')),
  transporter_name TEXT,
  from_location TEXT,
  to_location TEXT,
  party_id UUID,
  party_type TEXT CHECK (party_type IN ('CUSTOMER', 'VENDOR')),
  packages INTEGER DEFAULT 0,
  weight_kg NUMERIC(10,3) DEFAULT 0,
  freight_amount NUMERIC(19,4) DEFAULT 0,
  status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'RECEIVED', 'DISPATCHED')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE lr_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON lr_entries FOR ALL USING (organization_id IN (SELECT user_organizations()));
