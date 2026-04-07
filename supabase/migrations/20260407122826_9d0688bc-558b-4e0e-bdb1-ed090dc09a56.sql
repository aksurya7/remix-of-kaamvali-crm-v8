ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS bulk_delete_limit integer DEFAULT 10;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS payment_screenshot_url text;