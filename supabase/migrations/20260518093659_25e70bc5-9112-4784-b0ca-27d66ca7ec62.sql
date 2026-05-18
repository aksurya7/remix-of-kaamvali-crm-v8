
-- Fix search_path on protection function
CREATE OR REPLACE FUNCTION public.protect_system_rows()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF COALESCE(OLD.is_system, false) THEN
      RAISE EXCEPTION 'Cannot delete system-protected value "%"', COALESCE(OLD.name, OLD.id::text)
        USING HINT = 'This is a core platform value. You can deactivate it instead.';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF COALESCE(OLD.is_locked, false) AND NEW.name IS DISTINCT FROM OLD.name THEN
      RAISE EXCEPTION 'Cannot rename locked value "%"', OLD.name
        USING HINT = 'This name is locked. You can change sort order or active status.';
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END $$;

-- PIPELINE STAGES (no is_active column)
INSERT INTO public.pipeline_stages (name, category, sort_order, is_default, is_system, is_locked) VALUES
  ('Fresh','active',10,true,true,true),
  ('Follow Up','active',20,false,true,true),
  ('Interested','active',30,false,true,true),
  ('Negotiation','active',40,false,true,true),
  ('Converted','closed',50,false,true,true),
  ('Lost','closed',60,false,true,true),
  ('On Hold','active',70,false,true,true)
ON CONFLICT (name) DO UPDATE SET
  category=EXCLUDED.category, is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order;

