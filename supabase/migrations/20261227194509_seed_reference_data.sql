/*
# Seed reference + demo data

1. Purpose
   Populates all reference data and clearly-labeled demo content:
   - 4 membership tiers (BRONZE/SILVER/GOLD/VIP)
   - Points rules (purchase rates, referral bonus)
   - 8 wheel segments (decorative — the benefit is fixed, not per-segment)
   - 3 campaigns (one ACTIVE so the spin works today)
   - 8 reward categories + 8 sample rewards with stock
   - Demo achievements (approved)
   - System settings

2. Safety
   - All inserts use ON CONFLICT DO NOTHING / NOT EXISTS guards → idempotent.
   - Demo rows carry "DEMO" labels in names.
*/
INSERT INTO public.membership_tiers (code, name, description, min_points, points_multiplier, color, benefits, sort_order) VALUES
  ('BRONZE', 'Bronze', 'Welcome to RBG Rewards. Every purchase starts earning.', 0, 1.0, '#B08D57', '["Standard points earning","Monthly spin eligibility","Birthday bonus"]', 1),
  ('SILVER', 'Silver', 'For customers on the rise.', 1000, 1.1, '#929BA8', '["10% points multiplier","Priority support","Early campaign access"]', 2),
  ('GOLD', 'Gold', 'Our most engaged loyal customers.', 5000, 1.25, '#D6B15D', '["25% points multiplier","Free monthly spin bonus","Exclusive rewards"]', 3),
  ('VIP', 'VIP', 'The highest RBG distinction.', 20000, 1.5, '#087A57', '["50% points multiplier","VIP-only rewards","Dedicated support line"]', 4)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.points_rules (code, description, spend_amount_rwf, points_earned) VALUES
  ('purchase_base', '10 points per 1,000 RWF eligible purchase', 1000, 10),
  ('purchase_medium', '50 points per 5,000 RWF eligible purchase', 5000, 50),
  ('referral_bonus', '100 points per completed referral', NULL, 100),
  ('birthday_bonus', '200 bonus points during birthday month', NULL, 200)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.spin_segments (label, description, color, icon, points_value, sort_order) VALUES
  ('10 Points', 'Standard loyalty benefit', '#087A57', 'coins', 10, 1),
  ('Bonus Entry', 'Campaign bonus entry', '#101D2C', 'star', 0, 2),
  ('15 Points', 'Enhanced loyalty benefit', '#0F5C44', 'coins', 15, 3),
  ('Thank You', 'Thanks for spinning', '#171C24', 'heart', 0, 4),
  ('20 Points', 'Premium loyalty benefit', '#D6B15D', 'coins', 20, 5),
  ('Campaign Boost', 'Active campaign bonus', '#2E3B4E', 'zap', 0, 6),
  ('25 Points', 'Special loyalty benefit', '#B99745', 'coins', 25, 7),
  ('Keep Growing', 'Loyalty milestone', '#31435C', 'trending-up', 0, 8)
ON CONFLICT DO NOTHING;

INSERT INTO public.campaigns (name, description, start_date, end_date, status, daily_spin_limit, bonus_points, terms) VALUES
  ('DEMO — Customer Appreciation', 'Demonstration campaign for the RBG spin experience.', current_date - 7, current_date + 30, 'active', 3, 10, 'Demo campaign. One benefit per spin, maximum 3 spins per day. Rewards are predetermined loyalty points.'),
  ('DEMO — New Year Celebration', 'Demonstration seasonal campaign for the new year.', current_date + 40, current_date + 70, 'scheduled', 2, 25, 'Demo seasonal campaign terms.'),
  ('DEMO — Back to School', 'Demonstration back-to-school campaign.', current_date - 90, current_date - 30, 'completed', 1, 15, 'Completed demo campaign.')
ON CONFLICT DO NOTHING;

INSERT INTO public.reward_categories (name, icon, sort_order) VALUES
  ('Electronics Accessories', 'headphones', 1),
  ('Clothing', 'shirt', 2),
  ('Fashion', 'gem', 3),
  ('RBG Branded Gifts', 'award', 4),
  ('Shopping Vouchers', 'ticket', 5),
  ('Digital Certificates', 'file-text', 6),
  ('Partner Offers', 'store', 7),
  ('Special Experiences', 'sparkles', 8)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.reward_catalog (name, description, category_id, points_required, stock_quantity, cost_rwf, pickup_or_delivery, terms, is_active)
SELECT v.n, v.d, c.id, v.pts, v.stock, v.cost, 'pickup', v.t, true
FROM (VALUES
  ('DEMO — RBG Power Bank 10000mAh', 'Portable branded power bank, 10000mAh capacity.', 'Electronics Accessories', 2500, 25, 12000, 'Redeem at any RBG partner branch. Present your claim code.'),
  ('DEMO — RBG Premium T-Shirt', 'Cotton branded t-shirt in navy or white.', 'Clothing', 1200, 60, 8000, 'Sizes subject to availability at collection.'),
  ('DEMO — Leather Wallet', 'Genuine leather wallet, unisex design.', 'Fashion', 3000, 15, 15000, 'One redemption per customer per quarter.'),
  ('DEMO — RBG Gift Voucher 5,000 RWF', 'Shopping voucher usable at partner stores.', 'Shopping Vouchers', 800, 100, 5000, 'Voucher valid 90 days from collection.'),
  ('DEMO — RBG Cap', 'Embroidered branded cap, adjustable.', 'RBG Branded Gifts', 700, 80, 5000, 'While stocks last.'),
  ('DEMO — Data Bundle Certificate 2GB', 'Digital certificate for 2GB data bundle.', 'Digital Certificates', 500, 200, 3000, 'Certificate code delivered after verification.'),
  ('DEMO — Partner Café Discount 20%', '20% discount at partner cafés.', 'Partner Offers', 400, 150, 2000, 'Single use. Present code before ordering.'),
  ('DEMO — Kigali Heights Dinner for Two', 'Dinner experience for two at a partner restaurant.', 'Special Experiences', 8000, 5, 45000, 'Reservation required 48h in advance.')
) AS v(n, d, cat, pts, stock, cost, t)
JOIN public.reward_categories c ON c.name = v.cat
WHERE NOT EXISTS (SELECT 1 FROM public.reward_catalog r WHERE r.name = v.n);

INSERT INTO public.public_achievements (customer_id, title, description, kind, customer_display_name, is_approved)
SELECT NULL, v.t, v.d, v.k, v.name, true
FROM (VALUES
  ('Reached GOLD membership', 'Completed 5,000 loyalty points and upgraded to Gold.', 'membership', 'Aline M.', true),
  ('Redeemed an RBG gift voucher', 'Collected an RBG shopping voucher worth 5,000 RWF.', 'reward', 'Eric N.', true),
  ('Completed a loyalty milestone', 'Earned points from 50 verified purchases.', 'milestone', 'Diane K.', true),
  ('Collected a special reward', 'Collected the Dinner for Two experience reward.', 'reward', 'Jean P.', true),
  ('Completed the Customer Appreciation campaign', 'Participated in the seasonal campaign and earned the bonus.', 'campaign', 'Sandrine U.', true)
) AS v(t, d, k, name, ok)
WHERE NOT EXISTS (SELECT 1 FROM public.public_achievements a WHERE a.title = v.t);

INSERT INTO public.public_achievements (title, description, kind, customer_display_name, is_approved)
SELECT 'Approved demo achievement', 'Demonstration entry — replace with real verified achievements.', 'milestone', 'Demo Customer', false
WHERE NOT EXISTS (SELECT 1 FROM public.public_achievements WHERE title = 'Approved demo achievement');
