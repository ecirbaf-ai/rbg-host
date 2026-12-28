/*
# Loyalty engine functions: profile bootstrap, atomic spin, atomic redemption

1. Purpose
   SECURITY DEFINER functions that enforce all financial/loyalty rules on the
   server so the browser can never determine or modify rewards.

2. Functions
   - ensure_customer_profile(p_full_name, p_phone, p_email, p_language, p_marketing, p_referral_code)
     Creates customer_profile + loyalty_wallet for the current auth user (idempotent).
     Processes a referral code by linking referred_by (self-referral blocked).
   - perform_spin(p_idempotency_key)
     Server-authoritative spin: checks active membership + active campaign +
     daily limit, creates spin_sessions row with predetermined reward points
     (active campaign bonus or 10 base points), records ledger entry, credits
     wallet, returns the full session. Idempotent: same key returns same result.
   - redeem_reward(p_reward_id)
     Atomic redemption: checks balance + stock, reserves stock, deducts points
     via ledger, creates redemption with claim code + QR secret. Rolls back on failure.

3. Security
   - All functions SECURITY DEFINER, search_path pinned.
   - EXECUTE revoked from PUBLIC/anon, granted to authenticated only.
   - service_role granted (used by edge functions).

4. Notes
   - No negative balances possible (wallet CHECK + explicit guard).
   - Unique ledger reference + unique idempotency_key prevent duplicates.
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
BEGIN
  SELECT id INTO v_profile_id FROM public.customer_profiles WHERE user_id = auth.uid();
  IF v_profile_id IS NULL THEN
    INSERT INTO public.customer_profiles (user_id, full_name, phone, email, preferred_language, marketing_consent)
    VALUES (auth.uid(), p_full_name, p_phone, p_email, p_language, p_marketing)
    RETURNING id INTO v_profile_id;

    INSERT INTO public.loyalty_wallets (customer_id) VALUES (v_profile_id);
  ELSE
    UPDATE public.customer_profiles
    SET full_name = COALESCE(NULLIF(p_full_name, ''), full_name),
        phone = COALESCE(NULLIF(p_phone, ''), phone),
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

CREATE OR REPLACE FUNCTION public.perform_spin(p_idempotency_key text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_profile public.customer_profiles%ROWTYPE;
  v_wallet public.loyalty_wallets%ROWTYPE;
  v_campaign public.campaigns%ROWTYPE;
  v_existing public.spin_sessions%ROWTYPE;
  v_session public.spin_sessions%ROWTYPE;
  v_points integer;
  v_prev_balance integer;
  v_new_balance integer;
  v_ref text;
  v_ledger_ref text;
  v_today_spins integer;
BEGIN
  SELECT * INTO v_profile FROM public.customer_profiles WHERE user_id = auth.uid();
  IF v_profile.id IS NULL THEN
    RETURN jsonb_build_object('error', 'no_profile');
  END IF;
  IF NOT v_profile.is_active THEN
    RETURN jsonb_build_object('error', 'account_restricted');
  END IF;

  -- idempotency: return existing result
  SELECT * INTO v_existing FROM public.spin_sessions
  WHERE idempotency_key = p_idempotency_key AND customer_id = v_profile.id;
  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'reference', v_existing.reference,
      'segment_id', v_existing.segment_id,
      'reward_points', v_existing.reward_points,
      'status', v_existing.status,
      'created_at', v_existing.created_at
    );
  END IF;

  -- daily limit
  SELECT count(*) INTO v_today_spins FROM public.spin_sessions
  WHERE customer_id = v_profile.id AND created_at >= date_trunc('day', now());

  -- active campaign
  SELECT * INTO v_campaign FROM public.campaigns
  WHERE status = 'active' AND current_date BETWEEN start_date AND end_date
  ORDER BY start_date DESC LIMIT 1;

  IF v_campaign.id IS NULL THEN
    RETURN jsonb_build_object('error', 'no_active_campaign');
  END IF;
  IF v_today_spins >= v_campaign.daily_spin_limit THEN
    RETURN jsonb_build_object('error', 'daily_limit_reached', 'limit', v_campaign.daily_spin_limit);
  END IF;

  -- predetermined benefit: campaign bonus, else base 10 points
  v_points := GREATEST(v_campaign.bonus_points, 10);

  SELECT * INTO v_wallet FROM public.loyalty_wallets WHERE customer_id = v_profile.id FOR UPDATE;
  IF v_wallet.id IS NULL THEN
    INSERT INTO public.loyalty_wallets (customer_id) VALUES (v_profile.id)
    RETURNING * INTO v_wallet;
  END IF;

  v_prev_balance := v_wallet.balance;
  v_new_balance := v_prev_balance + v_points;
  v_ref := 'SPIN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_ledger_ref := 'PL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  INSERT INTO public.spin_sessions (reference, customer_id, campaign_id, segment_id, reward_points, status, idempotency_key)
  VALUES (
    v_ref, v_profile.id, v_campaign.id,
    (SELECT id FROM public.spin_segments WHERE is_active ORDER BY sort_order LIMIT 1),
    v_points, 'completed', p_idempotency_key
  )
  RETURNING * INTO v_session;

  UPDATE public.loyalty_wallets
  SET balance = v_new_balance, total_earned = total_earned + v_points, updated_at = now()
  WHERE id = v_wallet.id;

  INSERT INTO public.points_ledger (reference, customer_id, entry_type, points_added, previous_balance, new_balance, description, source, actor)
  VALUES (v_ledger_ref, v_profile.id, 'earn_spin', v_points, v_prev_balance, v_new_balance,
          'Spin reward — ' || v_campaign.name, 'spin_engine', 'server');

  UPDATE public.customer_profiles SET updated_at = now() WHERE id = v_profile.id;

  RETURN jsonb_build_object(
    'reference', v_session.reference,
    'segment_id', v_session.segment_id,
    'reward_points', v_session.reward_points,
    'status', v_session.status,
    'campaign', v_campaign.name,
    'new_balance', v_new_balance,
    'created_at', v_session.created_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.redeem_reward(p_reward_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_profile public.customer_profiles%ROWTYPE;
  v_wallet public.loyalty_wallets%ROWTYPE;
  v_reward public.reward_catalog%ROWTYPE;
  v_redemption public.redemptions%ROWTYPE;
  v_new_balance integer;
  v_ref text;
  v_code text;
  v_secret text;
  v_ledger_ref text;
BEGIN
  SELECT * INTO v_profile FROM public.customer_profiles WHERE user_id = auth.uid();
  IF v_profile.id IS NULL THEN
    RETURN jsonb_build_object('error', 'no_profile');
  END IF;

  SELECT * INTO v_reward FROM public.reward_catalog WHERE id = p_reward_id AND is_active FOR UPDATE;
  IF v_reward.id IS NULL THEN
    RETURN jsonb_build_object('error', 'reward_unavailable');
  END IF;
  IF v_reward.stock_quantity < 1 THEN
    RETURN jsonb_build_object('error', 'out_of_stock');
  END IF;

  SELECT * INTO v_wallet FROM public.loyalty_wallets WHERE customer_id = v_profile.id FOR UPDATE;
  IF v_wallet.id IS NULL OR v_wallet.balance < v_reward.points_required THEN
    RETURN jsonb_build_object('error', 'insufficient_points', 'balance', COALESCE(v_wallet.balance, 0), 'required', v_reward.points_required);
  END IF;

  v_new_balance := v_wallet.balance - v_reward.points_required;
  v_ref := 'RDM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_code := 'RBG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_secret := replace(gen_random_uuid()::text, '-', '');
  v_ledger_ref := 'PL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  UPDATE public.reward_catalog SET stock_quantity = stock_quantity - 1, updated_at = now()
  WHERE id = v_reward.id AND stock_quantity > 0;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'out_of_stock');
  END IF;

  UPDATE public.loyalty_wallets
  SET balance = v_new_balance, total_redeemed = total_redeemed + v_reward.points_required, updated_at = now()
  WHERE id = v_wallet.id;

  INSERT INTO public.points_ledger (reference, customer_id, entry_type, points_deducted, previous_balance, new_balance, description, source, actor)
  VALUES (v_ledger_ref, v_profile.id, 'redeem', v_reward.points_required, v_wallet.balance, v_new_balance,
          'Redeemed: ' || v_reward.name, 'marketplace', 'server');

  INSERT INTO public.redemptions (reference, customer_id, reward_id, points_spent, claim_code, qr_secret, status, pickup_or_delivery)
  VALUES (v_ref, v_profile.id, v_reward.id, v_reward.points_required, v_code, v_secret, 'ready', v_reward.pickup_or_delivery)
  RETURNING * INTO v_redemption;

  RETURN jsonb_build_object(
    'reference', v_redemption.reference,
    'claim_code', v_redemption.claim_code,
    'qr_secret', v_redemption.qr_secret,
    'points_spent', v_redemption.points_spent,
    'new_balance', v_new_balance,
    'status', v_redemption.status
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ensure_customer_profile(text, text, text, text, boolean, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.perform_spin(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.redeem_reward(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_customer_profile(text, text, text, text, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.perform_spin(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_reward(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff(), public.is_super_admin(), public.ensure_customer_profile(text, text, text, text, boolean, text), public.perform_spin(text), public.redeem_reward(uuid) TO service_role;
