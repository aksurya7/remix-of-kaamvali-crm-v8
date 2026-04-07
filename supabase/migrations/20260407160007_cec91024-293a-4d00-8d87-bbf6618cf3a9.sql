
-- Service categories table
CREATE TABLE public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  label text NOT NULL,
  icon text NOT NULL DEFAULT '🔧',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed with existing services
INSERT INTO public.service_categories (key, label, icon, sort_order) VALUES
('house_maid','House Maid','🏠',0),
('cook','Cook / Maharaj','👨‍🍳',1),
('babysitter','Babysitter / Nanny','👶',2),
('elder_care','Elder Care','👴',3),
('patient_care','Patient Care','🏥',4),
('japa_maid','Japa Maid','🤱',5),
('housekeeping','Housekeeping','🧹',6);

ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read service_categories" ON public.service_categories FOR SELECT TO public USING (true);
CREATE POLICY "Anon can manage service_categories" ON public.service_categories FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage service_categories" ON public.service_categories FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Add pref_notes and ready_to_pay_status to clients
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS pref_notes text;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS ready_to_pay_status text DEFAULT 'not_asked';
