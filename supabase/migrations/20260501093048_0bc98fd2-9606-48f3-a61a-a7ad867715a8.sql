-- Profile Sections config table
CREATE TABLE IF NOT EXISTS public.profile_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('maid','client')),
  section_key text NOT NULL,
  label text NOT NULL,
  order_index integer NOT NULL DEFAULT 0,
  is_visible_internal boolean NOT NULL DEFAULT true,
  is_visible_client boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(entity_type, section_key)
);

-- Profile Fields config table
CREATE TABLE IF NOT EXISTS public.profile_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('maid','client')),
  section_key text NOT NULL,
  field_key text NOT NULL,
  label text NOT NULL,
  display_type text NOT NULL DEFAULT 'text' CHECK (display_type IN ('text','chip','list','badge','currency','date','boolean','image','phone')),
  order_index integer NOT NULL DEFAULT 0,
  is_visible_internal boolean NOT NULL DEFAULT true,
  is_visible_client boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(entity_type, field_key)
);

ALTER TABLE public.profile_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_fields ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read profile_sections" ON public.profile_sections FOR SELECT USING (true);
CREATE POLICY "Auth can manage profile_sections" ON public.profile_sections FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage profile_sections" ON public.profile_sections FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "Anyone can read profile_fields" ON public.profile_fields FOR SELECT USING (true);
CREATE POLICY "Auth can manage profile_fields" ON public.profile_fields FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage profile_fields" ON public.profile_fields FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE TRIGGER trg_profile_sections_updated BEFORE UPDATE ON public.profile_sections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_profile_fields_updated BEFORE UPDATE ON public.profile_fields FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================
-- SEED: Sections (maid)
-- =========================
INSERT INTO public.profile_sections (entity_type, section_key, label, order_index, is_visible_internal, is_visible_client) VALUES
('maid','hero','Overview',1,true,true),
('maid','skills','Skills & Services',2,true,true),
('maid','cooking','Cooking Details',3,true,true),
('maid','personal','Personal Info',4,true,false),
('maid','location','Location',5,true,true),
('maid','work','Work Preferences',6,true,true),
('maid','documents','Documents',7,true,false),
('maid','notes','Notes',8,true,false)
ON CONFLICT (entity_type, section_key) DO NOTHING;

-- =========================
-- SEED: Sections (client)
-- =========================
INSERT INTO public.profile_sections (entity_type, section_key, label, order_index, is_visible_internal, is_visible_client) VALUES
('client','hero','Overview',1,true,true),
('client','skills','Required Skills',2,true,true),
('client','cooking','Cooking Requirements',3,true,true),
('client','personal','Family Info',4,true,false),
('client','location','Hiring Location',5,true,true),
('client','work','Work & Budget',6,true,true),
('client','documents','Documents',7,true,false),
('client','notes','Notes',8,true,false)
ON CONFLICT (entity_type, section_key) DO NOTHING;

-- =========================
-- SEED: Fields (maid)
-- =========================
INSERT INTO public.profile_fields (entity_type, section_key, field_key, label, display_type, order_index, is_visible_internal, is_visible_client) VALUES
-- hero
('maid','hero','name','Name','text',1,true,true),
('maid','hero','maid_id','Maid ID','badge',2,true,false),
('maid','hero','photo_url','Photo','image',3,true,true),
('maid','hero','status','Status','badge',4,true,false),
('maid','hero','services','Services','chip',5,true,true),
('maid','hero','work_area','Location','text',6,true,true),
('maid','hero','work_hours','Hours','text',7,true,true),
('maid','hero','salary_expectation','Salary','currency',8,true,true),
('maid','hero','experience_years','Experience','text',9,true,true),
-- skills
('maid','skills','skills','Skills','list',1,true,true),
('maid','skills','languages','Languages','chip',2,true,true),
-- cooking
('maid','cooking','cook_details','Cooking Details','list',1,true,true),
-- personal
('maid','personal','phone','Phone','phone',1,true,false),
('maid','personal','alt_phone','Alt Phone','phone',2,true,false),
('maid','personal','email','Email','text',3,true,false),
('maid','personal','age','Age','text',4,true,true),
('maid','personal','gender','Gender','text',5,true,true),
('maid','personal','date_of_birth','DOB','date',6,true,false),
('maid','personal','religion','Religion','text',7,true,true),
('maid','personal','community','Community','text',8,true,false),
('maid','personal','marital_status','Marital Status','text',9,true,false),
('maid','personal','aadhaar_number','Aadhaar','text',10,true,false),
('maid','personal','native_place','Native Place','text',11,true,true),
-- location
('maid','location','current_address','Current Address','text',1,true,false),
('maid','location','address_area','Area','text',2,true,true),
('maid','location','address_city','City','text',3,true,true),
('maid','location','address_state','State','text',4,true,false),
('maid','location','address_pincode','Pincode','text',5,true,false),
-- work
('maid','work','work_type','Work Type','text',1,true,true),
('maid','work','available_now','Available Now','boolean',2,true,true),
('maid','work','available_from','Available From','date',3,true,true),
('maid','work','already_working','Currently Working','boolean',4,true,false),
('maid','work','current_salary','Current Salary','currency',5,true,false),
('maid','work','salary_min','Salary Min','currency',6,true,true),
('maid','work','salary_max','Salary Max','currency',7,true,true),
('maid','work','salary_negotiable','Negotiable','boolean',8,true,true),
('maid','work','joining_urgency','Urgency','text',9,true,false),
('maid','work','pet_friendly','Pet Friendly','boolean',10,true,true),
('maid','work','lead_source','Lead Source','text',11,true,false),
-- documents
('maid','documents','documents','Documents','list',1,true,false),
-- notes
('maid','notes','caller_notes','Caller Notes','text',1,true,false)
ON CONFLICT (entity_type, field_key) DO NOTHING;

