/*
# Remove legacy loyalty/spin presentation safely
Preserve loyalty records and existing customer data, but deactivate demo and
legacy reward catalogue/campaign rows so they are not exposed as real gifts.
*/

UPDATE public.reward_catalog
SET is_active = false, updated_at = now()
WHERE name LIKE 'DEMO —%';

UPDATE public.campaigns
SET status = 'completed', updated_at = now()
WHERE name LIKE 'DEMO —%';
