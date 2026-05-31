
-- Seed profile_sections + profile_fields for MAID and CLIENT entities
-- so DynamicProfile actually renders everything registration captures.

-- ============ MAID SECTIONS ============
INSERT INTO public.profile_sections (entity_type, section_key, label, order_index, is_visible_internal, is_visible_client, is_active) VALUES
('maid','basic','Basic Info',10,true,true,true),
('maid','contact','Contact',20,true,false,true),
('maid','services','Services',30,true,true,true),
('maid','skills','Skills',40,true,true,true),
('maid','cook','Cook Details',45,true,true,true),
('maid','work','Work & Salary',50,true,true,true),
('maid','availability','Availability',60,true,true,true),
('maid','experience','Experience',70,true,true,true),
('maid','languages','Languages',80,true,true,true),
('maid','pets','Pets',85,true,true,true),
('maid','address','Address',90,true,false,true),
('maid','documents','Documents',100,true,true,true),
('maid','partner','Partner',110,true,true,true),
('maid','source','Lead Source',120,true,false,true),
('maid','notes','Notes',130,true,false,true);

-- ============ MAID FIELDS ============
INSERT INTO public.profile_fields (entity_type, section_key, field_key, label, display_type, order_index, is_visible_internal, is_visible_client) VALUES
-- Basic
('maid','basic','age','Age','text',10,true,true),
('maid','basic','gender','Gender','text',20,true,true),
('maid','basic','date_of_birth','Date of Birth','date',30,true,false),
('maid','basic','marital_status','Marital Status','text',40,true,true),
('maid','basic','religion','Religion','text',50,true,true),
('maid','basic','community','Community','text',60,true,true),
('maid','basic','native_place','Native Place','text',70,true,true),
-- Contact
('maid','contact','phone','Phone','phone',10,true,false),
('maid','contact','alt_phone','Alt Phone','phone',20,true,false),
('maid','contact','email','Email','text',30,true,false),
('maid','contact','aadhaar_number','Aadhaar','text',40,true,false),
-- Services
('maid','services','services','Services','chip',10,true,true),
('maid','services','primary_service','Primary Service','badge',20,true,true),
-- Skills (grouped)
('maid','skills','skills','Skills','list',10,true,true),
-- Cook
('maid','cook','cook_details','Cooking','text',10,true,true),
-- Work
('maid','work','work_schedule','Schedule','text',10,true,true),
('maid','work','work_type','Work Type','text',20,true,true),
('maid','work','work_hours','Hours/Day','text',30,true,true),
('maid','work','salary_range','Salary Expected','currency',40,true,true),
('maid','work','salary_negotiable','Negotiable','boolean',50,true,true),
('maid','work','current_salary','Current Salary','currency',60,true,false),
('maid','work','work_area','Work Areas','chip',70,true,true),
-- Availability
('maid','availability','availability_text','Availability','text',10,true,true),
('maid','availability','available_from','Available From','date',20,true,true),
('maid','availability','joining_urgency','Joining Urgency','text',30,true,true),
('maid','availability','already_working','Already Working','boolean',40,true,false),
-- Experience
('maid','experience','experience_years','Years of Experience','text',10,true,true),
-- Languages
('maid','languages','languages','Languages','chip',10,true,true),
-- Pets
('maid','pets','pets','Pet Handling','chip',10,true,true),
-- Address
('maid','address','full_address','Address','text',10,true,false),
-- Documents
('maid','documents','documents','Documents','text',10,true,true),
-- Partner
('maid','partner','partner_name','Partner Name','text',10,true,true),
('maid','partner','partner_age','Partner Age','text',20,true,true),
('maid','partner','partner_phone','Partner Phone','phone',30,true,false),
('maid','partner','partner_skills','Partner Skills','chip',40,true,true),
('maid','partner','both_live_in','Live-in','boolean',50,true,true),
-- Source
('maid','source','lead_source','Lead Source','text',10,true,false),
('maid','source','referred_by_name','Referred By','text',20,true,false),
-- Notes
('maid','notes','caller_notes','Caller Notes','text',10,true,false);

-- ============ CLIENT SECTIONS ============
INSERT INTO public.profile_sections (entity_type, section_key, label, order_index, is_visible_internal, is_visible_client, is_active) VALUES
('client','basic','Basic Info',10,true,false,true),
('client','contact','Contact',20,true,false,true),
('client','address','Address',30,true,false,true),
('client','household','Household',40,true,false,true),
('client','requirement','Requirement',50,true,false,true),
('client','preferences','Preferences',60,true,false,true),
('client','commercial','Commercial',70,true,false,true),
('client','pipeline','Pipeline',80,true,false,true),
('client','source','Lead Source',90,true,false,true);

-- ============ CLIENT FIELDS ============
INSERT INTO public.profile_fields (entity_type, section_key, field_key, label, display_type, order_index, is_visible_internal, is_visible_client) VALUES
-- Basic
('client','basic','date_of_birth','Date of Birth','date',10,true,false),
('client','basic','marriage_anniversary','Anniversary','date',20,true,false),
('client','basic','marital_status','Marital Status','text',30,true,false),
('client','basic','pref_religion','Religion','text',40,true,false),
-- Contact
('client','contact','phone','Phone','phone',10,true,false),
('client','contact','email','Email','text',20,true,false),
-- Address
('client','address','full_address','Address','text',10,true,false),
-- Household
('client','household','bhk','BHK','text',10,true,false),
('client','household','num_persons','Family Size','text',20,true,false),
('client','household','has_pets','Has Pets','boolean',30,true,false),
('client','household','pets','Pets','chip',40,true,false),
-- Requirement
('client','requirement','services_needed','Services Needed','chip',10,true,false),
('client','requirement','primary_service','Primary Service','badge',20,true,false),
('client','requirement','work_type','Work Type','text',30,true,false),
('client','requirement','hours_needed','Hours','text',40,true,false),
('client','requirement','timing','Timing','text',50,true,false),
('client','requirement','live_in','Live-in','boolean',60,true,false),
('client','requirement','special_requirements','Special Requirements','text',70,true,false),
-- Preferences
('client','preferences','pref_age_min','Pref Age Min','text',10,true,false),
('client','preferences','pref_age_max','Pref Age Max','text',20,true,false),
('client','preferences','pref_experience','Pref Experience','text',30,true,false),
('client','preferences','pref_caste','Pref Caste','text',40,true,false),
('client','preferences','pref_locations','Pref Locations','chip',50,true,false),
('client','preferences','pref_notes','Pref Notes','text',60,true,false),
-- Commercial
('client','commercial','budget_range','Budget','currency',10,true,false),
('client','commercial','ready_to_pay','Ready to Pay','boolean',20,true,false),
('client','commercial','contract_offer_amount','Contract Offer','currency',30,true,false),
-- Pipeline
('client','pipeline','pipeline_stage','Stage','badge',10,true,false),
('client','pipeline','lead_score','Lead Score','text',20,true,false),
('client','pipeline','assigned_to','Assigned To','text',30,true,false),
-- Source
('client','source','lead_source','Lead Source','text',10,true,false);
