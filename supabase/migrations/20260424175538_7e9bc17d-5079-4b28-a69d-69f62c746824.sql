-- 1. COUNTRIES
CREATE TABLE public.countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  iso_code text NOT NULL UNIQUE,
  dial_code text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read countries" ON public.countries FOR SELECT USING (true);
CREATE POLICY "Auth can manage countries" ON public.countries FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage countries" ON public.countries FOR ALL TO anon USING (true) WITH CHECK (true);

-- 2. STATES
CREATE TABLE public.states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, name)
);
CREATE INDEX idx_states_country ON public.states(country_id);
ALTER TABLE public.states ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read states" ON public.states FOR SELECT USING (true);
CREATE POLICY "Auth can manage states" ON public.states FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage states" ON public.states FOR ALL TO anon USING (true) WITH CHECK (true);

-- 3. CITIES
CREATE TABLE public.cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state_id uuid NOT NULL REFERENCES public.states(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (state_id, name)
);
CREATE INDEX idx_cities_state ON public.cities(state_id);
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read cities" ON public.cities FOR SELECT USING (true);
CREATE POLICY "Auth can manage cities" ON public.cities FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage cities" ON public.cities FOR ALL TO anon USING (true) WITH CHECK (true);

-- 4. AREAS
CREATE TABLE public.areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name text NOT NULL,
  pincode text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (city_id, name)
);
CREATE INDEX idx_areas_city ON public.areas(city_id);
ALTER TABLE public.areas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read areas" ON public.areas FOR SELECT USING (true);
CREATE POLICY "Auth can manage areas" ON public.areas FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage areas" ON public.areas FOR ALL TO anon USING (true) WITH CHECK (true);

-- 5. SPECIAL DATES on clients
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS special_dates jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 6. HIRING ADDRESS on client_requirements
ALTER TABLE public.client_requirements
  ADD COLUMN IF NOT EXISTS hiring_address_type text DEFAULT 'current',
  ADD COLUMN IF NOT EXISTS hiring_address_country text,
  ADD COLUMN IF NOT EXISTS hiring_address_state text,
  ADD COLUMN IF NOT EXISTS hiring_address_city text,
  ADD COLUMN IF NOT EXISTS hiring_address_area text,
  ADD COLUMN IF NOT EXISTS hiring_address_pincode text,
  ADD COLUMN IF NOT EXISTS hiring_address_flat text,
  ADD COLUMN IF NOT EXISTS hiring_address_building text,
  ADD COLUMN IF NOT EXISTS hiring_address_landmark text;

-- 7. SEED DATA
INSERT INTO public.countries (name, iso_code, dial_code, sort_order) VALUES
  ('India', 'IN', '+91', 1),
  ('United Arab Emirates', 'AE', '+971', 2),
  ('United States', 'US', '+1', 3),
  ('United Kingdom', 'GB', '+44', 4),
  ('Singapore', 'SG', '+65', 5)
ON CONFLICT (name) DO NOTHING;

WITH india AS (SELECT id FROM public.countries WHERE iso_code = 'IN')
INSERT INTO public.states (country_id, name, code, sort_order)
SELECT india.id, s.name, s.code, s.ord FROM india,
  (VALUES
    ('Maharashtra','MH',1),
    ('Delhi','DL',2),
    ('Karnataka','KA',3),
    ('Tamil Nadu','TN',4),
    ('Gujarat','GJ',5),
    ('Telangana','TG',6),
    ('Uttar Pradesh','UP',7),
    ('West Bengal','WB',8)
  ) AS s(name, code, ord)
ON CONFLICT (country_id, name) DO NOTHING;

WITH mh AS (SELECT id FROM public.states WHERE name='Maharashtra')
INSERT INTO public.cities (state_id, name, sort_order)
SELECT mh.id, c.name, c.ord FROM mh,
  (VALUES ('Mumbai',1),('Pune',2),('Thane',3),('Navi Mumbai',4),('Nashik',5)) AS c(name,ord)
ON CONFLICT (state_id, name) DO NOTHING;

WITH dl AS (SELECT id FROM public.states WHERE name='Delhi')
INSERT INTO public.cities (state_id, name, sort_order)
SELECT dl.id, c.name, c.ord FROM dl,
  (VALUES ('New Delhi',1),('North Delhi',2),('South Delhi',3)) AS c(name,ord)
ON CONFLICT (state_id, name) DO NOTHING;

WITH mum AS (SELECT id FROM public.cities WHERE name='Mumbai')
INSERT INTO public.areas (city_id, name, pincode, sort_order)
SELECT mum.id, a.name, a.pin, a.ord FROM mum,
  (VALUES
    ('Andheri West','400058',1),
    ('Andheri East','400069',2),
    ('Bandra West','400050',3),
    ('Bandra East','400051',4),
    ('Borivali West','400092',5),
    ('Mira Road','401107',6),
    ('Powai','400076',7),
    ('Goregaon West','400062',8),
    ('Malad West','400064',9),
    ('Juhu','400049',10)
  ) AS a(name,pin,ord)
ON CONFLICT (city_id, name) DO NOTHING;