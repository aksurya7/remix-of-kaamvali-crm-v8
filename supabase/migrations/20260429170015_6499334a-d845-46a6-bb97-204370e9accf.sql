-- ======== MAIDS backfill ========
UPDATE maids SET
  date_of_birth = (CURRENT_DATE - ((COALESCE(age,30)*365 + floor(random()*365))::int))::date,
  marital_status = (ARRAY['single','married','widowed','divorced'])[1 + (CASE WHEN COALESCE(age,30)<25 THEN 0 WHEN COALESCE(age,30)<30 THEN floor(random()*2)::int ELSE 1+floor(random()*3)::int END)],
  start_time = (ARRAY['07:00','08:00','09:00','10:00','06:30'])[1+floor(random()*5)::int],
  end_time   = (ARRAY['17:00','18:00','19:00','20:00','21:00'])[1+floor(random()*5)::int],
  aadhaar_number = lpad((1000 + floor(random()*8999))::int::text,4,'0') || ' ' ||
                   lpad((1000 + floor(random()*8999))::int::text,4,'0') || ' ' ||
                   lpad((1000 + floor(random()*8999))::int::text,4,'0'),
  email = lower(regexp_replace(name,'[^a-zA-Z]','','g')) || floor(random()*999)::int::text || '@gmail.com',
  photo_url = 'https://i.pravatar.cc/300?u=' || id::text,
  available_from = CURRENT_DATE + (floor(random()*30))::int,
  joining_urgency = (ARRAY['immediate','within_week','within_month','flexible'])[1+floor(random()*4)::int],
  current_salary = CASE WHEN COALESCE(already_working,false) THEN COALESCE(salary_expectation,10000) - 1000 ELSE NULL END,
  pet_friendly = random() < 0.4,
  pet_types_handled = CASE WHEN random()<0.3 THEN ARRAY['dog','cat']::text[] WHEN random()<0.5 THEN ARRAY['dog']::text[] ELSE '{}'::text[] END,
  agency_name = CASE WHEN lead_source='agency' THEN (ARRAY['Sai Placement','Help Mate','Urban Care','Trusted Maids'])[1+floor(random()*4)::int] ELSE NULL END
WHERE date_of_birth IS NULL;

-- Maid IDs unique sequential
WITH ranked AS (
  SELECT id, row_number() OVER (ORDER BY created_at) AS rn FROM maids
)
UPDATE maids m SET maid_id = 'M-' || lpad(ranked.rn::text,4,'0')
FROM ranked WHERE m.id = ranked.id AND (m.maid_id IS NULL OR m.maid_id NOT LIKE 'M-%');

-- ======== CLIENTS backfill ========
UPDATE clients SET
  timing = (ARRAY['07:00','08:00','09:00','10:00'])[1+floor(random()*4)::int] || ' - ' || (ARRAY['18:00','19:00','20:00','21:00'])[1+floor(random()*4)::int]
WHERE timing IS NULL;

UPDATE clients SET
  marital_status = (ARRAY['single','married','married','married','married'])[1+floor(random()*5)::int],
  date_of_birth = (CURRENT_DATE - (((25 + floor(random()*30))*365)::int))::date,
  email = lower(regexp_replace(client_name,'[^a-zA-Z]','','g')) || floor(random()*999)::int::text || '@gmail.com',
  marriage_anniversary = CASE WHEN random() < 0.6 THEN (CURRENT_DATE - ((floor(random()*15)+1)*365)::int)::date ELSE NULL END,
  special_dates = jsonb_build_array(
    jsonb_build_object('label','Spouse Birthday','date',(CURRENT_DATE + (floor(random()*365))::int)::text),
    jsonb_build_object('label','Child Birthday','date',(CURRENT_DATE + (floor(random()*365))::int)::text)
  ),
  pref_locations = ARRAY[address_area, address_city]::text[],
  assigned_to = (ARRAY['Admin','Priya (Caller)','Rahul (Caller)','Neha (Manager)','Vikas (Caller)'])[1+floor(random()*5)::int],
  special_requirements = (ARRAY[
    'Need someone trustworthy and punctual',
    'Vegetarian household, no non-veg cooking',
    'Pet-friendly required (1 dog at home)',
    'Should know basic English',
    'Prefers female maid only',
    'Live-in with separate room provided',
    'Must be okay with elderly care',
    'Experience with newborns required'
  ])[1+floor(random()*8)::int],
  payment_mode = (ARRAY['cash','upi','bank_transfer'])[1+floor(random()*3)::int],
  contract_offer_amount = COALESCE(budget_max,15000)
WHERE date_of_birth IS NULL;

-- Client IDs unique sequential
WITH ranked AS (
  SELECT id, row_number() OVER (ORDER BY created_at) AS rn FROM clients
)
UPDATE clients c SET client_id = 'C-' || lpad(ranked.rn::text,4,'0')
FROM ranked WHERE c.id = ranked.id;

-- ======== REQUIREMENTS backfill ========
UPDATE client_requirements SET
  start_time = (ARRAY['07:00','08:00','09:00','10:00'])[1+floor(random()*4)::int]::time,
  end_time   = (ARRAY['17:00','18:00','19:00','20:00','21:00'])[1+floor(random()*5)::int]::time,
  need_by_date = CURRENT_DATE + (floor(random()*30))::int,
  duration_value = (ARRAY[3,6,12,24])[1+floor(random()*4)::int],
  duration_unit = 'months',
  stay_type = CASE WHEN work_type='live_in' THEN 'live_in' ELSE 'live_out' END,
  notes = (ARRAY[
    'Family of 4, looking for reliable help',
    'Needs to handle full kitchen + cleaning',
    'Elderly parent care also needed sometimes',
    'Two-shift work preferred',
    'Speaks Hindi/English mandatory',
    'Trial of 2 days expected before hiring',
    'Long-term commitment needed',
    'Weekends off OK'
  ])[1+floor(random()*8)::int],
  skills = jsonb_build_object(service_type,
    CASE service_type
      WHEN 'house_maid' THEN to_jsonb(ARRAY['Sweeping','Mopping','Utensils','Dusting'])
      WHEN 'cook' THEN to_jsonb(ARRAY['Roti/Chapati','Sabzi','Dal','Rice'])
      WHEN 'babysitter' THEN to_jsonb(ARRAY['Toddler Care','Feeding','School Pickup'])
      WHEN 'elder_care' THEN to_jsonb(ARRAY['Companionship','Medicine Reminder','Mobility Help'])
      WHEN 'patient_care' THEN to_jsonb(ARRAY['Bedridden Care','Wound Dressing'])
      WHEN 'japa_maid' THEN to_jsonb(ARRAY['Newborn Massage','Mother Care','Baby Bathing'])
      WHEN 'housekeeping' THEN to_jsonb(ARRAY['Deep Cleaning','Window Cleaning'])
      ELSE to_jsonb(ARRAY['General'])
    END),
  cook_details = CASE WHEN service_type = 'cook' THEN
    jsonb_build_object(
      'diet_type', (ARRAY['veg','non_veg','both'])[1+floor(random()*3)::int],
      'cuisines', to_jsonb((ARRAY['North Indian','South Indian','Maharashtrian','Gujarati','Punjabi'])[1:2+floor(random()*3)::int]),
      'best_dishes', to_jsonb(ARRAY['Dal Tadka','Roti','Sabzi'])
    )
  ELSE cook_details END
WHERE start_time IS NULL;