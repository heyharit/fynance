-- Migration 20: Additional tables for Reports, Simple Sales, and Textile completeness

-- Simple Sales / Cash Sales (quick POS-style sales with immediate payment)
CREATE TABLE IF NOT EXISTS quick_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  sale_number TEXT NOT NULL,
  sale_date DATE NOT NULL,
  sale_type TEXT NOT NULL DEFAULT 'SIMPLE' CHECK (sale_type IN ('SIMPLE', 'CASH')),
  customer_id UUID REFERENCES customers(id),
  customer_name TEXT, -- for walk-in customers without account
  payment_mode TEXT DEFAULT 'CASH' CHECK (payment_mode IN ('CASH', 'UPI', 'CHEQUE', 'NEFT', 'OTHER')),
  subtotal NUMERIC(19,4) DEFAULT 0,
  discount NUMERIC(19,4) DEFAULT 0,
  tax_total NUMERIC(19,4) DEFAULT 0,
  grand_total NUMERIC(19,4) DEFAULT 0,
  amount_received NUMERIC(19,4) DEFAULT 0,
  change_due NUMERIC(19,4) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS quick_sale_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quick_sale_id UUID REFERENCES quick_sales(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  description TEXT NOT NULL,
  quantity NUMERIC(19,4) NOT NULL,
  unit TEXT DEFAULT 'PCS',
  rate NUMERIC(19,4) NOT NULL,
  discount_pct NUMERIC(5,2) DEFAULT 0,
  tax_rate NUMERIC(5,2) DEFAULT 0,
  tax_amount NUMERIC(19,4) DEFAULT 0,
  line_total NUMERIC(19,4) NOT NULL
);
ALTER TABLE quick_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE quick_sale_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON quick_sales FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON quick_sale_lines FOR ALL USING (
  quick_sale_id IN (SELECT id FROM quick_sales WHERE organization_id IN (SELECT user_organizations()))
);

-- Textile: Grey Orders (before challan)
CREATE TABLE IF NOT EXISTS grey_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  order_date DATE NOT NULL,
  order_type TEXT DEFAULT 'PURCHASE' CHECK (order_type IN ('PURCHASE', 'SALES')),
  party_id UUID,
  party_type TEXT CHECK (party_type IN ('CUSTOMER', 'VENDOR')),
  quality_id UUID REFERENCES textile_qualities(id),
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PARTIAL', 'CLOSED', 'CANCELLED')),
  takas_ordered INTEGER DEFAULT 0,
  metres_ordered NUMERIC(10,2) DEFAULT 0,
  rate NUMERIC(19,4) DEFAULT 0,
  expected_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE grey_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON grey_orders FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- Textile: Weaver Bills (purchase bills from weavers for grey cloth)
CREATE TABLE IF NOT EXISTS weaver_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  bill_number TEXT NOT NULL,
  bill_date DATE NOT NULL,
  vendor_id UUID REFERENCES vendors(id),
  grey_challan_id UUID REFERENCES grey_challans(id),
  quality_id UUID REFERENCES textile_qualities(id),
  takas INTEGER DEFAULT 0,
  metres NUMERIC(10,2) DEFAULT 0,
  weight_kg NUMERIC(10,3) DEFAULT 0,
  rate NUMERIC(19,4) DEFAULT 0,
  amount NUMERIC(19,4) DEFAULT 0,
  tax_amount NUMERIC(19,4) DEFAULT 0,
  total_amount NUMERIC(19,4) DEFAULT 0,
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PAID', 'PARTIAL', 'CANCELLED')),
  due_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE weaver_bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON weaver_bills FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- Textile: Mill Transactions (Sent/Receipt/Return)
CREATE TABLE IF NOT EXISTS mill_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  transaction_number TEXT NOT NULL,
  transaction_date DATE NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('SENT', 'RECEIPT', 'RETURN')),
  vendor_id UUID REFERENCES vendors(id),
  quality_id UUID REFERENCES textile_qualities(id),
  godown_id UUID REFERENCES godowns(id),
  lot_number TEXT,
  takas INTEGER DEFAULT 0,
  metres NUMERIC(10,2) DEFAULT 0,
  weight_kg NUMERIC(10,3) DEFAULT 0,
  process_charges NUMERIC(19,4) DEFAULT 0,
  vehicle_number TEXT,
  notes TEXT,
  status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'BILLED', 'CLOSED')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE mill_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON mill_transactions FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- Textile: Lot Allocation (for mill lot tracking)
CREATE TABLE IF NOT EXISTS lot_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  lot_number TEXT NOT NULL,
  allocation_date DATE NOT NULL,
  quality_id UUID REFERENCES textile_qualities(id),
  godown_id UUID REFERENCES godowns(id),
  mill_transaction_id UUID REFERENCES mill_transactions(id),
  takas INTEGER DEFAULT 0,
  metres NUMERIC(10,2) DEFAULT 0,
  weight_kg NUMERIC(10,3) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE lot_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON lot_allocations FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- Textile: Weight Variation (track weight discrepancy in grey cloth)
CREATE TABLE IF NOT EXISTS weight_variations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  variation_date DATE NOT NULL,
  grey_challan_id UUID REFERENCES grey_challans(id),
  quality_id UUID REFERENCES textile_qualities(id),
  party_id UUID,
  takas INTEGER DEFAULT 0,
  expected_weight NUMERIC(10,3) DEFAULT 0,
  actual_weight NUMERIC(10,3) DEFAULT 0,
  variation_kg NUMERIC(10,3) DEFAULT 0,
  rate NUMERIC(19,4) DEFAULT 0,
  variation_amount NUMERIC(19,4) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE weight_variations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON weight_variations FOR ALL USING (organization_id IN (SELECT user_organizations()));

-- Opening Entries (for migrating from old system - balances on cutover date)
CREATE TABLE IF NOT EXISTS opening_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN (
    'INVOICE_OPENING', 'BILL_OPENING', 'ORDER_OPENING', 'CHALLAN_OPENING',
    'GREY_BILL_OPENING', 'GREY_RETURN_OPENING', 'PURCHASE_RETURN_OPENING',
    'STOCK_OPENING'
  )),
  reference_number TEXT NOT NULL,
  entry_date DATE NOT NULL,
  party_id UUID,
  party_type TEXT CHECK (party_type IN ('CUSTOMER', 'VENDOR')),
  amount NUMERIC(19,4) DEFAULT 0,
  balance NUMERIC(19,4) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE opening_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON opening_entries FOR ALL USING (organization_id IN (SELECT user_organizations()));
