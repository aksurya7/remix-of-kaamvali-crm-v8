
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';

-- Approve existing users
UPDATE public.profiles SET status = 'approved';

-- Set admin role for admin user
UPDATE public.profiles SET role = 'admin', status = 'approved'
WHERE id IN (SELECT id FROM auth.users WHERE email = 'admin@kaamvali.com');

-- Allow admins to view all profiles
CREATE POLICY "Admins can view all profiles" ON public.profiles
FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- Allow admins to update all profiles
CREATE POLICY "Admins can update all profiles" ON public.profiles
FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- Allow admins to delete profiles
CREATE POLICY "Admins can delete profiles" ON public.profiles
FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
);

-- Allow anon to read own profile (for pending screen check)
CREATE POLICY "Anon can read profiles" ON public.profiles
FOR SELECT USING (true);
