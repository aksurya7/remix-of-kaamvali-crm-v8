ALTER TABLE public.client_requirements 
  ADD COLUMN family_members integer DEFAULT null,
  ADD COLUMN house_type text DEFAULT null,
  ADD COLUMN urgency text DEFAULT 'normal',
  ADD COLUMN hiring_timeline text DEFAULT null,
  ADD COLUMN stay_type text DEFAULT null;