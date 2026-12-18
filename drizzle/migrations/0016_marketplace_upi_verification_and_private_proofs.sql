ALTER TABLE public.marketplace_orders
  ADD COLUMN payment_submitted_at timestamptz,
  ADD COLUMN payment_screenshot_path text;

CREATE UNIQUE INDEX marketplace_orders_payment_reference_unique
  ON public.marketplace_orders (lower(btrim(payment_reference)))
  WHERE payment_reference IS NOT NULL AND btrim(payment_reference) <> '';

CREATE TABLE public.marketplace_payment_review_notes (
  order_id uuid PRIMARY KEY REFERENCES public.marketplace_orders(id) ON DELETE CASCADE,
  notes text NOT NULL DEFAULT '',
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.marketplace_payment_review_notes TO authenticated;
GRANT ALL ON public.marketplace_payment_review_notes TO service_role;
ALTER TABLE public.marketplace_payment_review_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Marketplace payment notes are admin-readable" ON public.marketplace_payment_review_notes
  FOR SELECT TO authenticated USING ((SELECT public.is_admin((SELECT auth.uid()))));
CREATE POLICY "Admins can create marketplace payment notes" ON public.marketplace_payment_review_notes
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin((SELECT auth.uid()))));
CREATE POLICY "Admins can update marketplace payment notes" ON public.marketplace_payment_review_notes
  FOR UPDATE TO authenticated USING ((SELECT public.is_admin((SELECT auth.uid()))))
  WITH CHECK ((SELECT public.is_admin((SELECT auth.uid()))));

INSERT INTO public.marketplace_storefront_settings (key, value, is_public) VALUES
  ('payment_upi_id', '"9448646624@fam"'::jsonb, true),
  ('payment_recipient_name', '""'::jsonb, true),
  ('payment_qr_path', 'null'::jsonb, true),
  ('payment_qr_enabled', 'false'::jsonb, true),
  ('achievement_customers', '"300+"'::jsonb, true),
  ('achievement_products_sold', '"1,500+"'::jsonb, true),
  ('achievement_established', '"March 23, 2026"'::jsonb, true),
  ('achievement_support', '"Dedicated Customer Support"'::jsonb, true)
ON CONFLICT (key) DO NOTHING;

UPDATE public.marketplace_storefront_settings
SET value = '"1. Copy the displayed UPI ID.\n2. Open your preferred UPI payment application.\n3. Verify the recipient details.\n4. Pay the exact order amount.\n5. Enter the transaction ID or UTR number.\n6. Submit payment details for verification."'::jsonb,
    updated_at = now()
WHERE key = 'payment_instructions'
  AND value = '"Payment instructions will be shared after your order is reviewed."'::jsonb;

CREATE POLICY "Customers upload proofs for their own pending orders" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'marketplace-payment-proofs'
    AND array_length(storage.foldername(name), 1) = 2
    AND (storage.foldername(name))[1] = 'orders'
    AND EXISTS (
      SELECT 1 FROM public.marketplace_orders o
      WHERE o.id::text = (storage.foldername(name))[2]
        AND o.user_id = (SELECT auth.uid())
        AND o.status IN ('awaiting_payment', 'payment_review')
        AND o.payment_status IN ('unpaid', 'pending_review', 'failed')
    )
  );
CREATE POLICY "Order owners and admins can view payment proofs" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'marketplace-payment-proofs'
    AND (
      (SELECT public.is_admin((SELECT auth.uid())))
      OR EXISTS (
        SELECT 1 FROM public.marketplace_orders o
        WHERE o.id::text = (storage.foldername(name))[2]
          AND (storage.foldername(name))[1] = 'orders'
          AND o.user_id = (SELECT auth.uid())
      )
    )
  );
CREATE POLICY "Order owners and admins can remove pending payment proofs" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'marketplace-payment-proofs'
    AND (
      (SELECT public.is_admin((SELECT auth.uid())))
      OR EXISTS (
        SELECT 1 FROM public.marketplace_orders o
        WHERE o.id::text = (storage.foldername(name))[2]
          AND (storage.foldername(name))[1] = 'orders'
          AND o.user_id = (SELECT auth.uid())
          AND o.payment_status IN ('unpaid', 'pending_review', 'failed')
      )
    )
  );

