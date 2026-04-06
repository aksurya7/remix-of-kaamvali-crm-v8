
-- WhatsApp templates table
CREATE TABLE public.whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage templates" ON public.whatsapp_templates FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage templates" ON public.whatsapp_templates FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Message logs table
CREATE TABLE public.message_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid,
  sender text NOT NULL DEFAULT 'System',
  recipient_name text NOT NULL,
  recipient_phone text NOT NULL,
  message_body text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  template_id uuid REFERENCES public.whatsapp_templates(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.message_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can manage message_logs" ON public.message_logs FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage message_logs" ON public.message_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Add daily_whatsapp_limit to company_settings
ALTER TABLE public.company_settings ADD COLUMN IF NOT EXISTS daily_whatsapp_limit integer DEFAULT 50;

-- Insert default templates
INSERT INTO public.whatsapp_templates (name, body, category) VALUES
('Maid Profile Share', E'*{{name}}*\n📋 Services: {{services}}\n📍 Area: {{location}}\n💰 Salary: ₹{{salary}}\n🕐 Experience: {{experience}} years\n\n— Shared via kaamvali.com', 'maid'),
('Client Requirement', E'*New Requirement*\nClient: {{name}}\n📍 Location: {{location}}\nServices: {{services}}\n💰 Budget: ₹{{budget}}\n\nPlease check available maids.\n— kaamvali.com', 'client'),
('Job Opportunity', E'Hi {{name}},\n\nWe have a job opportunity for you!\n📍 Location: {{location}}\n💰 Salary: ₹{{salary}}\n\nInterested? Reply YES\n— kaamvali.com', 'campaign');
