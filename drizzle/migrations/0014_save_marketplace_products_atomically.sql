CREATE OR REPLACE FUNCTION public.save_marketplace_product(
  p_product_id uuid,
  p_product jsonb,
  p_variants jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_product_id uuid := p_product_id;
  v_variant jsonb;
  v_variant_id uuid;
  v_saved_variant_id uuid;
BEGIN
  IF NOT coalesce(public.is_admin((select auth.uid())), false) THEN
    RAISE EXCEPTION 'Administrator access is required';
  END IF;
  IF jsonb_typeof(p_product) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Product details are invalid';
  END IF;
  IF jsonb_typeof(p_variants) IS DISTINCT FROM 'array' OR jsonb_array_length(p_variants) > 50 THEN
    RAISE EXCEPTION 'Product options are invalid';
  END IF;
  IF jsonb_typeof(p_product->'gallery_urls') IS DISTINCT FROM 'array'
     OR jsonb_typeof(p_product->'tags') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Product gallery or tags are invalid';
  END IF;

  IF v_product_id IS NULL THEN
    INSERT INTO public.marketplace_products (
      category_id, name, slug, sku, short_description, description_html,
      price, compare_at_price, validity_days, stock_quantity, image_url,
      gallery_urls, tags, status, featured, created_by, warranty_details
    ) VALUES (
      nullif(p_product->>'category_id', '')::uuid,
      p_product->>'name',
      p_product->>'slug',
      nullif(p_product->>'sku', ''),
      coalesce(p_product->>'short_description', ''),
      coalesce(p_product->>'description_html', '<p></p>'),
      (p_product->>'price')::numeric,
      nullif(p_product->>'compare_at_price', '')::numeric,
      nullif(p_product->>'validity_days', '')::integer,
      nullif(p_product->>'stock_quantity', '')::integer,
      nullif(p_product->>'image_url', ''),
      ARRAY(SELECT jsonb_array_elements_text(p_product->'gallery_urls')),
      ARRAY(SELECT jsonb_array_elements_text(p_product->'tags')),
      p_product->>'status',
      coalesce((p_product->>'featured')::boolean, false),
      (select auth.uid()),
      nullif(p_product->>'warranty_details', '')
    ) RETURNING id INTO v_product_id;
  ELSE
    UPDATE public.marketplace_products
    SET category_id = nullif(p_product->>'category_id', '')::uuid,
        name = p_product->>'name',
        slug = p_product->>'slug',
        sku = nullif(p_product->>'sku', ''),
        short_description = coalesce(p_product->>'short_description', ''),
        description_html = coalesce(p_product->>'description_html', '<p></p>'),
        price = (p_product->>'price')::numeric,
        compare_at_price = nullif(p_product->>'compare_at_price', '')::numeric,
        validity_days = nullif(p_product->>'validity_days', '')::integer,
        stock_quantity = nullif(p_product->>'stock_quantity', '')::integer,
        image_url = nullif(p_product->>'image_url', ''),
        gallery_urls = ARRAY(SELECT jsonb_array_elements_text(p_product->'gallery_urls')),
        tags = ARRAY(SELECT jsonb_array_elements_text(p_product->'tags')),
        status = p_product->>'status',
        featured = coalesce((p_product->>'featured')::boolean, false),
        warranty_details = nullif(p_product->>'warranty_details', ''),
        updated_at = now()
    WHERE id = v_product_id
    RETURNING id INTO v_product_id;
    IF v_product_id IS NULL THEN
      RAISE EXCEPTION 'Product not found or could not be updated';
    END IF;
  END IF;

  FOR v_variant IN SELECT value FROM jsonb_array_elements(p_variants) AS item(value) LOOP
    IF jsonb_typeof(v_variant) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'A product option is invalid';
    END IF;
    v_variant_id := nullif(v_variant->>'id', '')::uuid;
    v_saved_variant_id := NULL;

    IF v_variant_id IS NULL THEN
      INSERT INTO public.marketplace_product_variants (
        product_id, name, sku, price, compare_at_price,
        validity_days, stock_quantity, sort_order
      ) VALUES (
        v_product_id,
        v_variant->>'name',
        nullif(v_variant->>'sku', ''),
        (v_variant->>'price')::numeric,
        nullif(v_variant->>'compare_at_price', '')::numeric,
        nullif(v_variant->>'validity_days', '')::integer,
        nullif(v_variant->>'stock_quantity', '')::integer,
        (v_variant->>'sort_order')::integer
      ) RETURNING id INTO v_saved_variant_id;
    ELSE
      UPDATE public.marketplace_product_variants
      SET name = v_variant->>'name',
          sku = nullif(v_variant->>'sku', ''),
          price = (v_variant->>'price')::numeric,
          compare_at_price = nullif(v_variant->>'compare_at_price', '')::numeric,
          validity_days = nullif(v_variant->>'validity_days', '')::integer,
          stock_quantity = nullif(v_variant->>'stock_quantity', '')::integer,
          sort_order = (v_variant->>'sort_order')::integer,
          updated_at = now()
      WHERE id = v_variant_id AND product_id = v_product_id
      RETURNING id INTO v_saved_variant_id;
      IF v_saved_variant_id IS NULL THEN
        RAISE EXCEPTION 'A product option could not be updated';
      END IF;
    END IF;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM public.marketplace_product_variants AS existing
    WHERE existing.product_id = v_product_id
      AND NOT EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_variants) AS submitted(value)
        WHERE nullif(submitted.value->>'id', '')::uuid = existing.id
      )
      AND EXISTS (
        SELECT 1 FROM public.marketplace_order_items AS purchased
        WHERE purchased.variant_id = existing.id
      )
  ) THEN
    RAISE EXCEPTION 'An option with purchase history cannot be removed; set stock to 0 instead';
  END IF;

  DELETE FROM public.marketplace_product_variants AS existing
  WHERE existing.product_id = v_product_id
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(p_variants) AS submitted(value)
      WHERE nullif(submitted.value->>'id', '')::uuid = existing.id
    );

  RETURN v_product_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.save_marketplace_product(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_marketplace_product(uuid, jsonb, jsonb) TO authenticated, service_role;