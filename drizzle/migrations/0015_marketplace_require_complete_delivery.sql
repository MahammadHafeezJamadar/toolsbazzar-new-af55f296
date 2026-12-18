CREATE OR REPLACE FUNCTION public.update_marketplace_order(p_order_id uuid, p_status text, p_payment_status text, p_payment_reference text DEFAULT NULL::text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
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

  IF p_status = 'delivered' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.marketplace_order_items WHERE order_id = p_order_id
    ) THEN
      RAISE EXCEPTION 'An order must contain at least one item before delivery';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM public.marketplace_order_items AS item
      LEFT JOIN public.marketplace_deliveries AS delivery
        ON delivery.order_item_id = item.id
       AND delivery.order_id = item.order_id
      WHERE item.order_id = p_order_id
        AND (
          delivery.id IS NULL
          OR delivery.user_id IS DISTINCT FROM v_order.user_id
          OR nullif(btrim(delivery.delivery_content), '') IS NULL
        )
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
      payment_reference = nullif(left(trim(coalesce(p_payment_reference, '')), 255), ''),
      inventory_released = inventory_released OR p_status IN ('cancelled', 'refunded') OR p_payment_status = 'refunded',
      updated_at = now()
  WHERE id = p_order_id;
  RETURN true;
END;
$function$;