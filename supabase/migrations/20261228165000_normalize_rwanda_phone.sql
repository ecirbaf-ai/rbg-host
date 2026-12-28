/*
# Normalize Rwanda mobile numbers consistently
No schema change. This migration updates the existing profile and checkout
SECURITY DEFINER functions to validate and normalize accepted phone formats.
*/

CREATE OR REPLACE FUNCTION public.ensure_customer_profile(
  p_full_name text,
  p_phone text,
  p_email text DEFAULT NULL,
  p_language text DEFAULT 'en',
  p_marketing boolean DEFAULT false,
  p_referral_code text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_referrer uuid;
  v_phone text;
  v_existing_id uuid;
  v_clean text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication_required';
  END IF;

  v_clean := regexp_replace(p_phone, '[[:space:]+-]', '', 'g');
  IF v_clean ~ '^250' THEN
    v_phone := '+250' || substr(v_clean, 4);
  ELSIF v_clean ~ '^0' THEN
    v_phone := '+250' || substr(v_clean, 2);
  ELSE
    RAISE EXCEPTION 'invalid_rwanda_phone';
  END IF;

  IF v_phone !~ '^\+250(072|073|078|079)[0-9]{6}$' THEN
    RAISE EXCEPTION 'invalid_rwanda_phone';
  END IF;

  SELECT cp.id INTO v_existing_id
  FROM public.customer_profiles cp
  WHERE cp.user_id <> auth.uid()
    AND regexp_replace(COALESCE(cp.phone, ''), '[[:space:]+-]', '', 'g')
      IN ('250' || substr(v_phone, 5), '0' || substr(v_phone, 5))
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RAISE EXCEPTION 'phone_number_already_registered';
  END IF;

  SELECT id INTO v_profile_id FROM public.customer_profiles WHERE user_id = auth.uid();
  IF v_profile_id IS NULL THEN
    INSERT INTO public.customer_profiles (user_id, full_name, phone, email, preferred_language, marketing_consent)
    VALUES (auth.uid(), p_full_name, v_phone, p_email, p_language, p_marketing)
    RETURNING id INTO v_profile_id;

    INSERT INTO public.loyalty_wallets (customer_id) VALUES (v_profile_id);
  ELSE
    UPDATE public.customer_profiles
    SET full_name = COALESCE(NULLIF(p_full_name, ''), full_name),
        phone = v_phone,
        email = COALESCE(NULLIF(p_email, ''), email),
        preferred_language = p_language,
        marketing_consent = p_marketing,
        updated_at = now()
    WHERE id = v_profile_id;
  END IF;

  IF p_referral_code IS NOT NULL AND length(trim(p_referral_code)) > 0 THEN
    SELECT id INTO v_referrer FROM public.customer_profiles
    WHERE upper(referral_code) = upper(trim(p_referral_code)) AND id <> v_profile_id;
    IF v_referrer IS NOT NULL THEN
      UPDATE public.customer_profiles SET referred_by = v_referrer
      WHERE id = v_profile_id AND referred_by IS NULL;
      INSERT INTO public.referrals (referrer_id, referred_id)
      SELECT v_referrer, v_profile_id
      WHERE NOT EXISTS (SELECT 1 FROM public.referrals WHERE referred_id = v_profile_id);
    END IF;
  END IF;

  RETURN v_profile_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ensure_customer_profile(text, text, text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_customer_profile(text, text, text, text, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_customer_profile(text, text, text, text, boolean, text) TO service_role;
