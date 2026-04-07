ALTER TABLE maids ADD COLUMN IF NOT EXISTS maid_id text UNIQUE;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS pdf_html_template text;

CREATE OR REPLACE FUNCTION public.generate_maid_id()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  svc_code text;
  city_code text;
  hrs text;
  seq int;
  prefix text;
BEGIN
  svc_code := CASE (NEW.services[1])
    WHEN 'house_maid' THEN 'HM' WHEN 'cook' THEN 'CK'
    WHEN 'babysitter' THEN 'BS' WHEN 'elder_care' THEN 'EC'
    WHEN 'patient_care' THEN 'PC' WHEN 'japa_maid' THEN 'JM'
    WHEN 'housekeeping' THEN 'HK' ELSE 'XX' END;
  city_code := UPPER(LEFT(REGEXP_REPLACE(NEW.work_area, '[^a-zA-Z]', '', 'g'), 3));
  hrs := COALESCE(NEW.work_hours, '8');
  prefix := svc_code || '-' || city_code || '-' || hrs;
  SELECT COUNT(*) + 1 INTO seq FROM maids WHERE maid_id LIKE prefix || '-%';
  NEW.maid_id := prefix || '-' || LPAD(seq::text, 3, '0');
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS set_maid_id ON maids;
CREATE TRIGGER set_maid_id BEFORE INSERT ON maids
FOR EACH ROW WHEN (NEW.maid_id IS NULL) EXECUTE FUNCTION public.generate_maid_id();