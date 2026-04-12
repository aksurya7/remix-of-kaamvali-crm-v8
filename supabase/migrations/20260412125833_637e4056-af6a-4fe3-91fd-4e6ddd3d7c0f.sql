
-- Religions table
CREATE TABLE public.religions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.religions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read religions" ON public.religions FOR SELECT USING (true);
CREATE POLICY "Auth can manage religions" ON public.religions FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage religions" ON public.religions FOR ALL TO anon USING (true) WITH CHECK (true);

-- Communities table
CREATE TABLE public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  religion_id uuid NOT NULL REFERENCES public.religions(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(religion_id, name)
);

ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read communities" ON public.communities FOR SELECT USING (true);
CREATE POLICY "Auth can manage communities" ON public.communities FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage communities" ON public.communities FOR ALL TO anon USING (true) WITH CHECK (true);

-- Genders table
CREATE TABLE public.genders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.genders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read genders" ON public.genders FOR SELECT USING (true);
CREATE POLICY "Auth can manage genders" ON public.genders FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage genders" ON public.genders FOR ALL TO anon USING (true) WITH CHECK (true);

-- Work types table
CREATE TABLE public.work_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  key text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.work_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read work_types" ON public.work_types FOR SELECT USING (true);
CREATE POLICY "Auth can manage work_types" ON public.work_types FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anon can manage work_types" ON public.work_types FOR ALL TO anon USING (true) WITH CHECK (true);

-- Seed religions
INSERT INTO public.religions (name, sort_order) VALUES
  ('Hindu', 0), ('Muslim', 1), ('Christian', 2), ('Sikh', 3),
  ('Buddhist', 4), ('Jain', 5), ('Parsi', 6), ('Other', 7);

-- Seed communities
INSERT INTO public.communities (religion_id, name, sort_order)
SELECT r.id, c.name, c.sort_order
FROM public.religions r
CROSS JOIN LATERAL (
  SELECT unnest AS name, row_number() OVER () - 1 AS sort_order
  FROM unnest(
    CASE r.name
      WHEN 'Hindu' THEN ARRAY['Marathi','Gujarati','Rajasthani','South Indian','North Indian','Brahmin','Baniya','Kshatriya','Scheduled Caste','Scheduled Tribe','OBC','Other']
      WHEN 'Muslim' THEN ARRAY['Sunni','Shia','Bohra','Pathan','Ansari','Sheikh','Syed','Other']
      WHEN 'Christian' THEN ARRAY['Catholic','Protestant','Syrian Christian','Evangelical','Other']
      WHEN 'Sikh' THEN ARRAY['Jat Sikh','Khatri','Ramgarhia','Mazhabhi','Other']
      WHEN 'Buddhist' THEN ARRAY['Ambedkarite','Theravada','Mahayana','Other']
      WHEN 'Jain' THEN ARRAY['Digambara','Shwetambara','Other']
      WHEN 'Parsi' THEN ARRAY['Parsi']
      WHEN 'Other' THEN ARRAY['Other']
    END
  )
) c;

-- Seed genders
INSERT INTO public.genders (name, sort_order) VALUES
  ('Female', 0), ('Male', 1), ('Other', 2);

-- Seed work types
INSERT INTO public.work_types (name, key, sort_order) VALUES
  ('Part Time', 'part_time', 0),
  ('Full Time', 'full_time', 1),
  ('Live In', 'live_in', 2);
