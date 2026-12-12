CREATE POLICY "Visitors can view marketplace product photos" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'marketplace-products');
CREATE POLICY "Signed-in customers can view marketplace product photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'marketplace-products');
CREATE POLICY "Admins can upload marketplace product photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'marketplace-products' AND (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can update marketplace product photos" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'marketplace-products' AND (select public.is_admin((select auth.uid())))) WITH CHECK (bucket_id = 'marketplace-products' AND (select public.is_admin((select auth.uid()))));
CREATE POLICY "Admins can delete marketplace product photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'marketplace-products' AND (select public.is_admin((select auth.uid()))));
CREATE INDEX marketplace_deliveries_order_item_idx ON public.marketplace_deliveries (order_item_id);
CREATE INDEX marketplace_order_items_product_idx ON public.marketplace_order_items (product_id);
CREATE INDEX marketplace_order_items_variant_idx ON public.marketplace_order_items (variant_id);