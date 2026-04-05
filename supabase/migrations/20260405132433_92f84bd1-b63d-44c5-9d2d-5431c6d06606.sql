
-- Drop existing triggers if any
DROP TRIGGER IF EXISTS update_maids_updated_at ON public.maids;
DROP TRIGGER IF EXISTS update_clients_updated_at ON public.clients;
DROP TRIGGER IF EXISTS update_company_settings_updated_at ON public.company_settings;
DROP TRIGGER IF EXISTS update_knowledge_base_updated_at ON public.knowledge_base;

-- Re-create triggers
CREATE TRIGGER update_maids_updated_at BEFORE UPDATE ON public.maids FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_company_settings_updated_at BEFORE UPDATE ON public.company_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_knowledge_base_updated_at BEFORE UPDATE ON public.knowledge_base FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_maids_phone ON public.maids (phone);
CREATE INDEX IF NOT EXISTS idx_maids_status ON public.maids (status);
CREATE INDEX IF NOT EXISTS idx_maids_work_area ON public.maids (work_area);
CREATE INDEX IF NOT EXISTS idx_maids_services ON public.maids USING gin (services);
CREATE INDEX IF NOT EXISTS idx_clients_status ON public.clients (status);

-- Seed company_settings
INSERT INTO public.company_settings (company_name, primary_color, max_employees)
SELECT 'KaamCRM', '#f97316', 10
WHERE NOT EXISTS (SELECT 1 FROM public.company_settings LIMIT 1);
