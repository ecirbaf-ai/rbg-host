/*
# Seed RBG New Year Celebration 2027 campaign

1. Purpose
   Creates the "RBG NEW YEAR CELEBRATION 2027" campaign as the featured
   ACTIVE campaign so the spin engine and campaign pages pick it up.
   Runs 2027-01-01 through 2027-02-28 with 2 spins/day and a 25-point bonus.

2. Safety
   - Reference-data only, guarded by NOT EXISTS → idempotent.
   - The earlier demo campaign is set to 'completed' so only one campaign is
     active at a time (the spin engine requires exactly one).
*/
UPDATE public.campaigns SET status = 'completed'
WHERE status = 'active' AND name <> 'RBG NEW YEAR CELEBRATION 2027';

INSERT INTO public.campaigns (name, description, start_date, end_date, status, daily_spin_limit, bonus_points, terms)
SELECT 'RBG NEW YEAR CELEBRATION 2027',
  'A NEW YEAR. NEW OPPORTUNITIES. MORE REWARDS. Celebrate a new beginning with Rebero Business Group. Thank you for being part of our journey.',
  '2027-01-01', '2027-02-28', 'active', 2, 25,
  'Open to active RBG Rewards members. Maximum 2 spins per day. Each spin presents a predetermined loyalty benefit fixed on RBG servers before the animation. Benefits are credited immediately and are not transferable. RBG may pause the campaign at any time.'
WHERE NOT EXISTS (
  SELECT 1 FROM public.campaigns WHERE name = 'RBG NEW YEAR CELEBRATION 2027'
);