CREATE POLICY "Visitors can view the enabled official payment QR" ON storage.objects
  FOR SELECT TO anon USING (
    bucket_id = 'marketplace-products'
    AND name LIKE 'payment-qr/%'
    AND EXISTS (
      SELECT 1 FROM public.marketplace_storefront_settings enabled
      WHERE enabled.key = 'payment_qr_enabled' AND enabled.is_public AND enabled.value = 'true'::jsonb
    )
    AND EXISTS (
      SELECT 1 FROM public.marketplace_storefront_settings configured
      WHERE configured.key = 'payment_qr_path' AND configured.is_public
        AND configured.value #>> '{}' = name
    )
  );
CREATE POLICY "Customers and admins can view the enabled official payment QR" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'marketplace-products'
    AND name LIKE 'payment-qr/%'
    AND (
      (SELECT public.is_admin((SELECT auth.uid())))
      OR (
        EXISTS (
          SELECT 1 FROM public.marketplace_storefront_settings enabled
          WHERE enabled.key = 'payment_qr_enabled' AND enabled.is_public AND enabled.value = 'true'::jsonb
        )
        AND EXISTS (
          SELECT 1 FROM public.marketplace_storefront_settings configured
          WHERE configured.key = 'payment_qr_path' AND configured.is_public
            AND configured.value #>> '{}' = name
        )
      )
    )
  );

