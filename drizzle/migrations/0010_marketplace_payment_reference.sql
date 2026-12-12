CREATE OR REPLACE FUNCTION public.submit_marketplace_payment_reference(
  p_order_id uuid,
  p_reference text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := (select auth.uid());
  v_reference text := trim(coalesce(p_reference, ''));
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  IF length(v_reference) < 1 OR length(v_reference) > 255 THEN RAISE EXCEPTION 'Enter a payment reference up to 255 characters'; END IF;
  UPDATE public.marketplace_orders
  SET payment_reference = v_reference,
      status = 'payment_review',
      payment_status = 'pending_review',
      updated_at = now()
  WHERE id = p_order_id
    AND user_id = v_user_id
    AND status IN ('awaiting_payment', 'payment_review')
    AND payment_status IN ('unpaid', 'pending_review');
  IF NOT FOUND THEN RAISE EXCEPTION 'This order cannot accept a payment reference'; END IF;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.submit_marketplace_payment_reference(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_marketplace_payment_reference(uuid, text) TO authenticated, service_role;