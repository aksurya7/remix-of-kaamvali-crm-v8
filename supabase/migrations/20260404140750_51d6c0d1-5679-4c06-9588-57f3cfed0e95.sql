
-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Maids table
CREATE TABLE public.maids (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  alt_phone TEXT,
  age INTEGER,
  gender TEXT NOT NULL DEFAULT 'female',
  religion TEXT,
  photo_url TEXT,
  work_area TEXT NOT NULL,
  current_address TEXT NOT NULL,
  native_place TEXT,
  services TEXT[] NOT NULL DEFAULT '{}',
  work_type TEXT NOT NULL DEFAULT 'full_time',
  work_hours TEXT NOT NULL DEFAULT '8',
  skills JSONB NOT NULL DEFAULT '{}',
  cook_details JSONB,
  salary_expectation INTEGER,
  experience_years INTEGER,
  languages TEXT[] NOT NULL DEFAULT '{}',
  caller_notes TEXT,
  referred_by_name TEXT,
  referred_by_phone TEXT,
  lead_source TEXT NOT NULL DEFAULT 'other',
  acquisition_cost INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  times_shared INTEGER NOT NULL DEFAULT 0,
  times_shortlisted INTEGER NOT NULL DEFAULT 0,
  times_hired INTEGER NOT NULL DEFAULT 0,
  documents JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.maids ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view maids" ON public.maids FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert maids" ON public.maids FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update maids" ON public.maids FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can delete maids" ON public.maids FOR DELETE TO authenticated USING (true);

CREATE TRIGGER update_maids_updated_at BEFORE UPDATE ON public.maids FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Clients table
CREATE TABLE public.clients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  location TEXT NOT NULL,
  services_needed TEXT[] NOT NULL DEFAULT '{}',
  budget_min INTEGER NOT NULL DEFAULT 0,
  budget_max INTEGER NOT NULL DEFAULT 0,
  hours_needed TEXT NOT NULL DEFAULT '8',
  timing TEXT,
  bhk TEXT,
  num_persons INTEGER DEFAULT 1,
  live_in BOOLEAN DEFAULT false,
  special_requirements TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view clients" ON public.clients FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert clients" ON public.clients FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update clients" ON public.clients FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can delete clients" ON public.clients FOR DELETE TO authenticated USING (true);

CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Company settings (single row)
CREATE TABLE public.company_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_name TEXT NOT NULL DEFAULT 'KaamCRM',
  logo_url TEXT,
  primary_color TEXT DEFAULT '#f97316',
  knowledge_base_text TEXT,
  max_employees INTEGER DEFAULT 10,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view settings" ON public.company_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can update settings" ON public.company_settings FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert settings" ON public.company_settings FOR INSERT TO authenticated WITH CHECK (true);

CREATE TRIGGER update_company_settings_updated_at BEFORE UPDATE ON public.company_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Knowledge base articles
CREATE TABLE public.knowledge_base (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.knowledge_base ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view kb" ON public.knowledge_base FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert kb" ON public.knowledge_base FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update kb" ON public.knowledge_base FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated users can delete kb" ON public.knowledge_base FOR DELETE TO authenticated USING (true);

CREATE TRIGGER update_kb_updated_at BEFORE UPDATE ON public.knowledge_base FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Storage bucket for maid documents
INSERT INTO storage.buckets (id, name, public) VALUES ('maid-documents', 'maid-documents', true);

CREATE POLICY "Anyone can view maid documents" ON storage.objects FOR SELECT USING (bucket_id = 'maid-documents');
CREATE POLICY "Authenticated users can upload maid documents" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'maid-documents');
CREATE POLICY "Authenticated users can update maid documents" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'maid-documents');
CREATE POLICY "Authenticated users can delete maid documents" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'maid-documents');

-- Insert default company settings
INSERT INTO public.company_settings (company_name) VALUES ('KaamCRM');
