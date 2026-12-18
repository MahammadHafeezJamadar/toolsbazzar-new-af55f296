DROP POLICY IF EXISTS "Admins can add delivery after verified marketplace payment" ON public.marketplace_deliveries;
DROP POLICY IF EXISTS "Admins can edit delivery after verified marketplace payment" ON public.marketplace_deliveries;
CREATE POLICY "Admins can add delivery after verified marketplace payment" ON public.marketplace_deliveries
  FOR INSERT TO authenticated WITH CHECK (
    (SELECT public.is_admin((SELECT auth.uid())))
    AND EXISTS (
      SELECT 1 FROM public.marketplace_orders o
      WHERE o.id = marketplace_deliveries.order_id
        AND o.user_id = marketplace_deliveries.user_id
        AND o.payment_status = 'paid'
    )
  );
CREATE POLICY "Admins can edit delivery after verified marketplace payment" ON public.marketplace_deliveries
  FOR UPDATE TO authenticated USING (
    (SELECT public.is_admin((SELECT auth.uid())))
    AND EXISTS (
      SELECT 1 FROM public.marketplace_orders o
      WHERE o.id = marketplace_deliveries.order_id
        AND o.user_id = marketplace_deliveries.user_id
        AND o.payment_status = 'paid'
    )
  ) WITH CHECK (
    (SELECT public.is_admin((SELECT auth.uid())))
    AND EXISTS (
      SELECT 1 FROM public.marketplace_orders o
      WHERE o.id = marketplace_deliveries.order_id
        AND o.user_id = marketplace_deliveries.user_id
        AND o.payment_status = 'paid'
    )
  );