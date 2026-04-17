-- Enforce uniqueness on service_categories
CREATE UNIQUE INDEX IF NOT EXISTS service_categories_key_unique ON public.service_categories (lower(key));
CREATE UNIQUE INDEX IF NOT EXISTS service_categories_label_unique ON public.service_categories (lower(label));

-- Enable realtime so Add Maid sees new services instantly
ALTER TABLE public.service_categories REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.service_categories;