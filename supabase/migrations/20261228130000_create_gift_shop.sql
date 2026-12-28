/*
# RBG New Year Gifts 2027 shop schema
Preserves the existing loyalty tables and customer records.
Adds real gift catalogues, bundles, cart, orders, inventory, receipts,
collection records, and payment status support.
*/

CREATE TABLE IF NOT EXISTS public.gift_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL,
  product_code text NOT NULL UNIQUE,
  selling_price_rwf integer NOT NULL CHECK (selling_price_rwf >= 0),
  image_url text,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  sizes jsonb NOT NULL DEFAULT '[]'::jsonb,
  colours jsonb NOT NULL DEFAULT '[]'::jsonb,
  specifications jsonb NOT NULL DEFAULT '{}'::jsonb,
  collection_location text NOT NULL DEFAULT '',
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_gift_products_category ON public.gift_products(category, is_available);
CREATE INDEX IF NOT EXISTS idx_gift_products_code ON public.gift_products(product_code);

CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.gift_products(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gift_bundles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  exact_price_rwf integer NOT NULL CHECK (exact_price_rwf >= 0),
  image_url text,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gift_bundle_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bundle_id uuid NOT NULL REFERENCES public.gift_bundles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.gift_products(id),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  UNIQUE(bundle_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.gift_products(id),
  actor_user_id uuid REFERENCES auth.users(id),
  movement_type text NOT NULL CHECK (movement_type IN ('opening','adjustment','sale','refund','archive','count')),
  quantity_delta integer NOT NULL,
  resulting_quantity integer NOT NULL CHECK (resulting_quantity >= 0),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.gift_products(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  selected_size text,
  selected_colour text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, product_id, selected_size, selected_colour)
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customer_profiles(id),
  customer_phone text NOT NULL,
  collection_location text NOT NULL,
  subtotal_rwf integer NOT NULL CHECK (subtotal_rwf >= 0),
  total_rwf integer NOT NULL CHECK (total_rwf >= 0),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','successful','failed','cancelled','expired','refunded')),
  order_status text NOT NULL DEFAULT 'pending_payment' CHECK (order_status IN ('pending_payment','paid','processing','ready_for_collection','collected','cancelled','refunded')),
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.gift_products(id),
  product_name text NOT NULL,
  unit_price_rwf integer NOT NULL CHECK (unit_price_rwf >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  selected_size text,
  selected_colour text
);

CREATE TABLE IF NOT EXISTS public.receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  receipt_number text NOT NULL UNIQUE,
  pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.collection_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  qr_reference text NOT NULL UNIQUE,
  collected_at timestamptz,
  collected_by uuid REFERENCES auth.users(id),
  customer_signature text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES public.orders(id),
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS momo_phone text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_idempotency ON public.payment_transactions(idempotency_key) WHERE idempotency_key IS NOT NULL;

ALTER TABLE public.payment_transactions DROP CONSTRAINT IF EXISTS payment_transactions_status_check;
ALTER TABLE public.payment_transactions
  ADD CONSTRAINT payment_transactions_status_check
  CHECK (status IN ('initiated','pending','successful','failed','cancelled','expired','reversed','refunded'));

ALTER TABLE public.gift_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_bundles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_bundle_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gift_products_public" ON public.gift_products;
CREATE POLICY "gift_products_public" ON public.gift_products FOR SELECT TO anon, authenticated USING (is_available OR public.is_staff());
DROP POLICY IF EXISTS "gift_images_public" ON public.product_images;
CREATE POLICY "gift_images_public" ON public.product_images FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "gift_bundles_public" ON public.gift_bundles;
CREATE POLICY "gift_bundles_public" ON public.gift_bundles FOR SELECT TO anon, authenticated USING (is_available OR public.is_staff());
DROP POLICY IF EXISTS "gift_bundle_items_public" ON public.gift_bundle_items;
CREATE POLICY "gift_bundle_items_public" ON public.gift_bundle_items FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "cart_owner" ON public.cart_items;
CREATE POLICY "cart_owner" ON public.cart_items FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "orders_owner_staff" ON public.orders;
CREATE POLICY "orders_owner_staff" ON public.orders FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.customer_profiles cp WHERE cp.id = customer_id AND cp.user_id = auth.uid()) OR public.is_staff());
DROP POLICY IF EXISTS "order_items_owner_staff" ON public.order_items;
CREATE POLICY "order_items_owner_staff" ON public.order_items FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  JOIN public.customer_profiles cp ON cp.id = o.customer_id
  WHERE o.id = order_id AND (cp.user_id = auth.uid() OR public.is_staff())
));
DROP POLICY IF EXISTS "receipts_owner_staff" ON public.receipts;
CREATE POLICY "receipts_owner_staff" ON public.receipts FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  JOIN public.customer_profiles cp ON cp.id = o.customer_id
  WHERE o.id = order_id AND (cp.user_id = auth.uid() OR public.is_staff())
));
DROP POLICY IF EXISTS "collection_owner_staff" ON public.collection_records;
CREATE POLICY "collection_owner_staff" ON public.collection_records FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.orders o
  JOIN public.customer_profiles cp ON cp.id = o.customer_id
  WHERE o.id = order_id AND (cp.user_id = auth.uid() OR public.is_staff())
));
DROP POLICY IF EXISTS "inventory_staff" ON public.inventory_movements;
CREATE POLICY "inventory_staff" ON public.inventory_movements FOR SELECT TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "gift_products_staff_manage" ON public.gift_products;
CREATE POLICY "gift_products_staff_manage" ON public.gift_products FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "gift_images_staff_manage" ON public.product_images;
CREATE POLICY "gift_images_staff_manage" ON public.product_images FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "gift_bundles_staff_manage" ON public.gift_bundles;
CREATE POLICY "gift_bundles_staff_manage" ON public.gift_bundles FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "gift_bundle_items_staff_manage" ON public.gift_bundle_items;
CREATE POLICY "gift_bundle_items_staff_manage" ON public.gift_bundle_items FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "orders_staff_manage" ON public.orders;
CREATE POLICY "orders_staff_manage" ON public.orders FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "order_items_staff_manage" ON public.order_items;
CREATE POLICY "order_items_staff_manage" ON public.order_items FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "receipts_staff_manage" ON public.receipts;
CREATE POLICY "receipts_staff_manage" ON public.receipts FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "collection_staff_manage" ON public.collection_records;
CREATE POLICY "collection_staff_manage" ON public.collection_records FOR ALL TO authenticated
USING (public.is_staff()) WITH CHECK (public.is_staff());

