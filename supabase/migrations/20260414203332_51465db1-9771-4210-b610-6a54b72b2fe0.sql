
CREATE TABLE public.manual_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  task_type text NOT NULL DEFAULT 'follow_up',
  title text NOT NULL DEFAULT '',
  notes text,
  priority text NOT NULL DEFAULT 'normal',
  due_date date,
  status text NOT NULL DEFAULT 'open',
  completed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.manual_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage manual_tasks" ON public.manual_tasks FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage manual_tasks" ON public.manual_tasks FOR ALL TO authenticated USING (true) WITH CHECK (true);
