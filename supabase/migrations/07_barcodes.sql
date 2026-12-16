-- Phase 8: Barcodes & POS Support
ALTER TABLE products ADD COLUMN IF NOT EXISTS barcode TEXT;

-- Create a unique index per organization for barcodes, ignoring nulls
CREATE UNIQUE INDEX IF NOT EXISTS unique_org_barcode ON products (organization_id, barcode) WHERE barcode IS NOT NULL;

-- Trigger to auto-generate a 10-character alphanumeric barcode if not provided
CREATE OR REPLACE FUNCTION auto_generate_barcode()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    new_barcode TEXT;
    is_unique BOOLEAN := FALSE;
BEGIN
    -- If barcode is provided, just uppercase it and return
    IF NEW.barcode IS NOT NULL AND NEW.barcode != '' THEN
        NEW.barcode := upper(NEW.barcode);
        RETURN NEW;
    END IF;

    -- Generate a unique 10-char barcode
    WHILE NOT is_unique LOOP
        new_barcode := upper(substr(md5(random()::text), 1, 10));
        
        IF NOT EXISTS (SELECT 1 FROM products WHERE organization_id = NEW.organization_id AND barcode = new_barcode) THEN
            is_unique := TRUE;
        END IF;
    END LOOP;

    NEW.barcode := new_barcode;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_auto_barcode ON products;
CREATE TRIGGER trigger_auto_barcode
    BEFORE INSERT ON products
    FOR EACH ROW
    EXECUTE FUNCTION auto_generate_barcode();

-- Backfill missing barcodes for existing products
DO $$
DECLARE
    prod RECORD;
    new_barcode TEXT;
    is_unique BOOLEAN;
BEGIN
    FOR prod IN SELECT id, organization_id FROM products WHERE barcode IS NULL OR barcode = ''
    LOOP
        is_unique := FALSE;
        WHILE NOT is_unique LOOP
            new_barcode := upper(substr(md5(random()::text), 1, 10));
            IF NOT EXISTS (SELECT 1 FROM products WHERE organization_id = prod.organization_id AND barcode = new_barcode) THEN
                is_unique := TRUE;
            END IF;
        END LOOP;
        
        UPDATE products SET barcode = new_barcode WHERE id = prod.id;
    END LOOP;
END;
$$;
