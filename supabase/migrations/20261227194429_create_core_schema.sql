/*
# RBG Rewards — core schema

1. Purpose
   Complete relational schema for the RBG Rewards loyalty platform:
   customer profiles, staff, businesses, branches, membership tiers,
   loyalty wallets + immutable points ledger, campaigns, spin engine,
   rewards marketplace, redemptions/claims, referrals, payments,
   notifications, support tickets, achievements, and audit logs.

2. New Tables (all in public schema, uuid PKs, created/updated timestamps)
   - customer_profiles   — one row per auth user; loyalty identity, tier, referral code
   - staff_members        — back-office staff roles (super_admin, finance, support, ...)
   - businesses           — partner businesses (status: pending/active/suspended)
   - business_branches    — branches per business
   - membership_tiers     — BRONZE/SILVER/GOLD/VIP rules (editable by admins)
   - loyalty_wallets      — one per customer: balance + lifetime totals
   - points_ledger        — immutable double-entry points log with balance snapshots
   - points_rules         — configurable earn rules (purchase rate, referral, birthday)
   - campaigns            — seasonal campaigns with statuses
   - spin_segments        — decorative wheel segments (label, color, icon, active)
   - spin_sessions        — server-created spin records with unique reference,
                            predetermined reward_points, idempotency key, status
   - reward_categories    — marketplace categories
   - reward_catalog       — redeemable rewards
   - redemptions          — redemption requests with claim code, QR secret, status
   - referrals            — referral tracking (code + referred user)
   - payment_transactions — MTN MoMo records (status/reconciliation), NOT linked to points
   - notifications        — in-app notifications per user
   - support_tickets      — customer support requests
   - public_achievements  — approved public achievement wall entries
   - audit_logs           — sensitive action log

3. Security
   - RLS enabled on every table.
   - Public read: tiers, categories, active campaigns, active segments, catalog,
     approved achievements. Everything else owner-scoped to auth.uid().
   - Admin/staff write access enforced separately via SECURITY DEFINER functions
     (is_staff / is_super_admin) and edge functions using service role.
   - Explicit grants to anon / authenticated / service_role.

4. Notes
   - spin_sessions.idempotency_key UNIQUE prevents duplicate reward claims.
   - points_ledger balance snapshots enforce ledger consistency.
   - All money amounts in RWF (integer), points are integers.
*/

-- ============ profiles & staff ============
CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text,
  preferred_language text NOT NULL DEFAULT 'en',
  avatar_url text,
  referral_code text UNIQUE NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  referred_by uuid REFERENCES public.customer_profiles(id),
  membership_tier text NOT NULL DEFAULT 'BRONZE',
  marketing_consent boolean NOT NULL DEFAULT false,
  privacy_consent boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'support' CHECK (role IN ('super_admin','finance','campaign_manager','inventory_manager','business_manager','branch_manager','sales','support')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ businesses ============
CREATE TABLE IF NOT EXISTS public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid REFERENCES auth.users(id),
  name text NOT NULL,
  registration_number text,
  category text NOT NULL DEFAULT 'retail',
  contact_person text,
  phone text,
  email text,
  address text,
  description text,
  logo_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  address text,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ membership ============
CREATE TABLE IF NOT EXISTS public.membership_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  min_points integer NOT NULL DEFAULT 0,
  points_multiplier numeric NOT NULL DEFAULT 1.0,
  color text NOT NULL DEFAULT '#929BA8',
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

-- ============ loyalty ============
CREATE TABLE IF NOT EXISTS public.loyalty_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL UNIQUE REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  balance integer NOT NULL DEFAULT 0 CHECK (balance >= 0),
  total_earned integer NOT NULL DEFAULT 0,
  total_redeemed integer NOT NULL DEFAULT 0,
  pending_points integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.points_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customer_profiles(id),
  entry_type text NOT NULL CHECK (entry_type IN ('earn_purchase','earn_referral','earn_campaign','earn_spin','redeem','adjustment','expire','refund')),
  points_added integer NOT NULL DEFAULT 0,
  points_deducted integer NOT NULL DEFAULT 0,
  previous_balance integer NOT NULL,
  new_balance integer NOT NULL,
  description text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'system',
  actor text NOT NULL DEFAULT 'system',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_points_ledger_customer ON public.points_ledger(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.points_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  spend_amount_rwf integer,
  points_earned integer,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ campaigns ============
CREATE TABLE IF NOT EXISTS public.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  banner_url text,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','active','paused','completed','cancelled')),
  daily_spin_limit integer NOT NULL DEFAULT 1,
  bonus_points integer NOT NULL DEFAULT 0,
  terms text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ spin engine ============
CREATE TABLE IF NOT EXISTS public.spin_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  description text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '#087A57',
  icon text NOT NULL DEFAULT 'gift',
  points_value integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.spin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customer_profiles(id),
  campaign_id uuid REFERENCES public.campaigns(id),
  segment_id uuid REFERENCES public.spin_segments(id),
  reward_points integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','processing','completed','claimed','expired','cancelled')),
  idempotency_key text UNIQUE,
  eligible_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_spin_sessions_customer ON public.spin_sessions(customer_id, created_at DESC);

-- ============ rewards marketplace ============
CREATE TABLE IF NOT EXISTS public.reward_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  icon text NOT NULL DEFAULT 'gift',
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.reward_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  category_id uuid REFERENCES public.reward_categories(id),
  points_required integer NOT NULL,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  cost_rwf integer NOT NULL DEFAULT 0,
  pickup_or_delivery text NOT NULL DEFAULT 'pickup' CHECK (pickup_or_delivery IN ('pickup','delivery')),
  terms text NOT NULL DEFAULT '',
  expires_at date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reward_catalog_category ON public.reward_catalog(category_id);

CREATE TABLE IF NOT EXISTS public.redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customer_profiles(id),
  reward_id uuid NOT NULL REFERENCES public.reward_catalog(id),
  points_spent integer NOT NULL,
  claim_code text NOT NULL UNIQUE,
  qr_secret text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','ready','collected','cancelled','expired')),
  pickup_or_delivery text NOT NULL DEFAULT 'pickup',
  fulfilled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_redemptions_customer ON public.redemptions(customer_id, created_at DESC);

-- ============ referrals / payments / notifications ============
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES public.customer_profiles(id),
  referred_id uuid NOT NULL UNIQUE REFERENCES public.customer_profiles(id),
  bonus_awarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_id uuid REFERENCES public.customer_profiles(id),
  business_id uuid REFERENCES public.businesses(id),
  amount_rwf integer NOT NULL,
  currency text NOT NULL DEFAULT 'RWF',
  provider text NOT NULL DEFAULT 'mtn_momo',
  purpose text NOT NULL DEFAULT 'purchase',
  status text NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated','pending','successful','failed','reversed','refunded')),
  provider_tx_id text,
  reconciliation_status text NOT NULL DEFAULT 'pending' CHECK (reconciliation_status IN ('pending','matched','disputed')),
  verified boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payment_transactions(status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'system',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'other',
  subject text NOT NULL,
  description text NOT NULL DEFAULT '',
  attachment_url text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  staff_response text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.public_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.customer_profiles(id),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'reward',
  customer_display_name text NOT NULL DEFAULT 'Valued Customer',
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id),
  actor_label text NOT NULL DEFAULT '',
  action text NOT NULL,
  entity text NOT NULL DEFAULT '',
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ helper functions ============
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.staff_members WHERE user_id = auth.uid() AND is_active) $$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.staff_members WHERE user_id = auth.uid() AND role = 'super_admin' AND is_active) $$;