-- SERVICE CATEGORIES
INSERT INTO public.service_categories (key, label, icon, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('house_maid','House Maid','🏠',10,true,true,true,true),
  ('cook','Cook / Maharaj','👨‍🍳',20,true,true,true,false),
  ('babysitter','Babysitter / Nanny','👶',30,true,true,true,false),
  ('elder_care','Elder Care','👴',40,true,true,true,false),
  ('patient_care','Patient Care','🏥',50,true,true,true,false),
  ('japa_maid','Japa Maid','🤱',60,true,true,true,false),
  ('housekeeping','Housekeeping','🧹',70,true,true,true,false),
  ('driver','Driver','🚗',80,true,true,true,false)
ON CONFLICT (key) DO UPDATE SET
  label=EXCLUDED.label, icon=EXCLUDED.icon, is_system=true, is_locked=true,
  sort_order=EXCLUDED.sort_order, is_active=true;

-- WORK TYPES
INSERT INTO public.work_types (key, name, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('full_time','Full Time',10,true,true,true,true),
  ('part_time','Part Time',20,true,true,true,false),
  ('live_in','Live In',30,true,true,true,false),
  ('live_out','Live Out',40,true,true,true,false)
ON CONFLICT (key) DO UPDATE SET
  name=EXCLUDED.name, is_system=true, is_locked=true,
  sort_order=EXCLUDED.sort_order, is_active=true;

-- RELIGIONS
INSERT INTO public.religions (name, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('Hindu',10,true,true,true,true),
  ('Muslim',20,true,true,true,false),
  ('Christian',30,true,true,true,false),
  ('Sikh',40,true,true,true,false),
  ('Jain',50,true,true,true,false),
  ('Buddhist',60,true,true,true,false),
  ('Other',99,true,true,true,false)
ON CONFLICT (name) DO UPDATE SET
  is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order, is_active=true;

-- COMMUNITIES
DO $$
DECLARE
  rel_id uuid;
  base RECORD;
BEGIN
  FOR base IN SELECT * FROM (VALUES
    ('Hindu','Brahmin',10), ('Hindu','Maratha',20), ('Hindu','Kayastha',30), ('Hindu','Other',99),
    ('Muslim','Sunni',10), ('Muslim','Shia',20), ('Muslim','Other',99),
    ('Christian','Catholic',10), ('Christian','Protestant',20), ('Christian','Other',99),
    ('Sikh','Jat',10), ('Sikh','Other',99),
    ('Jain','Digambar',10), ('Jain','Shwetambar',20), ('Jain','Other',99),
    ('Buddhist','Other',99)
  ) AS t(religion, comm, ord) LOOP
    SELECT id INTO rel_id FROM public.religions WHERE name = base.religion LIMIT 1;
    IF rel_id IS NOT NULL THEN
      INSERT INTO public.communities (religion_id, name, sort_order, is_active, is_system, is_locked)
      VALUES (rel_id, base.comm, base.ord, true, true, true)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
END $$;

-- GENDERS
INSERT INTO public.genders (name, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('Female',10,true,true,true,true),
  ('Male',20,true,true,true,false),
  ('Other',30,true,true,true,false)
ON CONFLICT (name) DO UPDATE SET
  is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order, is_active=true;

-- LEAD SOURCES
INSERT INTO public.lead_sources (name, category, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('WhatsApp Ad','both',10,true,true,true,false),
  ('Facebook Ad','both',20,true,true,true,false),
  ('Instagram','both',30,true,true,true,false),
  ('Google','both',40,true,true,true,false),
  ('Reference','both',50,true,true,true,false),
  ('Walk-in','both',60,true,true,true,false),
  ('Phone Call','both',70,true,true,true,true),
  ('Existing Maid','maid',80,true,true,true,false),
  ('JustDial','both',90,true,true,true,false),
  ('Sulekha','both',100,true,true,true,false),
  ('Other','both',999,true,true,true,false)
ON CONFLICT (name, category) DO UPDATE SET
  is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order, is_active=true;

-- SALARY PRESETS
INSERT INTO public.salary_presets (work_type, amount, sort_order, is_active, is_system, is_locked) 
SELECT wt, amt, amt, true, true, true FROM (
  VALUES ('full_time'),('part_time'),('live_in'),('live_out')
) wt_t(wt)
CROSS JOIN (VALUES (6000),(8000),(10000),(12000),(15000),(18000),(20000),(25000),(30000)) amt_t(amt)
ON CONFLICT (work_type, amount) DO UPDATE SET is_system=true, is_locked=true, is_active=true;

-- HOLD REASONS
INSERT INTO public.hold_reasons (name, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('Budget Mismatch',10,true,true,true,false),
  ('Timing Issue',20,true,true,true,false),
  ('Need More Profiles',30,true,true,true,true),
  ('Family Decision Pending',40,true,true,true,false),
  ('Other',99,true,true,true,false)
ON CONFLICT (name) DO UPDATE SET is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order, is_active=true;

-- LOST REASONS
INSERT INTO public.lost_reasons (name, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('Hired Elsewhere',10,true,true,true,false),
  ('Budget Too Low',20,true,true,true,false),
  ('Not Responding',30,true,true,true,true),
  ('Location Mismatch',40,true,true,true,false),
  ('Service Not Available',50,true,true,true,false),
  ('Other',99,true,true,true,false)
ON CONFLICT (name) DO UPDATE SET is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order, is_active=true;

-- REASON CATALOG
INSERT INTO public.reason_catalog (category, name, sort_order, is_active, is_system, is_locked, is_default) VALUES
  ('replacement','Performance Issue',10,true,true,true,true),
  ('replacement','Behavior Issue',20,true,true,true,false),
  ('replacement','Health Issue',30,true,true,true,false),
  ('replacement','Left Without Notice',40,true,true,true,false),
  ('replacement','Salary Dispute',50,true,true,true,false),
  ('replacement','Client Request',60,true,true,true,false),
  ('replacement','Trial Failed',70,true,true,true,false),
  ('replacement','Other',99,true,true,true,false),
  ('stage_change','Client Request',10,true,true,true,true),
  ('stage_change','Pricing Mismatch',20,true,true,true,false),
  ('stage_change','Maid Unavailable',30,true,true,true,false),
  ('stage_change','Better Match Found',40,true,true,true,false),
  ('stage_change','Other',99,true,true,true,false),
  ('contract_cancel','Mutual Agreement',10,true,true,true,true),
  ('contract_cancel','Non-payment',20,true,true,true,false),
  ('contract_cancel','Service Issue',30,true,true,true,false),
  ('contract_cancel','Maid Left',40,true,true,true,false),
  ('contract_cancel','Other',99,true,true,true,false),
  ('blacklist','Fraud',10,true,true,true,true),
  ('blacklist','Theft',20,true,true,true,false),
  ('blacklist','Abusive Behavior',30,true,true,true,false),
  ('blacklist','No-show',40,true,true,true,false),
  ('blacklist','Fake Information',50,true,true,true,false),
  ('blacklist','Other',99,true,true,true,false)
ON CONFLICT (category, name) DO UPDATE SET is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order, is_active=true;

-- CUISINES
INSERT INTO public.cuisines (name, service_key, sort_order, is_active, is_system, is_locked) VALUES
  ('North Indian','cook',10,true,true,true),
  ('South Indian','cook',20,true,true,true),
  ('Maharashtrian','cook',30,true,true,true),
  ('Gujarati','cook',40,true,true,true),
  ('Bengali','cook',50,true,true,true),
  ('Punjabi','cook',60,true,true,true),
  ('Chinese','cook',70,true,true,true),
  ('Continental','cook',80,true,true,true)
ON CONFLICT (name, service_key) DO UPDATE SET is_system=true, is_locked=true, sort_order=EXCLUDED.sort_order, is_active=true;

-- DISHES
DO $$
DECLARE c_id uuid; d RECORD;
BEGIN
  FOR d IN SELECT * FROM (VALUES
    ('North Indian','Roti',10),('North Indian','Dal',20),('North Indian','Sabzi',30),('North Indian','Paneer',40),('North Indian','Biryani',50),
    ('South Indian','Idli',10),('South Indian','Dosa',20),('South Indian','Sambar',30),('South Indian','Rasam',40),
    ('Maharashtrian','Poha',10),('Maharashtrian','Misal',20),('Maharashtrian','Puran Poli',30),
    ('Gujarati','Dhokla',10),('Gujarati','Thepla',20),('Gujarati','Khandvi',30),
    ('Bengali','Fish Curry',10),('Bengali','Mishti Doi',20),
    ('Punjabi','Butter Chicken',10),('Punjabi','Chole',20),('Punjabi','Sarson Ka Saag',30),
    ('Chinese','Fried Rice',10),('Chinese','Hakka Noodles',20),('Chinese','Manchurian',30),
    ('Continental','Pasta',10),('Continental','Sandwich',20),('Continental','Soup',30)
  ) AS x(cuis, dish, ord) LOOP
    SELECT id INTO c_id FROM public.cuisines WHERE name = d.cuis AND service_key = 'cook' LIMIT 1;
    IF c_id IS NOT NULL THEN
      INSERT INTO public.dishes (cuisine_id, name, sort_order, is_active, is_system, is_locked)
      VALUES (c_id, d.dish, d.ord, true, true, true)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
END $$;
