
-- ============================================
-- 1. CLEAN UP DUPLICATES BEFORE ADDING CONSTRAINTS
-- ============================================

-- Deduplicate active profile_shares (keep newest)
WITH dupes AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY client_id, maid_id 
    ORDER BY created_at DESC
  ) AS rn
  FROM profile_shares
  WHERE status NOT IN ('rejected', 'closed')
)
UPDATE profile_shares SET status = 'closed'
WHERE id IN (SELECT id FROM dupes WHERE rn > 1);

-- Deduplicate open replacement_requests
WITH dupes AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY client_id, current_maid_id 
    ORDER BY created_at DESC
  ) AS rn
  FROM replacement_requests
  WHERE status = 'open'
)
UPDATE replacement_requests SET status = 'cancelled'
WHERE id IN (SELECT id FROM dupes WHERE rn > 1);

-- Deduplicate active contracts per requirement
WITH dupes AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY requirement_id 
    ORDER BY created_at DESC
  ) AS rn
  FROM contracts
  WHERE status = 'active' AND requirement_id IS NOT NULL
)
UPDATE contracts SET status = 'cancelled', cancelled_at = now(), cancel_reason = 'Auto-cancelled (duplicate)'
WHERE id IN (SELECT id FROM dupes WHERE rn > 1);

-- ============================================
-- 2. UNIQUE INDEXES (DUPLICATE PREVENTION)
-- ============================================

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_share_client_maid
  ON profile_shares(client_id, maid_id)
  WHERE status NOT IN ('rejected', 'closed');

CREATE UNIQUE INDEX IF NOT EXISTS uniq_open_replacement_per_client_maid
  ON replacement_requests(client_id, current_maid_id)
  WHERE status = 'open';

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_contract_per_requirement
  ON contracts(requirement_id)
  WHERE status = 'active' AND requirement_id IS NOT NULL;

-- ============================================
-- 3. FOREIGN KEYS
-- ============================================

-- Clean orphans first
DELETE FROM contracts WHERE client_id NOT IN (SELECT id FROM clients);
DELETE FROM contracts WHERE maid_id NOT IN (SELECT id FROM maids);
UPDATE contracts SET requirement_id = NULL WHERE requirement_id IS NOT NULL AND requirement_id NOT IN (SELECT id FROM client_requirements);

DELETE FROM profile_shares WHERE client_id NOT IN (SELECT id FROM clients);
DELETE FROM profile_shares WHERE maid_id NOT IN (SELECT id FROM maids);

DELETE FROM manual_tasks WHERE client_id NOT IN (SELECT id FROM clients);

DELETE FROM replacement_requests WHERE client_id NOT IN (SELECT id FROM clients);
UPDATE replacement_requests SET current_maid_id = NULL WHERE current_maid_id IS NOT NULL AND current_maid_id NOT IN (SELECT id FROM maids);
UPDATE replacement_requests SET new_maid_id = NULL WHERE new_maid_id IS NOT NULL AND new_maid_id NOT IN (SELECT id FROM maids);
UPDATE replacement_requests SET requirement_id = NULL WHERE requirement_id IS NOT NULL AND requirement_id NOT IN (SELECT id FROM client_requirements);
UPDATE replacement_requests SET contract_id = NULL WHERE contract_id IS NOT NULL AND contract_id NOT IN (SELECT id FROM contracts);

DELETE FROM contract_payments WHERE contract_id NOT IN (SELECT id FROM contracts);
DELETE FROM client_maid_assignments WHERE client_id NOT IN (SELECT id FROM clients) OR maid_id NOT IN (SELECT id FROM maids);

-- contracts FKs
ALTER TABLE contracts
  ADD CONSTRAINT contracts_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE RESTRICT,
  ADD CONSTRAINT contracts_maid_id_fkey FOREIGN KEY (maid_id) REFERENCES maids(id) ON DELETE RESTRICT,
  ADD CONSTRAINT contracts_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES client_requirements(id) ON DELETE SET NULL,
  ADD CONSTRAINT contracts_renewal_of_fkey FOREIGN KEY (renewal_of) REFERENCES contracts(id) ON DELETE SET NULL;

-- profile_shares FKs
ALTER TABLE profile_shares
  ADD CONSTRAINT profile_shares_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  ADD CONSTRAINT profile_shares_maid_id_fkey FOREIGN KEY (maid_id) REFERENCES maids(id) ON DELETE CASCADE;

-- manual_tasks FK
ALTER TABLE manual_tasks
  ADD CONSTRAINT manual_tasks_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;

-- replacement_requests FKs
ALTER TABLE replacement_requests
  ADD CONSTRAINT replacement_requests_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  ADD CONSTRAINT replacement_requests_current_maid_id_fkey FOREIGN KEY (current_maid_id) REFERENCES maids(id) ON DELETE SET NULL,
  ADD CONSTRAINT replacement_requests_new_maid_id_fkey FOREIGN KEY (new_maid_id) REFERENCES maids(id) ON DELETE SET NULL,
  ADD CONSTRAINT replacement_requests_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES client_requirements(id) ON DELETE SET NULL,
  ADD CONSTRAINT replacement_requests_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE SET NULL;

-- client_maid_assignments FKs
ALTER TABLE client_maid_assignments
  ADD CONSTRAINT cma_client_id_fkey FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  ADD CONSTRAINT cma_maid_id_fkey FOREIGN KEY (maid_id) REFERENCES maids(id) ON DELETE CASCADE;

-- contract_payments FK (already exists in types but enforce)
DO $$ BEGIN
  ALTER TABLE contract_payments
    ADD CONSTRAINT contract_payments_contract_id_fkey FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================
-- 4. BLACKLIST SECURITY (TRIGGER-ENFORCED)
-- ============================================

CREATE OR REPLACE FUNCTION public.enforce_blacklist_admin_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (COALESCE(NEW.is_blacklisted, false) IS DISTINCT FROM COALESCE(OLD.is_blacklisted, false))
     OR (COALESCE(NEW.blacklist_reason, '') IS DISTINCT FROM COALESCE(OLD.blacklist_reason, ''))
     OR (COALESCE(NEW.blacklist_notes, '') IS DISTINCT FROM COALESCE(OLD.blacklist_notes, '')) THEN
    IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
      RAISE EXCEPTION 'Only admins can modify blacklist status';
    END IF;
    NEW.blacklisted_at := CASE WHEN NEW.is_blacklisted THEN now() ELSE NULL END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_blacklist_clients ON clients;
CREATE TRIGGER trg_enforce_blacklist_clients
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION public.enforce_blacklist_admin_only();

DROP TRIGGER IF EXISTS trg_enforce_blacklist_maids ON maids;
CREATE TRIGGER trg_enforce_blacklist_maids
  BEFORE UPDATE ON maids
  FOR EACH ROW EXECUTE FUNCTION public.enforce_blacklist_admin_only();

-- ============================================
-- 5. PERFORMANCE INDEXES (TASK SYSTEM)
-- ============================================

CREATE INDEX IF NOT EXISTS idx_manual_tasks_status_due ON manual_tasks(status, due_date) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_manual_tasks_reminder ON manual_tasks(reminder_at) WHERE status = 'open' AND reminder_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_manual_tasks_client ON manual_tasks(client_id);
CREATE INDEX IF NOT EXISTS idx_contracts_status ON contracts(status);
CREATE INDEX IF NOT EXISTS idx_contracts_end_date ON contracts(end_date) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_profile_shares_status ON profile_shares(status);
CREATE INDEX IF NOT EXISTS idx_replacement_requests_status ON replacement_requests(status);
