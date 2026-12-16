-- Phase 5 Schema: Purchases, Vendors, Bills, and Advanced Journal Entries
-- Add Vendors
CREATE TABLE vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    tax_number TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add Bills (Vendor Invoices)
CREATE TABLE bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    vendor_id UUID REFERENCES vendors(id) NOT NULL,
    bill_number TEXT NOT NULL,
    bill_date DATE NOT NULL,
    due_date DATE,
    status TEXT DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'POSTED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED')),
    subtotal NUMERIC(19, 4) DEFAULT 0,
    tax_total NUMERIC(19, 4) DEFAULT 0,
    grand_total NUMERIC(19, 4) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add Bill Items
CREATE TABLE bill_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id UUID REFERENCES bills(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id), -- Could be inventory or service
    account_id UUID REFERENCES accounts(id), -- For categorizing expenses directly
    description TEXT,
    quantity NUMERIC(19, 4) NOT NULL,
    unit_price NUMERIC(19, 4) NOT NULL,
    line_total NUMERIC(19, 4) NOT NULL
);

-- Enable RLS
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_items ENABLE ROW LEVEL SECURITY;

-- Apply RLS Policies
CREATE POLICY "Tenant Isolation Policy" ON vendors FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON bills FOR ALL USING (organization_id IN (SELECT user_organizations()));
CREATE POLICY "Tenant Isolation Policy" ON bill_items FOR ALL USING (bill_id IN (
    SELECT id FROM bills WHERE organization_id IN (SELECT user_organizations())
));

-- RPC for Manual Journal Entry Creation
-- This ensures that Debits = Credits before ANYTHING is inserted, and inserts it atomically
CREATE OR REPLACE FUNCTION create_journal_entry(
    p_org_id UUID,
    p_date DATE,
    p_description TEXT,
    p_lines JSONB
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_je_id UUID;
    total_debit NUMERIC := 0;
    total_credit NUMERIC := 0;
    line JSONB;
BEGIN
    -- 1. Validate Balance from JSON
    FOR line IN SELECT * FROM jsonb_array_elements(p_lines)
    LOOP
        total_debit := total_debit + COALESCE((line->>'debit')::NUMERIC, 0);
        total_credit := total_credit + COALESCE((line->>'credit')::NUMERIC, 0);
    END LOOP;

    IF total_debit != total_credit THEN
        RAISE EXCEPTION 'Journal entry is unbalanced. Debits: %, Credits: %', total_debit, total_credit;
    END IF;

    -- 2. Insert Journal Entry as POSTED
    INSERT INTO journal_entries (organization_id, entry_number, entry_date, description, status)
    VALUES (
        p_org_id, 
        'JE-' || substr(md5(random()::text), 1, 6), 
        p_date, 
        p_description, 
        'POSTED'
    ) RETURNING id INTO new_je_id;

    -- 3. Insert Lines
    FOR line IN SELECT * FROM jsonb_array_elements(p_lines)
    LOOP
        INSERT INTO journal_entry_lines (journal_entry_id, account_id, description, debit, credit)
        VALUES (
            new_je_id,
            (line->>'account_id')::UUID,
            line->>'description',
            COALESCE((line->>'debit')::NUMERIC, 0),
            COALESCE((line->>'credit')::NUMERIC, 0)
        );
    END LOOP;

    RETURN new_je_id;
END;
$$;
