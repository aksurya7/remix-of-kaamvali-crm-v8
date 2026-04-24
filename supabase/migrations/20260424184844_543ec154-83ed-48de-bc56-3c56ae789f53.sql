-- Phase 2: Global Contract System

-- 1. One active contract per requirement (DB-enforced)
CREATE UNIQUE INDEX IF NOT EXISTS contracts_one_active_per_requirement
  ON public.contracts (requirement_id)
  WHERE status = 'active' AND requirement_id IS NOT NULL;

-- 2. Helpful index for lookups by status
CREATE INDEX IF NOT EXISTS contracts_status_idx ON public.contracts (status);

-- 3. Add 'replaced' as supported status (no enum, just doc) — values: draft, active, completed, cancelled, replaced
-- 4. Trigger: keep client_requirements + maids + revenue in sync with contract lifecycle
CREATE OR REPLACE FUNCTION public.sync_contract_side_effects()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hired_stage text;
BEGIN
  -- On INSERT of an active contract: mark requirement Hired + assign maid
  IF TG_OP = 'INSERT' AND NEW.status = 'active' AND NEW.requirement_id IS NOT NULL THEN
    SELECT name INTO hired_stage FROM public.pipeline_stages
      WHERE category = 'closed' AND lower(name) LIKE '%hire%' LIMIT 1;
    UPDATE public.client_requirements
      SET status = 'matched',
          assigned_maid_id = NEW.maid_id,
          pipeline_stage = COALESCE(hired_stage, pipeline_stage),
          updated_at = now()
      WHERE id = NEW.requirement_id;

    UPDATE public.clients SET enrolled_status = 'enrolled', updated_at = now() WHERE id = NEW.client_id;
    UPDATE public.maids SET times_hired = COALESCE(times_hired,0) + 1, updated_at = now() WHERE id = NEW.maid_id;
  END IF;

  -- Auto-create revenue entry when fee_received flips true
  IF (TG_OP = 'INSERT' AND NEW.fee_received = true AND COALESCE(NEW.total_fee,0) > 0)
     OR (TG_OP = 'UPDATE' AND NEW.fee_received = true AND COALESCE(OLD.fee_received,false) = false AND COALESCE(NEW.total_fee,0) > 0) THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.revenue_entries
      WHERE entity_type = 'contract' AND entity_id = NEW.id
    ) THEN
      INSERT INTO public.revenue_entries (entity_type, entity_id, requirement_id, amount, payment_type, notes, created_by)
      VALUES ('contract', NEW.id, NEW.requirement_id, NEW.total_fee, 'contract_fee',
              'Auto-created from contract ' || NEW.id, 'System');
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_contract_side_effects ON public.contracts;
CREATE TRIGGER trg_sync_contract_side_effects
AFTER INSERT OR UPDATE ON public.contracts
FOR EACH ROW EXECUTE FUNCTION public.sync_contract_side_effects();