CREATE TABLE IF NOT EXISTS whatsapp_settings (
    organization_id UUID PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
    is_connected BOOLEAN DEFAULT FALSE,
    invoice_trigger BOOLEAN DEFAULT FALSE,
    payment_trigger BOOLEAN DEFAULT FALSE,
    overdue_trigger BOOLEAN DEFAULT FALSE,
    monthly_ledger_trigger BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE whatsapp_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON whatsapp_settings FOR ALL USING (organization_id IN (SELECT user_organizations()));

CREATE TABLE IF NOT EXISTS whatsapp_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    phone_number TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'SENT',
    sent_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE whatsapp_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tenant Isolation Policy" ON whatsapp_logs FOR ALL USING (organization_id IN (SELECT user_organizations()));