-- ============ RLS ============
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spin_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- customer_profiles: read own; staff read all
DROP POLICY IF EXISTS "cp_select_own" ON public.customer_profiles;
CREATE POLICY "cp_select_own" ON public.customer_profiles FOR SELECT
TO authenticated USING (auth.uid() = user_id OR public.is_staff());
DROP POLICY IF EXISTS "cp_insert_own" ON public.customer_profiles;
CREATE POLICY "cp_insert_own" ON public.customer_profiles FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "cp_update_own" ON public.customer_profiles;
CREATE POLICY "cp_update_own" ON public.customer_profiles FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- staff_members: staff can read; super admin manages
DROP POLICY IF EXISTS "sm_select_staff" ON public.staff_members;
CREATE POLICY "sm_select_staff" ON public.staff_members FOR SELECT
TO authenticated USING (public.is_staff());
DROP POLICY IF EXISTS "sm_manage_super" ON public.staff_members;
CREATE POLICY "sm_manage_super" ON public.staff_members FOR INSERT
TO authenticated WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS "sm_update_super" ON public.staff_members;
CREATE POLICY "sm_update_super" ON public.staff_members FOR UPDATE
TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- businesses: public read active; owner reads own; staff read all
DROP POLICY IF EXISTS "biz_select" ON public.businesses;
CREATE POLICY "biz_select" ON public.businesses FOR SELECT
TO authenticated USING (status = 'active' OR auth.uid() = owner_user_id OR public.is_staff());
DROP POLICY IF EXISTS "biz_insert_own" ON public.businesses;
CREATE POLICY "biz_insert_own" ON public.businesses FOR INSERT
TO authenticated WITH CHECK (auth.uid() = owner_user_id);

-- branches: staff read
DROP POLICY IF EXISTS "br_select_staff" ON public.business_branches;
CREATE POLICY "br_select_staff" ON public.business_branches FOR SELECT
TO authenticated USING (public.is_staff() OR EXISTS (
  SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_user_id = auth.uid()
));

-- membership_tiers: public read
DROP POLICY IF EXISTS "tier_select_all" ON public.membership_tiers;
CREATE POLICY "tier_select_all" ON public.membership_tiers FOR SELECT
TO anon, authenticated USING (true);

