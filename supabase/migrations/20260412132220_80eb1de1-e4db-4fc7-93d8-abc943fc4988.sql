
-- Create cuisines table
CREATE TABLE public.cuisines (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.cuisines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read cuisines" ON public.cuisines FOR SELECT TO public USING (true);
CREATE POLICY "Anon can manage cuisines" ON public.cuisines FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage cuisines" ON public.cuisines FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Create dishes table
CREATE TABLE public.dishes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cuisine_id UUID NOT NULL REFERENCES public.cuisines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.dishes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read dishes" ON public.dishes FOR SELECT TO public USING (true);
CREATE POLICY "Anon can manage dishes" ON public.dishes FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Auth can manage dishes" ON public.dishes FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Seed cuisines
INSERT INTO public.cuisines (name, sort_order) VALUES
  ('Punjabi', 0), ('Indian (South)', 1), ('Marathi', 2), ('Gujarati', 3),
  ('Bengali', 4), ('Tamil', 5), ('Kerala', 6), ('Italian', 7),
  ('Chinese', 8), ('Continental', 9), ('Indian (North)', 10), ('Jain', 11);

-- Seed dishes
DO $$
DECLARE
  cid UUID;
BEGIN
  SELECT id INTO cid FROM public.cuisines WHERE name = 'Punjabi';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Sarson da Saag', 0), (cid, 'Makki di Roti', 1), (cid, 'Butter Chicken', 2),
    (cid, 'Chole Bhature', 3), (cid, 'Rajma Chawal', 4), (cid, 'Paneer Tikka', 5),
    (cid, 'Amritsari Kulcha', 6), (cid, 'Lassi', 7), (cid, 'Dal Makhani', 8),
    (cid, 'Tandoori Chicken', 9), (cid, 'Aloo Paratha', 10);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Indian (South)';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Idli', 0), (cid, 'Dosa', 1), (cid, 'Sambar', 2), (cid, 'Rasam', 3),
    (cid, 'Uttapam', 4), (cid, 'Vada', 5), (cid, 'Appam', 6), (cid, 'Pongal', 7),
    (cid, 'Curd Rice', 8), (cid, 'Coconut Chutney', 9);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Marathi';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Puran Poli', 0), (cid, 'Misal Pav', 1), (cid, 'Vada Pav', 2),
    (cid, 'Pav Bhaji', 3), (cid, 'Poha', 4), (cid, 'Sabudana Khichdi', 5),
    (cid, 'Thalipeeth', 6), (cid, 'Modak', 7), (cid, 'Bharli Vangi', 8),
    (cid, 'Amti Dal', 9), (cid, 'Kothimbir Vadi', 10);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Gujarati';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Dhokla', 0), (cid, 'Khandvi', 1), (cid, 'Thepla', 2), (cid, 'Undhiyu', 3),
    (cid, 'Handvo', 4), (cid, 'Fafda-Jalebi', 5), (cid, 'Shrikhand', 6),
    (cid, 'Dal Dhokli', 7), (cid, 'Khakhra', 8);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Bengali';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Fish Curry', 0), (cid, 'Mishti Doi', 1), (cid, 'Rasgulla', 2),
    (cid, 'Luchi-Aloo Dum', 3), (cid, 'Shorshe Ilish', 4), (cid, 'Kosha Mangsho', 5),
    (cid, 'Chingri Malai Curry', 6), (cid, 'Aloo Posto', 7), (cid, 'Sandesh', 8);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Tamil';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Idli', 0), (cid, 'Dosa', 1), (cid, 'Sambar', 2), (cid, 'Rasam', 3),
    (cid, 'Pongal', 4), (cid, 'Chettinad Chicken', 5), (cid, 'Kothu Parotta', 6),
    (cid, 'Payasam', 7), (cid, 'Kozhukattai', 8);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Kerala';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Appam & Stew', 0), (cid, 'Puttu & Kadala Curry', 1), (cid, 'Kerala Fish Curry', 2),
    (cid, 'Avial', 3), (cid, 'Sadya Meals', 4), (cid, 'Malabar Biryani', 5),
    (cid, 'Palada Payasam', 6);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Italian';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Pasta (White Sauce)', 0), (cid, 'Pasta (Red Sauce)', 1), (cid, 'Pizza', 2),
    (cid, 'Risotto', 3), (cid, 'Bruschetta', 4), (cid, 'Lasagna', 5), (cid, 'Garlic Bread', 6);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Chinese';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Fried Rice', 0), (cid, 'Noodles (Hakka)', 1), (cid, 'Manchurian', 2),
    (cid, 'Spring Rolls', 3), (cid, 'Sweet Corn Soup', 4), (cid, 'Chili Chicken', 5),
    (cid, 'Momos', 6);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Continental';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Grilled Chicken', 0), (cid, 'Soups', 1), (cid, 'Salads', 2),
    (cid, 'Baked Dishes', 3), (cid, 'Omelettes', 4), (cid, 'Sandwiches', 5), (cid, 'Burgers', 6);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Indian (North)';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Dal Fry', 0), (cid, 'Paneer Butter Masala', 1), (cid, 'Aloo Gobi', 2),
    (cid, 'Palak Paneer', 3), (cid, 'Biryani', 4), (cid, 'Chole', 5),
    (cid, 'Kadhi Pakora', 6), (cid, 'Rajma', 7);

  SELECT id INTO cid FROM public.cuisines WHERE name = 'Jain';
  INSERT INTO public.dishes (cuisine_id, name, sort_order) VALUES
    (cid, 'Jain Dal', 0), (cid, 'Jain Sabji (no onion/garlic)', 1), (cid, 'Jain Pulao', 2),
    (cid, 'Jain Dhokla', 3), (cid, 'Jain Pasta', 4);
END $$;
