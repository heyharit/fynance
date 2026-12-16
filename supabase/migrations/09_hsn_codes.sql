-- Add HSN/SAC code to products
ALTER TABLE products ADD COLUMN IF NOT EXISTS hsn_code TEXT;
