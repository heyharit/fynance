-- Phase 5: GST Compliance & ITC Tracking
CREATE TABLE IF NOT EXISTS gst_notices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    notice_number TEXT,
    notice_type TEXT DEFAULT 'SCN' CHECK (notice_type IN ('SCN', 'ORDER', 'AUDIT', 'ASSESSMENT', 'OTHER')),
    notice_date DATE,
    due_date DATE,
    status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'IGNORED')),
    amount_in_dispute NUMERIC(19, 4) DEFAULT 0,
    gstin TEXT,
    description TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE gst_notices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON gst_notices FOR ALL USING (organization_id IN (SELECT user_organizations()));
ALTER TABLE bills ADD COLUMN IF NOT EXISTS itc_status TEXT DEFAULT 'PENDING' CHECK (itc_status IN ('PENDING', 'ELIGIBLE', 'DEFERRED', 'BLOCKED', 'INELIGIBLE'));
ALTER TABLE customers ADD COLUMN IF NOT EXISTS gstin TEXT;
ALTER TABLE vendors ADD COLUMN IF NOT EXISTS gstin TEXT;
UPDATE customers SET gstin = tax_number WHERE gstin IS NULL AND tax_number IS NOT NULL;
UPDATE vendors SET gstin = tax_number WHERE gstin IS NULL AND tax_number IS NOT NULL;
