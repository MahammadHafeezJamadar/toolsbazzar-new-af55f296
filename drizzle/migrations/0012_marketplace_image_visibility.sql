DROP POLICY IF EXISTS "Visitors can view marketplace product photos" ON storage.objects;
DROP POLICY IF EXISTS "Signed-in customers can view marketplace product photos" ON storage.objects;
CREATE POLICY "Visitors can view active marketplace photos" ON storage.objects FOR SELECT TO anon USING (
  bucket_id = 'marketplace-products'
  AND (
    EXISTS (
      SELECT 1 FROM public.marketplace_products AS product
      WHERE product.status = 'published'
        AND (product.category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories AS category WHERE category.id = product.category_id AND category.is_active = true))
        AND (
          product.image_url = storage.objects.name
          OR storage.objects.name = ANY(product.gallery_urls)
          OR position(('data-marketplace-image="' || storage.objects.name || '"') IN product.description_html) > 0
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.marketplace_banners AS banner
      WHERE banner.is_active = true
        AND (banner.starts_at IS NULL OR banner.starts_at <= now())
        AND (banner.ends_at IS NULL OR banner.ends_at > now())
        AND banner.image_url = storage.objects.name
    )
  )
);
CREATE POLICY "Customers and admins can view marketplace photos" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'marketplace-products'
  AND (
    (select public.is_admin((select auth.uid())))
    OR EXISTS (
      SELECT 1 FROM public.marketplace_products AS product
      WHERE product.status = 'published'
        AND (product.category_id IS NULL OR EXISTS (SELECT 1 FROM public.marketplace_categories AS category WHERE category.id = product.category_id AND category.is_active = true))
        AND (
          product.image_url = storage.objects.name
          OR storage.objects.name = ANY(product.gallery_urls)
          OR position(('data-marketplace-image="' || storage.objects.name || '"') IN product.description_html) > 0
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.marketplace_banners AS banner
      WHERE banner.is_active = true
        AND (banner.starts_at IS NULL OR banner.starts_at <= now())
        AND (banner.ends_at IS NULL OR banner.ends_at > now())
        AND banner.image_url = storage.objects.name
    )
  )
);