CREATE OR REPLACE FUNCTION public.submit_marketplace_payment_reference(
  p_order_id uuid,
  p_reference text,
  p_screenshot_path text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_reference text := trim(coalesce(p_reference, ''));
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  IF length(v_reference) < 1 OR length(v_reference) > 255 THEN
    RAISE EXCEPTION 'Enter a transaction ID or UTR up to 255 characters';
  END IF;
  IF p_screenshot_path IS NOT NULL AND (
    length(p_screenshot_path) > 500
    OR array_length(storage.foldername(p_screenshot_path), 1) <> 2
    OR (storage.foldername(p_screenshot_path))[1] <> 'orders'
    OR (storage.foldername(p_screenshot_path))[2] <> p_order_id::text
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects object
      WHERE object.bucket_id = 'marketplace-payment-proofs'
        AND object.name = p_screenshot_path
    )
  ) THEN
    RAISE EXCEPTION 'The payment screenshot could not be verified for this order';
  END IF;

  UPDATE public.marketplace_orders
  SET payment_reference = v_reference,
      payment_screenshot_path = coalesce(p_screenshot_path, payment_screenshot_path),
      payment_submitted_at = now(),
      status = 'payment_review',
      payment_status = 'pending_review',
      updated_at = now()
  WHERE id = p_order_id
    AND user_id = v_user_id
    AND status IN ('awaiting_payment', 'payment_review')
    AND payment_status IN ('unpaid', 'pending_review', 'failed');
  IF NOT FOUND THEN RAISE EXCEPTION 'This order cannot accept payment details'; END IF;
  RETURN true;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'This UPI transaction reference has already been submitted for another order';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.submit_marketplace_payment_reference(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_marketplace_payment_reference(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_marketplace_payment_reference(p_order_id uuid, p_reference text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT public.submit_marketplace_payment_reference(p_order_id, p_reference, NULL::text); $$;
REVOKE EXECUTE ON FUNCTION public.submit_marketplace_payment_reference(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_marketplace_payment_reference(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_marketplace_payment(
  p_order_id uuid,
  p_decision text,
  p_internal_notes text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.marketplace_orders%ROWTYPE;
BEGIN
  IF NOT coalesce(public.is_admin((SELECT auth.uid())), false) THEN
    RAISE EXCEPTION 'Administrator access is required';
  END IF;
  IF p_decision NOT IN ('approve', 'reject', 'notes') THEN
    RAISE EXCEPTION 'Payment review action is invalid';
  END IF;
  IF p_internal_notes IS NOT NULL AND length(p_internal_notes) > 5000 THEN
    RAISE EXCEPTION 'Internal notes must be 5,000 characters or fewer';
  END IF;

  SELECT * INTO v_order FROM public.marketplace_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;

  IF p_decision IN ('approve', 'reject') AND (
    v_order.payment_status <> 'pending_review'
    OR nullif(btrim(v_order.payment_reference), '') IS NULL
  ) THEN
    RAISE EXCEPTION 'Only a submitted payment awaiting verification can be approved or rejected';
  END IF;

  IF p_decision = 'approve' THEN
    UPDATE public.marketplace_orders
    SET payment_status = 'paid', status = 'paid', updated_at = now()
    WHERE id = p_order_id;
  ELSIF p_decision = 'reject' THEN
    UPDATE public.marketplace_orders
    SET payment_status = 'failed', status = 'awaiting_payment', updated_at = now()
    WHERE id = p_order_id;
  END IF;

  IF p_internal_notes IS NOT NULL THEN
    INSERT INTO public.marketplace_payment_review_notes (order_id, notes, updated_by, updated_at)
    VALUES (p_order_id, p_internal_notes, (SELECT auth.uid()), now())
    ON CONFLICT (order_id) DO UPDATE
    SET notes = EXCLUDED.notes, updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at;
  END IF;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.review_marketplace_payment(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_marketplace_payment(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_marketplace_order(
  p_order_id uuid,
  p_status text,
  p_payment_status text,
  p_payment_reference text DEFAULT NULL::text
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
  IF NOT coalesce(public.is_admin((SELECT auth.uid())), false) THEN
    RAISE EXCEPTION 'Administrator access is required';
  END IF;
  IF p_status NOT IN ('awaiting_payment', 'payment_review', 'paid', 'processing', 'delivered', 'cancelled', 'refunded') THEN
    RAISE EXCEPTION 'Order status is invalid';
  END IF;
  IF p_payment_status NOT IN ('unpaid', 'pending_review', 'paid', 'failed', 'refunded') THEN
    RAISE EXCEPTION 'Payment status is invalid';
  END IF;

  SELECT * INTO v_order FROM public.marketplace_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF p_payment_status = 'paid' AND v_order.payment_status NOT IN ('paid', 'pending_review') THEN
    RAISE EXCEPTION 'A submitted payment must be independently verified before approval';
  END IF;
  IF p_payment_status = 'paid' AND v_order.payment_status = 'pending_review'
     AND nullif(btrim(v_order.payment_reference), '') IS NULL THEN
    RAISE EXCEPTION 'A transaction reference is required before payment can be approved';
  END IF;
  IF p_status IN ('paid', 'processing', 'delivered') AND p_payment_status <> 'paid' THEN
    RAISE EXCEPTION 'An order must have an approved payment before fulfillment';
  END IF;
  IF p_status = 'refunded' AND p_payment_status <> 'refunded' THEN
    RAISE EXCEPTION 'A refunded order must also have refunded payment status';
  END IF;

  IF p_status = 'delivered' THEN
    IF NOT EXISTS (SELECT 1 FROM public.marketplace_order_items WHERE order_id = p_order_id) THEN
      RAISE EXCEPTION 'An order must contain at least one item before delivery';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.marketplace_order_items AS item
      LEFT JOIN public.marketplace_deliveries AS delivery
        ON delivery.order_item_id = item.id AND delivery.order_id = item.order_id
      WHERE item.order_id = p_order_id
        AND (delivery.id IS NULL
          OR delivery.user_id IS DISTINCT FROM v_order.user_id
          OR nullif(btrim(delivery.delivery_content), '') IS NULL)
    ) THEN
      RAISE EXCEPTION 'Save delivery details for every item before completing delivery';
    END IF;
  END IF;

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
      payment_reference = coalesce(nullif(left(trim(coalesce(p_payment_reference, '')), 255), ''), v_order.payment_reference),
      inventory_released = inventory_released OR p_status IN ('cancelled', 'refunded') OR p_payment_status = 'refunded',
      updated_at = now()
  WHERE id = p_order_id;
  RETURN true;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'This transaction reference is already attached to another order';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.update_marketplace_order(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_marketplace_order(uuid, text, text, text) TO authenticated, service_role;