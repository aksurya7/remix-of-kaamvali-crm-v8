
-- ============================================================
-- PHASE 1: MAID AVAILABILITY LIFECYCLE
-- ============================================================

-- 1) Maids: new availability columns
ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS availability_state text NOT NULL DEFAULT 'available_now',
  ADD COLUMN IF NOT EXISTS availability_reason_id uuid,
  ADD COLUMN IF NOT EXISTS availability_note text,
  ADD COLUMN IF NOT EXISTS availability_updated_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS availability_updated_by text,
  ADD COLUMN IF NOT EXISTS next_followup_date date;

-- Allowed states constraint (loose — we use trigger for richer validation)
ALTER TABLE public.maids
  DROP CONSTRAINT IF EXISTS maids_availability_state_check;
ALTER TABLE public.maids
  ADD CONSTRAINT maids_availability_state_check
  CHECK (availability_state IN (
    'available_now','future','on_job','notice_period','gaav','unreachable','not_interested'
  ));

CREATE INDEX IF NOT EXISTS idx_maids_availability_state ON public.maids(availability_state);
CREATE INDEX IF NOT EXISTS idx_maids_available_from ON public.maids(available_from);
CREATE INDEX IF NOT EXISTS idx_maids_next_followup_date ON public.maids(next_followup_date);

-- Backfill availability_state from legacy available_now boolean
UPDATE public.maids
   SET availability_state = CASE
     WHEN available_now = true THEN 'available_now'
     WHEN available_from IS NOT NULL AND available_from > CURRENT_DATE THEN 'future'
     ELSE 'available_now'
   END
 WHERE availability_state = 'available_now';

-- 2) Availability history table
CREATE TABLE IF NOT EXISTS public.maid_availability_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maid_id uuid NOT NULL,
  from_state text,
  to_state text NOT NULL,
  available_from_snapshot date,
  next_followup_date_snapshot date,
  reason_id uuid,
  reason_label text,
  note text,
  changed_by text NOT NULL DEFAULT 'System',
  changed_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'manual'
    CHECK (source IN ('manual','auto_flip','caller_confirm','import','system'))
);

CREATE INDEX IF NOT EXISTS idx_mah_maid_id ON public.maid_availability_history(maid_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_mah_to_state ON public.maid_availability_history(to_state);

GRANT SELECT, INSERT ON public.maid_availability_history TO anon;
GRANT SELECT, INSERT ON public.maid_availability_history TO authenticated;
GRANT ALL ON public.maid_availability_history TO service_role;

ALTER TABLE public.maid_availability_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon read availability history"
  ON public.maid_availability_history FOR SELECT TO anon USING (true);
CREATE POLICY "Anon insert availability history"
  ON public.maid_availability_history FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Auth read availability history"
  ON public.maid_availability_history FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth insert availability history"
  ON public.maid_availability_history FOR INSERT TO authenticated WITH CHECK (true);

-- 3) Validation trigger: future-ish states require reason + available_from
CREATE OR REPLACE FUNCTION public.validate_maid_availability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.availability_state IN ('future','on_job','notice_period','gaav') THEN
    IF NEW.available_from IS NULL THEN
      RAISE EXCEPTION 'available_from is required when availability_state is %', NEW.availability_state
        USING HINT = 'Set the date she will be available before saving.';
    END IF;
    IF NEW.availability_reason_id IS NULL THEN
      RAISE EXCEPTION 'availability_reason_id is required when availability_state is %', NEW.availability_state
        USING HINT = 'Pick an availability reason from the global vocabulary.';
    END IF;
  END IF;

  -- Auto-compute next_followup_date if state changed and caller did not set one
  IF TG_OP = 'UPDATE'
     AND NEW.availability_state IS DISTINCT FROM OLD.availability_state
     AND (NEW.next_followup_date IS NULL OR NEW.next_followup_date = OLD.next_followup_date) THEN
    NEW.next_followup_date := CASE NEW.availability_state
      WHEN 'available_now'  THEN NULL
      WHEN 'future'         THEN NEW.available_from - 3
      WHEN 'on_job'         THEN NEW.available_from - 5
      WHEN 'notice_period'  THEN NEW.available_from - 1
      WHEN 'gaav'           THEN NEW.available_from - 2
      WHEN 'unreachable'    THEN CURRENT_DATE + 2
      WHEN 'not_interested' THEN CURRENT_DATE + 30
      ELSE NEW.next_followup_date
    END;
  END IF;

  -- Stamp updated_at when state OR follow-up OR available_from changes
  IF TG_OP = 'UPDATE' AND (
       NEW.availability_state IS DISTINCT FROM OLD.availability_state
    OR NEW.available_from IS DISTINCT FROM OLD.available_from
    OR NEW.next_followup_date IS DISTINCT FROM OLD.next_followup_date
  ) THEN
    NEW.availability_updated_at := now();
  END IF;

  -- Mirror state into legacy boolean for backward compat
  NEW.available_now := (NEW.availability_state = 'available_now');

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_maid_availability ON public.maids;
CREATE TRIGGER trg_validate_maid_availability
  BEFORE INSERT OR UPDATE ON public.maids
  FOR EACH ROW EXECUTE FUNCTION public.validate_maid_availability();

-- 4) History trigger: log every state change
CREATE OR REPLACE FUNCTION public.log_maid_availability_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  reason_lbl text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.availability_state IS NOT DISTINCT FROM OLD.availability_state THEN
    RETURN NEW;
  END IF;

  IF NEW.availability_reason_id IS NOT NULL THEN
    SELECT label INTO reason_lbl FROM public.edit_reasons WHERE id = NEW.availability_reason_id;
  END IF;

  INSERT INTO public.maid_availability_history (
    maid_id, from_state, to_state,
    available_from_snapshot, next_followup_date_snapshot,
    reason_id, reason_label, note,
    changed_by, source
  ) VALUES (
    NEW.id,
    CASE WHEN TG_OP = 'UPDATE' THEN OLD.availability_state ELSE NULL END,
    NEW.availability_state,
    NEW.available_from,
    NEW.next_followup_date,
    NEW.availability_reason_id,
    reason_lbl,
    NEW.availability_note,
    COALESCE(NEW.availability_updated_by, 'System'),
    'manual'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_maid_availability_change ON public.maids;
CREATE TRIGGER trg_log_maid_availability_change
  AFTER INSERT OR UPDATE ON public.maids
  FOR EACH ROW EXECUTE FUNCTION public.log_maid_availability_change();

-- 5) Seed availability edit reasons
INSERT INTO public.edit_reasons (label, category, sort_order, is_active, is_system)
SELECT v.label, 'availability', v.ord, true, true
FROM (VALUES
  ('Gaav gayi', 10),
  ('Currently on a job', 20),
  ('Notice period running', 30),
  ('Festival / family event', 40),
  ('Health issue', 50),
  ('Unreachable — not picking up', 60),
  ('Not interested anymore', 70),
  ('Family emergency', 80),
  ('Wants higher salary — on hold', 90),
  ('Other', 100)
) AS v(label, ord)
WHERE NOT EXISTS (
  SELECT 1 FROM public.edit_reasons
  WHERE category = 'availability' AND label = v.label
);
