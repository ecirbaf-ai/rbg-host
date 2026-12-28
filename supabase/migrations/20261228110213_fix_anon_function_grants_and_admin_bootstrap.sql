/*
# Fix public access to security helper functions

1. Problem
   RLS policies on public tables (reward_catalog, campaigns, etc.) call
   is_staff() / is_super_admin(). Anonymous (not logged in) visitors evaluate
   those policies, but EXECUTE had been revoked from PUBLIC and granted only
   to authenticated. Result: every anon SELECT failed with
   "permission denied for function is_staff" (HTTP 401).

2. Fix
   - Grant EXECUTE on both helpers to anon and authenticated.
   - The functions are SECURITY DEFINER with pinned search_path and contain
     no secrets; they merely report whether the caller is active staff, so
     granting execute is safe. For unauthenticated callers auth.uid() is
     null and both functions correctly return false.

3. Also
   - Add a trusted server-side bootstrap trigger: when a user registers in
     auth.users with the RBG administrator email, a staff_members row with
     role 'super_admin' is created automatically. This assigns the admin
     role from a trusted database process (never from the client) and
     cannot be invoked or abused by end users.
   - Backfill: if the admin user already exists, insert the staff row now.
*/

GRANT EXECUTE ON FUNCTION public.is_staff() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO anon, authenticated;

DO $$
DECLARE
  v_admin_email text := 'nishimwefabri@gmail.com';
  v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id FROM auth.users WHERE lower(email) = v_admin_email;
  IF v_user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.staff_members WHERE user_id = v_user_id
  ) THEN
    INSERT INTO public.staff_members (user_id, full_name, role, is_active)
    VALUES (v_user_id, 'RBG Administrator', 'super_admin', true);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF lower(NEW.email) = 'nishimwefabri@gmail.com' THEN
    INSERT INTO public.staff_members (user_id, full_name, role, is_active)
    VALUES (NEW.id, 'RBG Administrator', 'super_admin', true)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_admin ON auth.users;
CREATE TRIGGER on_auth_user_created_admin
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
