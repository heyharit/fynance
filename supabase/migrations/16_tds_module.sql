-- Phase 6: TDS Compliance Module

CREATE TABLE IF NOT EXISTS tds_deductees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    pan TEXT,
    deductee_type TEXT DEFAULT 'INDIVIDUAL' CHECK (deductee_type IN ('INDIVIDUAL', 'HUF', 'FIRM', 'COMPANY', 'AOP', 'BOI', 'GOVERNMENT', 'OTHER')),
    email TEXT,
    phone TEXT,
    address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE tds_deductees ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON tds_deductees FOR ALL USING (organization_id IN (SELECT user_organizations()));

CREATE TABLE IF NOT EXISTS tds_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    deductee_id UUID REFERENCES tds_deductees(id) ON DELETE SET NULL,
    section TEXT NOT NULL DEFAULT '194J',
    payment_date DATE NOT NULL,
    payment_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
    tds_rate NUMERIC(5,2) NOT NULL DEFAULT 10,
    tds_amount NUMERIC(19,4) NOT NULL DEFAULT 0,
    challan_number TEXT,
    challan_date DATE,
    quarter TEXT DEFAULT 'Q1',
    financial_year TEXT DEFAULT '2025-26',
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE tds_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON tds_transactions FOR ALL USING (organization_id IN (SELECT user_organizations()));
