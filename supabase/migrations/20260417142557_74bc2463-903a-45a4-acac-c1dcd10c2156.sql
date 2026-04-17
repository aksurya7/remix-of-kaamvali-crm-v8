-- Add reminder tracking fields to manual_tasks
ALTER TABLE public.manual_tasks
  ADD COLUMN IF NOT EXISTS reminder_sent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_triggered_at timestamp with time zone;

-- Index to make the cron query fast and avoid full scans
CREATE INDEX IF NOT EXISTS idx_manual_tasks_reminder_due
  ON public.manual_tasks (reminder_at)
  WHERE status = 'open' AND reminder_sent = false AND reminder_at IS NOT NULL;

-- Reminder dispatch log (audit trail, future-ready for WhatsApp/push)
CREATE TABLE IF NOT EXISTS public.reminder_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL,
  client_id uuid,
  channel text NOT NULL DEFAULT 'internal',
  status text NOT NULL DEFAULT 'notified',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text,
  triggered_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reminder_logs_task_id ON public.reminder_logs(task_id);
CREATE INDEX IF NOT EXISTS idx_reminder_logs_triggered_at ON public.reminder_logs(triggered_at DESC);

ALTER TABLE public.reminder_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can view reminder_logs" ON public.reminder_logs FOR SELECT TO anon USING (true);
CREATE POLICY "Auth can view reminder_logs" ON public.reminder_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can insert reminder_logs" ON public.reminder_logs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Auth can insert reminder_logs" ON public.reminder_logs FOR INSERT TO authenticated WITH CHECK (true);

-- Enable required extensions for scheduled jobs
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;