-- =========================
-- SEED: Fields (client)
-- =========================
INSERT INTO public.profile_fields (entity_type, section_key, field_key, label, display_type, order_index, is_visible_internal, is_visible_client) VALUES
-- hero
('client','hero','client_name','Name','text',1,true,true),
('client','hero','client_id','Client ID','badge',2,true,false),
('client','hero','status','Status','badge',3,true,false),
('client','hero','pipeline_stage','Stage','badge',4,true,false),
('client','hero','services_needed','Services','chip',5,true,true),
('client','hero','primary_service','Primary Service','badge',6,true,true),
('client','hero','location','Location','text',7,true,true),
('client','hero','budget_min','Budget Min','currency',8,true,true),
('client','hero','budget_max','Budget Max','currency',9,true,true),
-- skills (per requirement)
('client','skills','skills','Required Skills','list',1,true,true),
-- cooking
('client','cooking','cook_details','Cooking Requirements','list',1,true,true),
-- personal (family)
('client','personal','phone','Phone','phone',1,true,false),
('client','personal','email','Email','text',2,true,false),
('client','personal','num_persons','Family Size','text',3,true,true),
('client','personal','date_of_birth','DOB','date',4,true,false),
('client','personal','marriage_anniversary','Anniversary','date',5,true,false),
('client','personal','marital_status','Marital Status','text',6,true,false),
('client','personal','has_pets','Has Pets','boolean',7,true,true),
('client','personal','pet_counts','Pet Counts','list',8,true,true),
-- location (hiring)
('client','location','address_flat','Flat','text',1,true,false),
('client','location','address_building','Building','text',2,true,false),
('client','location','address_landmark','Landmark','text',3,true,true),
('client','location','address_area','Area','text',4,true,true),
('client','location','address_city','City','text',5,true,true),
('client','location','address_state','State','text',6,true,false),
('client','location','address_pincode','Pincode','text',7,true,false),
('client','location','bhk','BHK','text',8,true,true),
('client','location','house_type','House Type','text',9,true,true),
-- work
('client','work','work_type','Work Type','text',1,true,true),
('client','work','hours_needed','Hours Needed','text',2,true,true),
('client','work','live_in','Live-in','boolean',3,true,true),
('client','work','timing','Timing','text',4,true,true),
('client','work','urgency','Urgency','text',5,true,false),
('client','work','hiring_timeline','Timeline','text',6,true,false),
('client','work','need_by_date','Need By','date',7,true,true),
('client','work','needs_worker_type','Worker Type','text',8,true,true),
('client','work','pref_age_min','Pref Age Min','text',9,true,false),
('client','work','pref_age_max','Pref Age Max','text',10,true,false),
('client','work','pref_religion','Pref Religion','text',11,true,false),
('client','work','pref_caste','Pref Caste','text',12,true,false),
('client','work','pref_experience','Pref Experience','text',13,true,false),
('client','work','lead_source','Lead Source','text',14,true,false),
('client','work','lead_type','Lead Type','badge',15,true,false),
('client','work','ready_to_pay','Ready to Pay','boolean',16,true,false),
-- documents
('client','documents','contract_document_url','Contract','image',1,true,false),
('client','documents','payment_screenshot_url','Payment Proof','image',2,true,false),
-- notes
('client','notes','special_requirements','Special Requirements','text',1,true,false),
('client','notes','pref_notes','Preference Notes','text',2,true,false)
ON CONFLICT (entity_type, field_key) DO NOTHING;