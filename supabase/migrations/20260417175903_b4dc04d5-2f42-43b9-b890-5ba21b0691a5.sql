-- Seed default master data (idempotent)

-- Service categories
INSERT INTO public.service_categories (key, label, icon, sort_order) VALUES
  ('house_maid','House Maid','🏠',1),
  ('cook','Cook / Maharaj','👨‍🍳',2),
  ('babysitter','Babysitter / Nanny','👶',3),
  ('elder_care','Elder Care','👴',4),
  ('patient_care','Patient Care','🏥',5),
  ('japa_maid','Japa Maid','🤱',6),
  ('housekeeping','Housekeeping','🧹',7)
ON CONFLICT DO NOTHING;

-- Work types
INSERT INTO public.work_types (key, name, sort_order) VALUES
  ('full_time','Full Time',1),
  ('part_time','Part Time',2),
  ('live_in','Live In',3)
ON CONFLICT DO NOTHING;

-- Genders
INSERT INTO public.genders (name, sort_order) VALUES
  ('Female',1),('Male',2),('Other',3)
ON CONFLICT DO NOTHING;

-- Religions
INSERT INTO public.religions (name, sort_order) VALUES
  ('Hindu',1),('Muslim',2),('Christian',3),('Sikh',4),('Buddhist',5),('Jain',6),('Other',7)
ON CONFLICT DO NOTHING;

-- Communities (linked to religions)
INSERT INTO public.communities (name, religion_id, sort_order)
SELECT v.name, r.id, v.sort_order FROM (VALUES
  ('Brahmin','Hindu',1),('Maratha','Hindu',2),('Kshatriya','Hindu',3),('Vaishya','Hindu',4),('SC/ST','Hindu',5),('OBC','Hindu',6),
  ('Sunni','Muslim',1),('Shia','Muslim',2),
  ('Catholic','Christian',1),('Protestant','Christian',2),
  ('Other','Other',1)
) AS v(name, rel, sort_order)
JOIN public.religions r ON r.name = v.rel
ON CONFLICT DO NOTHING;

-- Hold reasons
INSERT INTO public.hold_reasons (name, sort_order) VALUES
  ('Budget Issue',1),('Travelling',2),('Family Discussion',3),('Comparing Options',4),('Other',5)
ON CONFLICT DO NOTHING;

-- Lost reasons
INSERT INTO public.lost_reasons (name, sort_order) VALUES
  ('Hired Elsewhere',1),('Budget Mismatch',2),('No Response',3),('Not Interested',4),('Wrong Number',5),('Other',6)
ON CONFLICT DO NOTHING;

-- Pipeline stages
INSERT INTO public.pipeline_stages (name, category, sort_order, is_default) VALUES
  ('Fresh','initial',1,true),
  ('Contacted','active',2,false),
  ('Interested','active',3,false),
  ('Profile Shared','active',4,false),
  ('Trial Scheduled','active',5,false),
  ('Hired','closed',6,false),
  ('Lost','closed',7,false),
  ('On Hold','closed',8,false)
ON CONFLICT DO NOTHING;

-- Cuisines (cook)
INSERT INTO public.cuisines (name, service_key, sort_order) VALUES
  ('North Indian','cook',1),('South Indian','cook',2),('Maharashtrian','cook',3),
  ('Gujarati','cook',4),('Bengali','cook',5),('Punjabi','cook',6),
  ('Chinese','cook',7),('Continental','cook',8),('Jain','cook',9)
ON CONFLICT DO NOTHING;

