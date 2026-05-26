
-- 1. Relationship vocabulary (admin-managed global module)
CREATE TABLE public.contact_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  is_system boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.contact_relationships TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_relationships TO authenticated;
GRANT ALL ON public.contact_relationships TO service_role;

ALTER TABLE public.contact_relationships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read contact_relationships"
  ON public.contact_relationships FOR SELECT USING (true);
CREATE POLICY "Auth can manage contact_relationships"
  ON public.contact_relationships FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE TRIGGER protect_contact_relationships
  BEFORE UPDATE OR DELETE ON public.contact_relationships
  FOR EACH ROW EXECUTE FUNCTION public.protect_system_rows();

INSERT INTO public.contact_relationships (name, sort_order, is_system, is_default) VALUES
  ('Mother', 10, true, true),
  ('Father', 20, true, false),
  ('Husband', 30, true, false),
  ('Brother', 40, true, false),
  ('Sister', 50, true, false),
  ('Son', 60, true, false),
  ('Daughter', 70, true, false),
  ('Neighbour', 80, true, false),
  ('Friend', 90, true, false),
  ('Agency', 100, true, false),
  ('Other', 999, true, false);

-- 2. Maid additional contacts
CREATE TABLE public.maid_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maid_id uuid NOT NULL,
  relationship text NOT NULL,
  name text,
  phone text NOT NULL,
  is_whatsapp boolean NOT NULL DEFAULT true,
  is_primary_backup boolean NOT NULL DEFAULT false,
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_by text NOT NULL DEFAULT 'System',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_maid_contacts_maid ON public.maid_contacts(maid_id);
CREATE INDEX idx_maid_contacts_phone ON public.maid_contacts(phone);

GRANT SELECT ON public.maid_contacts TO anon;
GRANT INSERT, UPDATE, DELETE ON public.maid_contacts TO anon; -- dev mode parity
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maid_contacts TO authenticated;
GRANT ALL ON public.maid_contacts TO service_role;

ALTER TABLE public.maid_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read maid_contacts"
  ON public.maid_contacts FOR SELECT USING (true);
CREATE POLICY "Anon can write maid_contacts (dev)"
  ON public.maid_contacts FOR ALL TO anon
  USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage maid_contacts"
  ON public.maid_contacts FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE TRIGGER trg_maid_contacts_updated_at
  BEFORE UPDATE ON public.maid_contacts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Enforce single primary backup + max 5 per maid
CREATE OR REPLACE FUNCTION public.enforce_maid_contact_rules()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  cnt int;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT COUNT(*) INTO cnt FROM public.maid_contacts WHERE maid_id = NEW.maid_id;
    IF cnt >= 5 THEN
      RAISE EXCEPTION 'A maid can have at most 5 additional contacts'
        USING HINT = 'Remove an existing contact before adding a new one.';
    END IF;
  END IF;

  IF NEW.is_primary_backup THEN
    UPDATE public.maid_contacts
       SET is_primary_backup = false
     WHERE maid_id = NEW.maid_id
       AND id <> COALESCE(NEW.id, gen_random_uuid())
       AND is_primary_backup = true;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_maid_contacts_rules
  BEFORE INSERT OR UPDATE ON public.maid_contacts
  FOR EACH ROW EXECUTE FUNCTION public.enforce_maid_contact_rules();
