ALTER TABLE public.manual_tasks
  ADD COLUMN IF NOT EXISTS reminder_at timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS reminder_option text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS is_overdue boolean DEFAULT false;