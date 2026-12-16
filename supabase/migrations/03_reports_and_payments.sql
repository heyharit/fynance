-- Phase 6: Financial Reports & Analytics Engine

-- 1. Real-time Account Balances View
-- This view aggregates every posted journal entry in the entire system instantly.
-- It dynamically calculates the correct debit/credit balance based on accounting rules:
-- Assets & Expenses = Debit - Credit
-- Liabilities, Equity, Revenue = Credit - Debit
CREATE OR REPLACE VIEW account_balances AS
SELECT 
    a.organization_id,
    a.id as account_id,
    a.code,
    a.name,
    a.type,
    COALESCE(SUM(jel.debit), 0) as total_debit,
    COALESCE(SUM(jel.credit), 0) as total_credit,
    CASE 
        WHEN a.type IN ('ASSET', 'EXPENSE') THEN COALESCE(SUM(jel.debit), 0) - COALESCE(SUM(jel.credit), 0)
        ELSE COALESCE(SUM(jel.credit), 0) - COALESCE(SUM(jel.debit), 0)
    END as balance
FROM accounts a
LEFT JOIN journal_entry_lines jel ON a.id = jel.account_id
LEFT JOIN journal_entries je ON jel.journal_entry_id = je.id AND je.status = 'POSTED'
GROUP BY a.organization_id, a.id, a.code, a.name, a.type;

-- 2. Payments tracking (Recording when an invoice is paid)
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES invoices(id), -- If customer payment
    bill_id UUID REFERENCES bills(id),       -- If vendor payment
    account_id UUID REFERENCES accounts(id) NOT NULL, -- The Bank/Cash account used
    payment_date DATE NOT NULL,
    amount NUMERIC(19, 4) NOT NULL,
    reference_number TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON payments FOR ALL USING (organization_id IN (SELECT user_organizations()));