GRANT SELECT ON public.gift_products, public.product_images, public.gift_bundles, public.gift_bundle_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_items TO authenticated;
GRANT SELECT ON public.orders, public.order_items, public.receipts, public.collection_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;

CREATE OR REPLACE FUNCTION public.create_gift_order(
  p_items jsonb,
  p_phone text,
  p_collection_location text,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.customer_profiles%ROWTYPE;
  v_existing public.orders%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_phone text;
  v_item jsonb;
  v_product public.gift_products%ROWTYPE;
  v_quantity integer;
  v_subtotal integer := 0;
  v_order_number text;
  v_qr text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('error', 'authentication_required');
  END IF;
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) < 8 THEN
    RETURN jsonb_build_object('error', 'invalid_idempotency_key');
  END IF;
  SELECT * INTO v_profile FROM public.customer_profiles WHERE user_id = auth.uid();
  IF v_profile.id IS NULL THEN
    RETURN jsonb_build_object('error', 'no_profile');
  END IF;
  v_phone := regexp_replace(p_phone, '[[:space:]+-]', '', 'g');
  IF v_phone ~ '^250' THEN
    v_phone := '+250' || substr(v_phone, 4);
  ELSIF v_phone ~ '^0' THEN
    v_phone := '+250' || substr(v_phone, 2);
  ELSE
    v_phone := NULL;
  END IF;
  IF v_phone IS NULL OR v_phone !~ '^\+250(072|073|078|079)[0-9]{6}$' THEN
    RETURN jsonb_build_object('error', 'invalid_rwanda_phone');
  END IF;
  SELECT * INTO v_existing FROM public.orders WHERE idempotency_key = p_idempotency_key AND customer_id = v_profile.id;
  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'total_rwf', v_existing.total_rwf, 'payment_status', v_existing.payment_status);
  END IF;

  v_order_number := 'RBG-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  INSERT INTO public.orders (order_number, customer_id, customer_phone, collection_location, subtotal_rwf, total_rwf, idempotency_key)
  VALUES (v_order_number, v_profile.id, v_phone, p_collection_location, 0, 0, p_idempotency_key)
  RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_quantity := GREATEST(1, LEAST(COALESCE((v_item->>'quantity')::integer, 1), 99));
    SELECT * INTO v_product FROM public.gift_products
    WHERE id = (v_item->>'product_id')::uuid AND is_available = true
    FOR UPDATE;
    IF v_product.id IS NULL THEN
      RAISE EXCEPTION 'product unavailable';
    END IF;
    IF v_product.stock_quantity < v_quantity THEN
      RAISE EXCEPTION 'insufficient stock';
    END IF;

    UPDATE public.gift_products
    SET stock_quantity = stock_quantity - v_quantity, updated_at = now()
    WHERE id = v_product.id;

    INSERT INTO public.inventory_movements(product_id, actor_user_id, movement_type, quantity_delta, resulting_quantity, note)
    VALUES (v_product.id, auth.uid(), 'sale', -v_quantity, v_product.stock_quantity - v_quantity, 'Reserved for order ' || v_order_number);

    INSERT INTO public.order_items(order_id, product_id, product_name, unit_price_rwf, quantity, selected_size, selected_colour)
    VALUES (v_order.id, v_product.id, v_product.name, v_product.selling_price_rwf, v_quantity,
            NULLIF(v_item->>'size', ''), NULLIF(v_item->>'colour', ''));

    v_subtotal := v_subtotal + (v_product.selling_price_rwf * v_quantity);
  END LOOP;

  IF v_subtotal <= 0 THEN
    RAISE EXCEPTION 'order cannot be empty';
  END IF;

  UPDATE public.orders SET subtotal_rwf = v_subtotal, total_rwf = v_subtotal, updated_at = now() WHERE id = v_order.id;
  v_qr := 'RBG-COLLECT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
  INSERT INTO public.collection_records(order_id, qr_reference) VALUES (v_order.id, v_qr);
  INSERT INTO public.payment_transactions(reference, customer_id, order_id, amount_rwf, currency, provider, purpose, status, idempotency_key, momo_phone)
  VALUES ('MOMO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), v_profile.id, v_order.id, v_subtotal, 'RWF', 'mtn_momo', 'gift_purchase', 'initiated', p_idempotency_key, v_phone);

  DELETE FROM public.cart_items WHERE user_id = auth.uid();
  RETURN jsonb_build_object('order_id', v_order.id, 'order_number', v_order_number, 'total_rwf', v_subtotal, 'qr_reference', v_qr, 'payment_status', 'pending');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_gift_order(jsonb, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_gift_order(jsonb, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_gift_order(jsonb, text, text, text) TO service_role;
