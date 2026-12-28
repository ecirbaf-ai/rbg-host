/*
# RBG New Year Gifts 2027 — paid spin, payment approval, and profit engine
Preserves existing records and adds only the new gaming/payment structures.
*/

ALTER TABLE public.gift_products
  ADD COLUMN IF NOT EXISTS tier integer,
  ADD COLUMN IF NOT EXISTS cost_rwf integer NOT NULL DEFAULT 0 CHECK (cost_rwf >= 0),
  ADD COLUMN IF NOT EXISTS approved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS profit_multiplier numeric NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS margin_floor_rwf integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_cost_percent integer NOT NULL DEFAULT 40;

CREATE TABLE IF NOT EXISTS public.payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_name text NOT NULL,
  phone text NOT NULL,
  tier integer NOT NULL CHECK (tier IN (500,1000,2000)),
  momo_transaction_id text NOT NULL UNIQUE,
  screenshot_url text,
  amount_rwf integer NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by uuid REFERENCES auth.users(id),
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_payment_requests_status ON public.payment_requests(status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_requests_momo_tx ON public.payment_requests(momo_transaction_id);

CREATE TABLE IF NOT EXISTS public.spin_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  tier integer NOT NULL CHECK (tier IN (500,1000,2000)),
  payment_request_id uuid NOT NULL REFERENCES public.payment_requests(id),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','USED','EXPIRED')),
  used_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.spin_rules (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  outcome_mode text NOT NULL DEFAULT 'AUTO_PROFIT_ENGINE'
    CHECK (outcome_mode IN ('AUTO_PROFIT_ENGINE','ADMIN_FORCE_WIN_GIFT','ADMIN_FORCE_LOSE','SCHEDULED_WIN_AT_SPIN_N')),
  win_chance_percent integer NOT NULL DEFAULT 15 CHECK (win_chance_percent BETWEEN 0 AND 100),
  max_gift_cost_percent integer NOT NULL DEFAULT 40 CHECK (max_gift_cost_percent BETWEEN 0 AND 100),
  profit_reserve_rwf integer NOT NULL DEFAULT 0 CHECK (profit_reserve_rwf >= 0),
  allow_first_player_hook boolean NOT NULL DEFAULT false,
  pause_high_tier_on_low_profit boolean NOT NULL DEFAULT true,
  scheduled_win_at integer,
  forced_gift_id uuid REFERENCES public.gift_products(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.spin_rules(id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.spin_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spin_code_id uuid NOT NULL REFERENCES public.spin_codes(id),
  player_name text NOT NULL,
  phone text NOT NULL,
  tier integer NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('WIN','LOSE')),
  gift_id uuid REFERENCES public.gift_products(id),
  claim_code text UNIQUE,
  decision_reason text NOT NULL,
  net_profit_before_rwf integer NOT NULL,
  net_profit_after_rwf integer,
  random_roll integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_code text NOT NULL UNIQUE,
  spin_history_id uuid NOT NULL REFERENCES public.spin_history(id),
  gift_id uuid NOT NULL REFERENCES public.gift_products(id),
  player_name text NOT NULL,
  phone text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING_PICKUP'
    CHECK (status IN ('PENDING_PICKUP','DELIVERED','CANCELLED')),
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.rbg_total_verified_deposits(p_tier integer DEFAULT NULL)
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(sum(amount_rwf),0)
  FROM public.payment_requests
  WHERE status='APPROVED'
    AND (p_tier IS NULL OR tier=p_tier);
$$;

CREATE OR REPLACE FUNCTION public.rbg_total_awarded_cost(p_tier integer DEFAULT NULL)
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(sum(g.cost_rwf),0)
  FROM public.spin_history h
  JOIN public.gift_products g ON g.id=h.gift_id
  WHERE h.outcome='WIN'
    AND (p_tier IS NULL OR h.tier=p_tier);
$$;

ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spin_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spin_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spin_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_requests_admin" ON public.payment_requests;
CREATE POLICY "payment_requests_admin" ON public.payment_requests FOR ALL TO authenticated
USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "spin_codes_owner_admin" ON public.spin_codes;
CREATE POLICY "spin_codes_owner_admin" ON public.spin_codes FOR SELECT TO authenticated
USING (public.is_super_admin());

DROP POLICY IF EXISTS "spin_rules_public" ON public.spin_rules;
CREATE POLICY "spin_rules_public" ON public.spin_rules FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "spin_rules_admin" ON public.spin_rules;
CREATE POLICY "spin_rules_admin" ON public.spin_rules FOR ALL TO authenticated
USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "spin_history_owner_admin" ON public.spin_history;
CREATE POLICY "spin_history_owner_admin" ON public.spin_history FOR SELECT TO authenticated USING (public.is_super_admin());

DROP POLICY IF EXISTS "claims_owner_admin" ON public.claims;
CREATE POLICY "claims_owner_admin" ON public.claims FOR ALL TO authenticated
USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "gift_products_super_admin_manage" ON public.gift_products;
CREATE POLICY "gift_products_super_admin_manage" ON public.gift_products FOR ALL TO authenticated
USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

GRANT SELECT ON public.spin_rules TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;

-- Repair/normalize the sole provisioned Super Admin account server-side.
DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT id INTO v_admin_id
  FROM auth.users
  WHERE lower(trim(email)) = 'nishimwefabri@gmail.com'
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_admin_id IS NOT NULL THEN
    INSERT INTO public.staff_members(user_id,full_name,role,is_active)
    VALUES (v_admin_id,'RBG Super Administrator','super_admin',true)
    ON CONFLICT (user_id) DO UPDATE
      SET role='super_admin',is_active=true,full_name='RBG Super Administrator',updated_at=now();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF lower(trim(NEW.email)) = 'nishimwefabri@gmail.com' THEN
    INSERT INTO public.staff_members(user_id,full_name,role,is_active)
    VALUES (NEW.id,'RBG Super Administrator','super_admin',true)
    ON CONFLICT (user_id) DO UPDATE
      SET role='super_admin',is_active=true,full_name='RBG Super Administrator',updated_at=now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_admin ON auth.users;
CREATE TRIGGER on_auth_user_created_admin
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

INSERT INTO public.gift_products
(name, description, category, product_code, selling_price_rwf, tier, cost_rwf, stock_quantity, image_url, sizes, colours, specifications, collection_location, is_available, approved)
SELECT v.name,v.description,v.category,v.code,v.price,v.tier,v.cost,v.stock,v.image,'[]','[]','{}',v.location,true,true
FROM (VALUES
  ('Classic Necklace','Elegant New Year necklace','Accessories','RBG-BRONZE-NECK-001',500,500,200,12,'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Wrist Bracelet','Simple everyday bracelet','Accessories','RBG-BRONZE-BRAC-002',500,500,180,12,'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Keychain Set','Premium RBG keychain set','Accessories','RBG-BRONZE-KEY-003',500,500,150,15,'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Phone Stand','Adjustable desktop phone stand','Electronics','RBG-BRONZE-STAND-004',500,500,220,10,'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Branded T-Shirt','Official RBG New Year branded T-shirt','RBG T-shirts','RBG-SILVER-SHIRT-001',1000,1000,400,10,'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Baseball Cap','Classic RBG baseball cap','Accessories','RBG-SILVER-CAP-002',1000,1000,350,10,'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Thermal Water Bottle','Reusable insulated water bottle','Accessories','RBG-SILVER-BOTTLE-003',1000,1000,420,10,'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Classic Sneakers','Comfortable everyday sneakers','Sneakers','RBG-GOLD-SNEAK-001',2000,2000,800,6,'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Classic Shoes','Elegant everyday shoes','Shoes','RBG-GOLD-SHOES-002',2000,2000,850,5,'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Luxury Wrist Watch','Premium wrist watch','Watches','RBG-GOLD-WATCH-003',2000,2000,900,5,'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=85','RBG Gift Centre'),
  ('Crossbody Bag','Stylish crossbody bag','Bags','RBG-GOLD-BAG-004',2000,2000,780,6,'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85','RBG Gift Centre')
) AS v(name,description,category,code,price,tier,cost,stock,image,location)
WHERE NOT EXISTS (SELECT 1 FROM public.gift_products g WHERE g.product_code=v.code);

CREATE OR REPLACE FUNCTION public.execute_paid_spin(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code public.spin_codes%ROWTYPE;
  v_rule public.spin_rules%ROWTYPE;
  v_gift public.gift_products%ROWTYPE;
  v_deposits bigint;
  v_awarded bigint;
  v_before bigint;
  v_after bigint;
  v_roll integer;
  v_reason text;
  v_claim text;
  v_history_id uuid;
  v_eligible_count integer;
  v_total_spins integer;
  v_forced_gift public.gift_products%ROWTYPE;
BEGIN
  SELECT * INTO v_code
  FROM public.spin_codes
  WHERE upper(code)=upper(trim(p_code))
  FOR UPDATE;

  IF v_code.id IS NULL THEN
    RETURN jsonb_build_object('error','invalid_spin_code');
  END IF;
  IF v_code.status <> 'ACTIVE' THEN
    RETURN jsonb_build_object('error','spin_code_already_used');
  END IF;
  IF v_code.expires_at < now() THEN
    UPDATE public.spin_codes SET status='EXPIRED' WHERE id=v_code.id;
    RETURN jsonb_build_object('error','spin_code_expired');
  END IF;

  SELECT * INTO v_rule FROM public.spin_rules WHERE id=1;
  v_deposits := public.rbg_total_verified_deposits(v_code.tier);
  v_awarded := public.rbg_total_awarded_cost(v_code.tier);
  v_before := v_deposits - v_awarded;
  v_roll := floor(random()*100)::integer;

  SELECT count(*) INTO v_total_spins FROM public.spin_history h
  JOIN public.spin_codes c ON c.id=h.spin_code_id
  WHERE c.tier=v_code.tier;

  IF v_rule.outcome_mode='ADMIN_FORCE_LOSE' THEN
    v_reason := 'profit_locked_loss';
  ELSIF v_rule.outcome_mode='ADMIN_FORCE_WIN_GIFT' THEN
    IF v_rule.forced_gift_id IS NULL THEN
      v_reason := 'profit_locked_loss';
    ELSE
      SELECT * INTO v_forced_gift FROM public.gift_products
      WHERE id=v_rule.forced_gift_id
        AND approved=true AND stock_quantity>0
        AND tier=v_code.tier
        AND cost_rwf <= greatest(0, (v_deposits*v_rule.max_gift_cost_percent)/100)
      FOR UPDATE;
      IF v_forced_gift.id IS NULL THEN
        v_reason := 'profit_locked_loss';
      ELSE
        v_gift := v_forced_gift;
        v_reason := 'admin_override';
      END IF;
    END IF;
  ELSIF v_rule.outcome_mode='SCHEDULED_WIN_AT_SPIN_N'
    AND v_rule.scheduled_win_at IS NOT NULL
    AND v_total_spins+1=v_rule.scheduled_win_at THEN
    v_reason := 'profit_unlocked';
  ELSIF v_rule.outcome_mode='AUTO_PROFIT_ENGINE' AND v_roll >= v_rule.win_chance_percent THEN
    v_reason := 'profit_locked_loss';
  ELSE
    v_reason := 'profit_unlocked';
  END IF;

  IF v_reason <> 'profit_locked_loss' THEN
    SELECT g.* INTO v_gift
    FROM public.gift_products g
    WHERE g.approved=true
      AND g.stock_quantity>0
      AND g.tier=v_code.tier
      AND g.cost_rwf <= greatest(0,(v_deposits*v_rule.max_gift_cost_percent)/100)
      AND (v_before-g.cost_rwf) >= greatest(v_rule.profit_reserve_rwf,g.margin_floor_rwf)
      AND (v_before-g.cost_rwf) >= g.cost_rwf*g.profit_multiplier/100
    ORDER BY
      CASE WHEN v_rule.allow_first_player_hook AND v_total_spins=0 THEN g.cost_rwf ELSE 999999999 END,
      g.cost_rwf ASC,
      g.created_at ASC
    LIMIT 1
    FOR UPDATE;

    IF v_gift.id IS NULL THEN
      v_reason := 'profit_locked_loss';
    END IF;
  END IF;

  UPDATE public.spin_codes
  SET status='USED', used_at=now()
  WHERE id=v_code.id;

  IF v_gift.id IS NULL THEN
    INSERT INTO public.spin_history
      (spin_code_id,player_name,phone,tier,outcome,claim_code,decision_reason,net_profit_before_rwf,net_profit_after_rwf,random_roll)
    SELECT v_code.id,c.player_name,c.phone,v_code.tier,'LOSE',NULL,v_reason,v_before,v_before,v_roll
    FROM public.payment_requests c WHERE c.id=v_code.payment_request_id;
    RETURN jsonb_build_object('outcome','LOSE','reason',v_reason,'random_roll',v_roll,'tier',v_code.tier);
  END IF;

  UPDATE public.gift_products
  SET stock_quantity=stock_quantity-1, updated_at=now()
  WHERE id=v_gift.id AND stock_quantity>0;
  IF NOT FOUND THEN
    INSERT INTO public.spin_history
      (spin_code_id,player_name,phone,tier,outcome,claim_code,decision_reason,net_profit_before_rwf,net_profit_after_rwf,random_roll)
    SELECT v_code.id,c.player_name,c.phone,v_code.tier,'LOSE',NULL,'profit_locked_loss',v_before,v_before,v_roll
    FROM public.payment_requests c WHERE c.id=v_code.payment_request_id;
    RETURN jsonb_build_object('outcome','LOSE','reason','profit_locked_loss','random_roll',v_roll,'tier',v_code.tier);
  END IF;

  v_claim := 'RBG-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  v_after := v_before-v_gift.cost_rwf;
  INSERT INTO public.spin_history
    (spin_code_id,player_name,phone,tier,outcome,gift_id,claim_code,decision_reason,net_profit_before_rwf,net_profit_after_rwf,random_roll)
  SELECT v_code.id,c.player_name,c.phone,v_code.tier,'WIN',v_gift.id,v_claim,v_reason,v_before,v_after,v_roll
  FROM public.payment_requests c WHERE c.id=v_code.payment_request_id
  RETURNING id INTO v_history_id;

  INSERT INTO public.claims(claim_code,spin_history_id,gift_id,player_name,phone)
  SELECT v_claim,v_history_id,v_gift.id,c.player_name,c.phone
  FROM public.payment_requests c WHERE c.id=v_code.payment_request_id;

  RETURN jsonb_build_object(
    'outcome','WIN','reason',v_reason,'random_roll',v_roll,'tier',v_code.tier,
    'gift_id',v_gift.id,'gift_name',v_gift.name,'image_url',v_gift.image_url,
    'claim_code',v_claim
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.execute_paid_spin(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_paid_spin(text) TO authenticated, service_role;