-- Dishes
INSERT INTO public.dishes (name, cuisine_id, sort_order)
SELECT v.name, c.id, v.sort_order FROM (VALUES
  ('Daal','North Indian',1),('Roti / Chapati','North Indian',2),('Sabji','North Indian',3),('Paratha','North Indian',4),('Pulao','North Indian',5),
  ('Idli','South Indian',1),('Dosa','South Indian',2),('Sambar','South Indian',3),('Rasam','South Indian',4),('Uttapam','South Indian',5),
  ('Puran Poli','Maharashtrian',1),('Misal','Maharashtrian',2),('Pav Bhaji','Maharashtrian',3),('Vada Pav','Maharashtrian',4),
  ('Dhokla','Gujarati',1),('Thepla','Gujarati',2),('Khandvi','Gujarati',3),('Undhiyu','Gujarati',4),
  ('Macher Jhol','Bengali',1),('Luchi','Bengali',2),('Rasgulla','Bengali',3),
  ('Sarson Da Saag','Punjabi',1),('Makki Di Roti','Punjabi',2),('Chole Bhature','Punjabi',3),
  ('Fried Rice','Chinese',1),('Hakka Noodles','Chinese',2),('Manchurian','Chinese',3),
  ('Pasta','Continental',1),('Sandwich','Continental',2),('Soup','Continental',3),('Salad','Continental',4)
) AS v(name, cuisine, sort_order)
JOIN public.cuisines c ON c.name = v.cuisine
ON CONFLICT DO NOTHING;

-- Custom skills per service
INSERT INTO public.custom_skills (name, service_type, sort_order)
SELECT v.name, v.service_type, v.sort_order FROM (VALUES
  ('Bathroom Cleaning','house_maid',1),('Floor Mopping','house_maid',2),('Floor Sweeping','house_maid',3),
  ('Dusting','house_maid',4),('Utensil Cleaning','house_maid',5),('Clothes Washing (Hand)','house_maid',6),
  ('Clothes Washing (Machine)','house_maid',7),('Clothes Ironing','house_maid',8),('Grocery Shopping','house_maid',9),
  ('Bed Making','house_maid',10),('Window Cleaning','house_maid',11),('Kitchen Cleaning','house_maid',12),
  ('Daal','cook',1),('Rice','cook',2),('Roti / Chapati','cook',3),('Sabji','cook',4),('Paratha','cook',5),
  ('Salad','cook',6),('Raita','cook',7),('Pulao / Biryani','cook',8),('Idli / Dosa','cook',9),
  ('Sambar','cook',10),('Pasta','cook',11),('Sandwich','cook',12),('Soup','cook',13),
  ('Changing Diaper','babysitter',1),('Feeding Baby','babysitter',2),('Baby Massage','babysitter',3),
  ('Preparing Baby for Sleep','babysitter',4),('Taking Baby for Walk','babysitter',5),
  ('Cleaning Baby Utensils','babysitter',6),('Washing Baby Clothes','babysitter',7),('Baby Bathing','babysitter',8),
  ('Preparing Baby Food','babysitter',9),('Playing with Baby','babysitter',10),('School Drop/Pick','babysitter',11),
  ('Bathing & Sponging','elder_care',1),('Feeding','elder_care',2),('Giving Medicines','elder_care',3),
  ('Massage','elder_care',4),('Taking Elderly for Walk','elder_care',5),('Cooking for Elderly','elder_care',6),
  ('Companionship','elder_care',7),('Monitoring Vitals','elder_care',8),
  ('Bathing & Sponging','patient_care',1),('Feeding','patient_care',2),('Giving Medicines','patient_care',3),
  ('Wound Dressing','patient_care',4),('Monitoring Vitals','patient_care',5),
  ('Physiotherapy Assistance','patient_care',6),('Night Duty','patient_care',7),('Hospital Assistance','patient_care',8),
  ('Mother Massage','japa_maid',1),('Newborn Care','japa_maid',2),('Baby Bathing','japa_maid',3),
  ('Baby Massage','japa_maid',4),('Cooking for Mother','japa_maid',5),('Mother Bathing Assistance','japa_maid',6),
  ('Night Duty for Baby','japa_maid',7),('Breastfeeding Support','japa_maid',8),('Cord Care','japa_maid',9),
  ('Deep Cleaning','housekeeping',1),('Organizing Wardrobes','housekeeping',2),('Laundry Management','housekeeping',3),
  ('Kitchen Deep Clean','housekeeping',4),('Bathroom Deep Clean','housekeeping',5),('Window Cleaning','housekeeping',6),
  ('Carpet Cleaning','housekeeping',7),('Pantry Management','housekeeping',8)
) AS v(name, service_type, sort_order)
ON CONFLICT DO NOTHING;