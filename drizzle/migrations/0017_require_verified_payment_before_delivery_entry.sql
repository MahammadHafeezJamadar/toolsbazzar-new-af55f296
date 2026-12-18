DROP POLICY IF EXISTS "Admins can add marketplace deliveries" ON public.marketplace_deliveries;
DROP POLICY IF EXISTS "Admins can edit marketplace deliveries" ON public.marketplace_deliveries;
CREATE POLICY "Admins can add delivery after verified marketplace payment" ON public.marketplace_deliveries
  FOR INSERT TO authenticated WITH CHECK (
    (SELECT public.is_admin((SELECT auth.uid())))
    AND EXISTS (
      SELECT 1 FROM public.marketplace_orders o
      WHERE o.id = order_id AND o.user_id = user_id AND o.payment_status = 'paid'
    )
  );
CREATE POLICY "Admins can edit delivery after verified marketplace payment" ON public.marketplace_deliveries
  FOR UPDATE TO authenticated USING (
    (SELECT public.is_admin((SELECT auth.uid())))
    AND EXISTS (
      SELECT 1 FROM public.marketplace_orders o
      WHERE o.id = order_id AND o.user_id = user_id AND o.payment_status = 'paid'
    )
  ) WITH CHECK (
    (SELECT public.is_admin((SELECT auth.uid())))
    AND EXISTS (
      SELECT 1 FROM public.marketplace_orders o
      WHERE o.id = order_id AND o.user_id = user_id AND o.payment_status = 'paid'
    )
  );