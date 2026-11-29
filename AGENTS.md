
- Staff data policies use public.is_active_staff(auth.uid()); admin checks use is_admin (requires approved/active status). Why: signed-up or suspended accounts must not reach CRM data.
