-- 1. Add new columns
ALTER TABLE public.manual_tasks
  ADD COLUMN IF NOT EXISTS entity_type text NOT NULL DEFAULT 'client',
  ADD COLUMN IF NOT EXISTS entity_id uuid,
  ADD COLUMN IF NOT EXISTS assigned_to_user_id uuid,
  ADD COLUMN IF NOT EXISTS reminder_category text NOT NULL DEFAULT 'follow_up';

-- 2. Backfill entity_id from client_id for existing rows
UPDATE public.manual_tasks
SET entity_id = client_id
WHERE entity_id IS NULL AND client_id IS NOT NULL;

-- 3. Make client_id nullable (for maid/contract/general reminders)
ALTER TABLE public.manual_tasks ALTER COLUMN client_id DROP NOT NULL;

-- 4. Add validation constraint
ALTER TABLE public.manual_tasks DROP CONSTRAINT IF EXISTS manual_tasks_entity_type_check;
ALTER TABLE public.manual_tasks
  ADD CONSTRAINT manual_tasks_entity_type_check
  CHECK (entity_type IN ('client','maid','contract','general'));

ALTER TABLE public.manual_tasks DROP CONSTRAINT IF EXISTS manual_tasks_category_check;
ALTER TABLE public.manual_tasks
  ADD CONSTRAINT manual_tasks_category_check
  CHECK (reminder_category IN ('follow_up','call','payment','renewal','custom'));

-- 5. Indexes for entity + assignment lookups
CREATE INDEX IF NOT EXISTS idx_manual_tasks_entity ON public.manual_tasks(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_manual_tasks_assigned ON public.manual_tasks(assigned_to_user_id);

-- 6. Assignment enforcement trigger
CREATE OR REPLACE FUNCTION public.enforce_task_assignment_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_role text;
  target_role text;
BEGIN
  -- Skip if no assignment change or no auth context (system inserts)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.assigned_to_user_id IS NOT DISTINCT FROM OLD.assigned_to_user_id THEN
    RETURN NEW;
  END IF;

  IF NEW.assigned_to_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO current_role FROM public.profiles WHERE id = auth.uid();
  SELECT role INTO target_role FROM public.profiles WHERE id = NEW.assigned_to_user_id;

  -- Admin can assign to anyone
  IF current_role = 'admin' THEN
    RETURN NEW;
  END IF;

  -- Manager / manager_head can assign to self or callers
  IF current_role IN ('manager','manager_head') THEN
    IF NEW.assigned_to_user_id = auth.uid() OR target_role = 'caller' THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Managers can only assign reminders to themselves or callers';
  END IF;

  -- Caller (or anything else) can only assign to self
  IF NEW.assigned_to_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'You can only assign reminders to yourself';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_task_assignment ON public.manual_tasks;
CREATE TRIGGER trg_enforce_task_assignment
  BEFORE INSERT OR UPDATE ON public.manual_tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_task_assignment_rules();