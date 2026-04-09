
-- Add client_id column
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS client_id text UNIQUE;

-- Create client ID generator function
CREATE OR REPLACE FUNCTION public.generate_client_id()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  city_code text;
  seq int;
  prefix text;
BEGIN
  city_code := UPPER(LEFT(REGEXP_REPLACE(NEW.location, '[^a-zA-Z]', '', 'g'), 3));
  IF city_code = '' THEN city_code := 'GEN'; END IF;
  prefix := 'CL-' || city_code;
  SELECT COUNT(*) + 1 INTO seq FROM clients WHERE client_id LIKE prefix || '-%';
  NEW.client_id := prefix || '-' || LPAD(seq::text, 3, '0');
  RETURN NEW;
END;
$function$;

-- Create trigger
CREATE TRIGGER set_client_id
BEFORE INSERT ON public.clients
FOR EACH ROW
WHEN (NEW.client_id IS NULL)
EXECUTE FUNCTION public.generate_client_id();

-- Backfill existing clients that don't have a client_id
DO $$
DECLARE
  r RECORD;
  city_code text;
  seq int;
  prefix text;
BEGIN
  FOR r IN SELECT id, location FROM clients WHERE client_id IS NULL ORDER BY created_at LOOP
    city_code := UPPER(LEFT(REGEXP_REPLACE(r.location, '[^a-zA-Z]', '', 'g'), 3));
    IF city_code = '' THEN city_code := 'GEN'; END IF;
    prefix := 'CL-' || city_code;
    SELECT COUNT(*) + 1 INTO seq FROM clients WHERE client_id LIKE prefix || '-%';
    UPDATE clients SET client_id = prefix || '-' || LPAD(seq::text, 3, '0') WHERE id = r.id;
  END LOOP;
END $$;
