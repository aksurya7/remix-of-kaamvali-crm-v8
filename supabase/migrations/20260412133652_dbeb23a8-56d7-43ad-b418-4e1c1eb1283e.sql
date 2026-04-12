
-- Seed service_categories with all 7 services
INSERT INTO service_categories (key, label, icon, sort_order) VALUES
  ('house_maid', 'House Maid', '🏠', 0),
  ('cook', 'Cook / Maharaj', '👨‍🍳', 1),
  ('babysitter', 'Babysitter / Nanny', '👶', 2),
  ('elder_care', 'Elder Care', '👴', 3),
  ('patient_care', 'Patient Care', '🏥', 4),
  ('japa_maid', 'Japa Maid', '🤱', 5),
  ('housekeeping', 'Housekeeping', '🧹', 6)
ON CONFLICT DO NOTHING;

-- Add service_key to cuisines to link them under a service
ALTER TABLE cuisines ADD COLUMN IF NOT EXISTS service_key text DEFAULT 'cook';

-- Link all existing cuisines to the cook service
UPDATE cuisines SET service_key = 'cook' WHERE service_key IS NULL OR service_key = 'cook';
