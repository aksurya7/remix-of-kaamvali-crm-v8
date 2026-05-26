
-- Ensure pgcrypto is available for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
DECLARE
  u record;
  uid uuid;
BEGIN
  FOR u IN
    SELECT * FROM (VALUES
      ('admin@kaamvali.test',   'Admin@12345',   'Admin User',   'admin'),
      ('manager@kaamvali.test', 'Manager@12345', 'Manager Head', 'manager_head'),
      ('caller@kaamvali.test',  'Caller@12345',  'Caller One',   'caller')
    ) AS t(email, pwd, full_name, role)
  LOOP
    -- Skip if exists
    SELECT id INTO uid FROM auth.users WHERE email = u.email;
    IF uid IS NULL THEN
      uid := gen_random_uuid();
      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, recovery_sent_at, last_sign_in_at,
        raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
      ) VALUES (
        '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
        u.email, extensions.crypt(u.pwd, extensions.gen_salt('bf')),
        now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', u.full_name),
        now(), now(), '', '', '', ''
      );
      INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
      VALUES (gen_random_uuid(), uid, jsonb_build_object('sub', uid::text, 'email', u.email), 'email', uid::text, now(), now(), now());
    END IF;

    -- Upsert profile with approved status + correct role
    INSERT INTO public.profiles (id, full_name, email, role, status)
    VALUES (uid, u.full_name, u.email, u.role, 'approved')
    ON CONFLICT (id) DO UPDATE
      SET role = EXCLUDED.role, status = 'approved', full_name = EXCLUDED.full_name, email = EXCLUDED.email;
  END LOOP;
END $$;