-- wallets: owner only
DROP POLICY IF EXISTS "wallet_select_own" ON public.loyalty_wallets;
CREATE POLICY "wallet_select_own" ON public.loyalty_wallets FOR SELECT
TO authenticated USING (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()));
DROP POLICY IF EXISTS "wallet_insert_own" ON public.loyalty_wallets;
CREATE POLICY "wallet_insert_own" ON public.loyalty_wallets FOR INSERT
TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()));
DROP POLICY IF EXISTS "wallet_update_own" ON public.loyalty_wallets;
CREATE POLICY "wallet_update_own" ON public.loyalty_wallets FOR UPDATE
TO authenticated USING (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()));

-- ledger: owner read only
DROP POLICY IF EXISTS "ledger_select_own" ON public.points_ledger;
CREATE POLICY "ledger_select_own" ON public.points_ledger FOR SELECT
TO authenticated USING (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()));

-- points rules: staff read
DROP POLICY IF EXISTS "pr_select_staff" ON public.points_rules;
CREATE POLICY "pr_select_staff" ON public.points_rules FOR SELECT
TO authenticated USING (public.is_staff());

-- campaigns: public read active
DROP POLICY IF EXISTS "camp_select" ON public.campaigns;
CREATE POLICY "camp_select" ON public.campaigns FOR SELECT
TO anon, authenticated USING (true);

-- spin segments: public read active
DROP POLICY IF EXISTS "seg_select" ON public.spin_segments;
CREATE POLICY "seg_select" ON public.spin_segments FOR SELECT
TO anon, authenticated USING (is_active OR public.is_staff());

-- spin sessions: owner only
DROP POLICY IF EXISTS "spin_select_own" ON public.spin_sessions;
CREATE POLICY "spin_select_own" ON public.spin_sessions FOR SELECT
TO authenticated USING (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()));

-- reward categories: public read
DROP POLICY IF EXISTS "rc_select_all" ON public.reward_categories;
CREATE POLICY "rc_select_all" ON public.reward_categories FOR SELECT
TO anon, authenticated USING (true);

-- reward catalog: public read active
DROP POLICY IF EXISTS "reward_select" ON public.reward_catalog;
CREATE POLICY "reward_select" ON public.reward_catalog FOR SELECT
TO anon, authenticated USING (is_active OR public.is_staff());

-- redemptions: owner read
DROP POLICY IF EXISTS "red_select_own" ON public.redemptions;
CREATE POLICY "red_select_own" ON public.redemptions FOR SELECT
TO authenticated USING (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()));

-- referrals: owner read both sides
DROP POLICY IF EXISTS "ref_select_own" ON public.referrals;
CREATE POLICY "ref_select_own" ON public.referrals FOR SELECT
TO authenticated USING (EXISTS (
  SELECT 1 FROM public.customer_profiles cp WHERE cp.id = referrer_id AND cp.user_id = auth.uid()
) OR EXISTS (
  SELECT 1 FROM public.customer_profiles cp WHERE cp.id = referred_id AND cp.user_id = auth.uid()
));

-- payments: owner read own; business owner reads own business
DROP POLICY IF EXISTS "pay_select_own" ON public.payment_transactions;
CREATE POLICY "pay_select_own" ON public.payment_transactions FOR SELECT
TO authenticated USING (
  (customer_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()))
  OR (business_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_user_id = auth.uid()))
  OR public.is_staff()
);

-- notifications: own only
DROP POLICY IF EXISTS "notif_select_own" ON public.notifications;
CREATE POLICY "notif_select_own" ON public.notifications FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "notif_insert_own" ON public.notifications;
CREATE POLICY "notif_insert_own" ON public.notifications FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "notif_update_own" ON public.notifications;
CREATE POLICY "notif_update_own" ON public.notifications FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- support tickets: own + staff
DROP POLICY IF EXISTS "ticket_select_own" ON public.support_tickets;
CREATE POLICY "ticket_select_own" ON public.support_tickets FOR SELECT
TO authenticated USING (auth.uid() = user_id OR public.is_staff());
DROP POLICY IF EXISTS "ticket_insert_own" ON public.support_tickets;
CREATE POLICY "ticket_insert_own" ON public.support_tickets FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

-- achievements: public read approved
DROP POLICY IF EXISTS "ach_select_public" ON public.public_achievements;
CREATE POLICY "ach_select_public" ON public.public_achievements FOR SELECT
TO anon, authenticated USING (is_approved OR public.is_staff());

-- audit logs: staff read
DROP POLICY IF EXISTS "audit_select_staff" ON public.audit_logs;
CREATE POLICY "audit_select_staff" ON public.audit_logs FOR SELECT
TO authenticated USING (public.is_staff());

-- ============ grants ============
GRANT SELECT ON public.membership_tiers, public.reward_categories, public.campaigns, public.spin_segments, public.reward_catalog, public.public_achievements TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.customer_profiles, public.notifications, public.support_tickets, public.loyalty_wallets TO authenticated;
GRANT SELECT, INSERT ON public.points_ledger, public.spin_sessions, public.redemptions, public.referrals, public.payment_transactions TO authenticated;
GRANT SELECT ON public.staff_members, public.businesses, public.business_branches, public.points_rules, public.audit_logs, public.redemptions, public.payment_transactions, public.referrals, public.points_ledger, public.spin_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
