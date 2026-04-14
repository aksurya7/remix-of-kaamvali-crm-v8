
-- Add last_activity_at to clients for efficient follow-up tracking
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS last_activity_at timestamp with time zone DEFAULT now();

-- Backfill from activity_logs or updated_at
UPDATE public.clients c SET last_activity_at = COALESCE(
  (SELECT MAX(al.created_at) FROM public.activity_logs al WHERE al.related_entity_id = c.id AND al.related_entity_type = 'client'),
  c.updated_at,
  c.created_at
);
