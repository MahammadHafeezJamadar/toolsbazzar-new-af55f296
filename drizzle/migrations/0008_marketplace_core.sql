CREATE TABLE public.marketplace_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_categories TO anon, authenticated;
GRANT ALL ON public.marketplace_categories TO service_role;
ALTER TABLE public.marketplace_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view active marketplace categories" ON public.marketplace_categories FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Customers and admins can view marketplace categories" ON public.marketplace_categories FOR SELECT TO authenticated USING (is_active = true OR (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can create marketplace categories" ON public.marketplace_categories FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can edit marketplace categories" ON public.marketplace_categories FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can remove marketplace categories" ON public.marketplace_categories FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));

CREATE TABLE public.marketplace_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.marketplace_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  sku text UNIQUE,
  short_description text NOT NULL DEFAULT '',
  description_html text NOT NULL DEFAULT '<p></p>',
  price numeric(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  compare_at_price numeric(12,2) CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  validity_days integer CHECK (validity_days IS NULL OR validity_days >= 0),
  stock_quantity integer CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
  image_url text,
  gallery_urls text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  featured boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_products TO anon, authenticated;
GRANT ALL ON public.marketplace_products TO service_role;
ALTER TABLE public.marketplace_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view published marketplace products" ON public.marketplace_products FOR SELECT TO anon USING (status = 'published' AND (category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories c WHERE c.id = category_id AND c.is_active = true)));
CREATE POLICY "Customers and admins can view marketplace products" ON public.marketplace_products FOR SELECT TO authenticated USING ((status = 'published' AND (category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories c WHERE c.id = category_id AND c.is_active = true))) OR (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can create marketplace products" ON public.marketplace_products FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can edit marketplace products" ON public.marketplace_products FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can remove marketplace products" ON public.marketplace_products FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE INDEX marketplace_products_category_status_idx ON public.marketplace_products (category_id, status);
CREATE INDEX marketplace_products_status_created_idx ON public.marketplace_products (status, created_at DESC);

CREATE TABLE public.marketplace_product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.marketplace_products(id) ON DELETE CASCADE,
  name text NOT NULL,
  sku text UNIQUE,
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  compare_at_price numeric(12,2) CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  validity_days integer CHECK (validity_days IS NULL OR validity_days >= 0),
  stock_quantity integer CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_product_variants TO anon, authenticated;
GRANT ALL ON public.marketplace_product_variants TO service_role;
ALTER TABLE public.marketplace_product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view variants of published products" ON public.marketplace_product_variants FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM public.marketplace_products p WHERE p.id = product_id AND p.status = 'published' AND (p.category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories c WHERE c.id = p.category_id AND c.is_active = true))));
CREATE POLICY "Customers and admins can view marketplace variants" ON public.marketplace_product_variants FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.marketplace_products p WHERE p.id = product_id AND ((p.status = 'published' AND (p.category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories c WHERE c.id = p.category_id AND c.is_active = true))) OR (select public.is_admin((select auth.uid()))))));
CREATE POLICY "Admins can create marketplace variants" ON public.marketplace_product_variants FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can edit marketplace variants" ON public.marketplace_product_variants FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can remove marketplace variants" ON public.marketplace_product_variants FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE INDEX marketplace_product_variants_product_idx ON public.marketplace_product_variants (product_id, sort_order);

CREATE TABLE public.marketplace_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE DEFAULT ('TB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  user_id uuid NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  subtotal numeric(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  coupon_code text,
  status text NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment', 'payment_review', 'paid', 'processing', 'delivered', 'cancelled', 'refunded')),
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending_review', 'paid', 'failed', 'refunded')),
  payment_method text NOT NULL DEFAULT 'manual',
  payment_reference text,
  inventory_released boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.marketplace_orders TO authenticated;
GRANT ALL ON public.marketplace_orders TO service_role;
ALTER TABLE public.marketplace_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers and admins can view marketplace orders" ON public.marketplace_orders FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.is_admin((select auth.uid()))));
CREATE INDEX marketplace_orders_user_created_idx ON public.marketplace_orders (user_id, created_at DESC);
CREATE INDEX marketplace_orders_status_created_idx ON public.marketplace_orders (status, created_at DESC);

CREATE TABLE public.marketplace_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.marketplace_orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.marketplace_products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.marketplace_product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  product_sku text,
  variant_name text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  validity_days integer CHECK (validity_days IS NULL OR validity_days >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.marketplace_order_items TO authenticated;
GRANT ALL ON public.marketplace_order_items TO service_role;
ALTER TABLE public.marketplace_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers and admins can view marketplace order items" ON public.marketplace_order_items FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.marketplace_orders o WHERE o.id = order_id AND (o.user_id = (select auth.uid()) OR (select public.is_admin((select auth.uid()))))));
CREATE INDEX marketplace_order_items_order_idx ON public.marketplace_order_items (order_id);

CREATE TABLE public.marketplace_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.marketplace_orders(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL REFERENCES public.marketplace_order_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  delivery_content text NOT NULL,
  delivered_by uuid,
  delivered_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_deliveries TO authenticated;
GRANT ALL ON public.marketplace_deliveries TO service_role;
ALTER TABLE public.marketplace_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins and owners of delivered orders can view delivery details" ON public.marketplace_deliveries FOR SELECT TO authenticated USING ((select public.is_admin((select auth.uid()))) OR (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.marketplace_orders o WHERE o.id = order_id AND o.status = 'delivered')));
CREATE POLICY "Admins can add marketplace deliveries" ON public.marketplace_deliveries FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can edit marketplace deliveries" ON public.marketplace_deliveries FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can remove marketplace deliveries" ON public.marketplace_deliveries FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE INDEX marketplace_deliveries_user_idx ON public.marketplace_deliveries (user_id, delivered_at DESC);
CREATE INDEX marketplace_deliveries_order_idx ON public.marketplace_deliveries (order_id);

CREATE TABLE public.marketplace_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = upper(code)),
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0 AND (discount_type <> 'percent' OR discount_value <= 100)),
  max_discount numeric(12,2) CHECK (max_discount IS NULL OR max_discount >= 0),
  usage_limit integer CHECK (usage_limit IS NULL OR usage_limit > 0),
  usage_count integer NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_coupons TO anon, authenticated;
GRANT ALL ON public.marketplace_coupons TO service_role;
ALTER TABLE public.marketplace_coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can view active marketplace coupons" ON public.marketplace_coupons FOR SELECT TO anon USING (is_active = true AND (starts_at IS NULL OR starts_at <= now()) AND (expires_at IS NULL OR expires_at > now()) AND (usage_limit IS NULL OR usage_count < usage_limit));
CREATE POLICY "Customers and admins can view marketplace coupons" ON public.marketplace_coupons FOR SELECT TO authenticated USING ((is_active = true AND (starts_at IS NULL OR starts_at <= now()) AND (expires_at IS NULL OR expires_at > now()) AND (usage_limit IS NULL OR usage_count < usage_limit)) OR (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can create marketplace coupons" ON public.marketplace_coupons FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can edit marketplace coupons" ON public.marketplace_coupons FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can remove marketplace coupons" ON public.marketplace_coupons FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));

CREATE TABLE public.marketplace_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  image_url text,
  button_text text NOT NULL DEFAULT '',
  button_url text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT false,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_banners TO anon, authenticated;
GRANT ALL ON public.marketplace_banners TO service_role;
ALTER TABLE public.marketplace_banners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can view active marketplace banners" ON public.marketplace_banners FOR SELECT TO anon USING (is_active = true AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now()));
CREATE POLICY "Customers and admins can view marketplace banners" ON public.marketplace_banners FOR SELECT TO authenticated USING ((is_active = true AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())) OR (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can create marketplace banners" ON public.marketplace_banners FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can edit marketplace banners" ON public.marketplace_banners FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can remove marketplace banners" ON public.marketplace_banners FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));
CREATE INDEX marketplace_banners_sort_idx ON public.marketplace_banners (sort_order, created_at DESC);

CREATE TABLE public.marketplace_storefront_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT 'null'::jsonb,
  is_public boolean NOT NULL DEFAULT true,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_storefront_settings TO anon, authenticated;
GRANT ALL ON public.marketplace_storefront_settings TO service_role;
ALTER TABLE public.marketplace_storefront_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can view public storefront settings" ON public.marketplace_storefront_settings FOR SELECT TO anon USING (is_public = true);
CREATE POLICY "Customers and admins can view storefront settings" ON public.marketplace_storefront_settings FOR SELECT TO authenticated USING (is_public = true OR (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can create storefront settings" ON public.marketplace_storefront_settings FOR INSERT TO authenticated WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can edit storefront settings" ON public.marketplace_storefront_settings FOR UPDATE TO authenticated USING ((select public.is_admin((select auth.uid())))) WITH CHECK ((select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can remove storefront settings" ON public.marketplace_storefront_settings FOR DELETE TO authenticated USING ((select public.is_admin((select auth.uid()))));

INSERT INTO public.marketplace_storefront_settings (key, value, is_public) VALUES
  ('store_name', '"ToolsBazzar"'::jsonb, true),
  ('store_tagline', '"More Than a Marketplace. Your Digital Growth Partner."'::jsonb, true),
  ('store_description', '"Discover AI tools, OTT subscriptions, premium software and digital products."'::jsonb, true),
  ('payment_instructions', '"Payment instructions will be shared after your order is reviewed."'::jsonb, true)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.create_marketplace_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text DEFAULT NULL,
  p_coupon_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := (select auth.uid());
  v_email text := lower(trim(coalesce(p_customer_email, '')));
  v_order public.marketplace_orders%ROWTYPE;
  v_line record;
  v_unit_price numeric(12,2);
  v_validity integer;
  v_product_name text;
  v_product_sku text;
  v_variant_name text;
  v_subtotal numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_discount_type text;
  v_discount_value numeric(12,2);
  v_max_discount numeric(12,2);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sign in is required to place an order';
  END IF;
  IF length(trim(coalesce(p_customer_name, ''))) < 1 OR length(trim(p_customer_name)) > 120 THEN
    RAISE EXCEPTION 'Enter a valid customer name';
  END IF;
  IF v_email = '' OR length(v_email) > 255 OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'Enter a valid customer email';
  END IF;
  IF v_email <> lower(coalesce(auth.jwt() ->> 'email', '')) THEN
    RAISE EXCEPTION 'Use the email address on your signed-in account';
  END IF;
  IF p_customer_phone IS NOT NULL AND length(trim(p_customer_phone)) > 40 THEN
    RAISE EXCEPTION 'Phone number is too long';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Your cart must contain between 1 and 50 product lines';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(p_items) AS item(product_id uuid, variant_id uuid, quantity integer) WHERE product_id IS NULL OR quantity IS NULL OR quantity < 1) THEN
    RAISE EXCEPTION 'Cart items are invalid';
  END IF;

  INSERT INTO public.marketplace_orders (user_id, customer_name, customer_email, customer_phone)
  VALUES (v_user_id, trim(p_customer_name), v_email, nullif(trim(coalesce(p_customer_phone, '')), ''))
  RETURNING * INTO v_order;

  FOR v_line IN
    SELECT item.product_id, item.variant_id, sum(item.quantity)::integer AS quantity
    FROM jsonb_to_recordset(p_items) AS item(product_id uuid, variant_id uuid, quantity integer)
    GROUP BY item.product_id, item.variant_id
  LOOP
    v_variant_name := NULL;
    IF v_line.variant_id IS NOT NULL THEN
      UPDATE public.marketplace_product_variants AS variant
      SET stock_quantity = CASE WHEN variant.stock_quantity IS NULL THEN NULL ELSE variant.stock_quantity - v_line.quantity END,
          updated_at = now()
      FROM public.marketplace_products AS product
      WHERE variant.id = v_line.variant_id
        AND variant.product_id = v_line.product_id
        AND product.id = variant.product_id
        AND product.status = 'published'
        AND (product.category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories category WHERE category.id = product.category_id AND category.is_active = true))
        AND (variant.stock_quantity IS NULL OR variant.stock_quantity >= v_line.quantity)
      RETURNING variant.price, coalesce(variant.validity_days, product.validity_days), product.name, coalesce(variant.sku, product.sku), variant.name
      INTO v_unit_price, v_validity, v_product_name, v_product_sku, v_variant_name;
    ELSE
      UPDATE public.marketplace_products AS product
      SET stock_quantity = CASE WHEN product.stock_quantity IS NULL THEN NULL ELSE product.stock_quantity - v_line.quantity END,
          updated_at = now()
      WHERE product.id = v_line.product_id
        AND product.status = 'published'
        AND (product.category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories category WHERE category.id = product.category_id AND category.is_active = true))
        AND (product.stock_quantity IS NULL OR product.stock_quantity >= v_line.quantity)
        AND NOT EXISTS (SELECT 1 FROM public.marketplace_product_variants variant WHERE variant.product_id = product.id)
      RETURNING product.price, product.validity_days, product.name, product.sku
      INTO v_unit_price, v_validity, v_product_name, v_product_sku;
    END IF;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'A product is unavailable or has insufficient stock';
    END IF;
    v_subtotal := v_subtotal + v_unit_price * v_line.quantity;
    INSERT INTO public.marketplace_order_items (order_id, product_id, variant_id, product_name, product_sku, variant_name, quantity, unit_price, validity_days)
    VALUES (v_order.id, v_line.product_id, v_line.variant_id, v_product_name, v_product_sku, v_variant_name, v_line.quantity, v_unit_price, v_validity);
  END LOOP;

  IF nullif(trim(coalesce(p_coupon_code, '')), '') IS NOT NULL THEN
    UPDATE public.marketplace_coupons AS coupon
    SET usage_count = coupon.usage_count + 1, updated_at = now()
    WHERE coupon.code = upper(trim(p_coupon_code))
      AND coupon.is_active = true
      AND (coupon.starts_at IS NULL OR coupon.starts_at <= now())
      AND (coupon.expires_at IS NULL OR coupon.expires_at > now())
      AND (coupon.usage_limit IS NULL OR coupon.usage_count < coupon.usage_limit)
    RETURNING coupon.discount_type, coupon.discount_value, coupon.max_discount
    INTO v_discount_type, v_discount_value, v_max_discount;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'This coupon is not valid or has reached its limit';
    END IF;
    IF v_discount_type = 'percent' THEN
      v_discount := round(v_subtotal * v_discount_value / 100, 2);
      IF v_max_discount IS NOT NULL THEN v_discount := least(v_discount, v_max_discount); END IF;
    ELSE
      v_discount := least(v_subtotal, v_discount_value);
    END IF;
  END IF;

  UPDATE public.marketplace_orders
  SET subtotal = v_subtotal,
      discount_total = v_discount,
      total = greatest(0, v_subtotal - v_discount),
      coupon_code = nullif(upper(trim(coalesce(p_coupon_code, ''))), ''),
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number, 'subtotal', v_order.subtotal, 'discount_total', v_order.discount_total, 'total', v_order.total, 'status', v_order.status);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_marketplace_order(jsonb, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_marketplace_order(jsonb, text, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_marketplace_order(
  p_order_id uuid,
  p_status text,
  p_payment_status text,
  p_payment_reference text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.marketplace_orders%ROWTYPE;
  v_item record;
BEGIN
  IF NOT coalesce(public.is_admin((select auth.uid())), false) THEN
    RAISE EXCEPTION 'Administrator access is required';
  END IF;
  IF p_status NOT IN ('awaiting_payment', 'payment_review', 'paid', 'processing', 'delivered', 'cancelled', 'refunded') THEN
    RAISE EXCEPTION 'Order status is invalid';
  END IF;
  IF p_payment_status NOT IN ('unpaid', 'pending_review', 'paid', 'failed', 'refunded') THEN
    RAISE EXCEPTION 'Payment status is invalid';
  END IF;
  IF p_status IN ('paid', 'processing', 'delivered') AND p_payment_status <> 'paid' THEN
    RAISE EXCEPTION 'An order must be marked paid before fulfillment';
  END IF;
  IF p_status = 'refunded' AND p_payment_status <> 'refunded' THEN
    RAISE EXCEPTION 'A refunded order must also have refunded payment status';
  END IF;
  SELECT * INTO v_order FROM public.marketplace_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  IF (p_status = 'cancelled' OR p_status = 'refunded' OR p_payment_status = 'refunded') AND NOT v_order.inventory_released THEN
    FOR v_item IN SELECT product_id, variant_id, quantity FROM public.marketplace_order_items WHERE order_id = p_order_id LOOP
      IF v_item.variant_id IS NOT NULL THEN
        UPDATE public.marketplace_product_variants
        SET stock_quantity = stock_quantity + v_item.quantity, updated_at = now()
        WHERE id = v_item.variant_id AND stock_quantity IS NOT NULL;
      ELSIF v_item.product_id IS NOT NULL THEN
        UPDATE public.marketplace_products
        SET stock_quantity = stock_quantity + v_item.quantity, updated_at = now()
        WHERE id = v_item.product_id AND stock_quantity IS NOT NULL;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.marketplace_orders
  SET status = p_status,
      payment_status = p_payment_status,
      payment_reference = nullif(left(trim(coalesce(p_payment_reference, '')), 255), ''),
      inventory_released = inventory_released OR p_status IN ('cancelled', 'refunded') OR p_payment_status = 'refunded',
      updated_at = now()
  WHERE id = p_order_id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.update_marketplace_order(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_marketplace_order(uuid, text, text, text) TO authenticated, service_role;
