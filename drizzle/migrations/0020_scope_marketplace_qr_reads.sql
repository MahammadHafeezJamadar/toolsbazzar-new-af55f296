DROP POLICY IF EXISTS "Visitors can view the enabled official payment QR" ON storage.objects;
DROP POLICY IF EXISTS "Customers and admins can view the enabled official payment QR" ON storage.objects;

CREATE POLICY "Admins can view marketplace payment QR files" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'marketplace-products'
    AND name LIKE 'payment-qr/%'
    AND (SELECT public.is_admin((SELECT auth.uid())))
  );

CREATE POLICY "Customers can view enabled QR for their own pending orders" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'marketplace-products'
    AND name LIKE 'payment-qr/%'
    AND EXISTS (
      SELECT 1
      FROM public.marketplace_storefront_settings enabled
      WHERE enabled.key = 'payment_qr_enabled'
        AND enabled.is_public
        AND enabled.value = 'true'::jsonb
    )
    AND EXISTS (
      SELECT 1
      FROM public.marketplace_storefront_settings configured
      WHERE configured.key = 'payment_qr_path'
        AND configured.is_public
        AND configured.value #>> '{}' = name
    )
    AND EXISTS (
      SELECT 1
      FROM public.marketplace_orders customer_order
      WHERE customer_order.user_id = (SELECT auth.uid())
        AND customer_order.status IN ('awaiting_payment', 'payment_review')
        AND customer_order.payment_status IN ('unpaid', 'pending_review', 'failed')
    )
  );