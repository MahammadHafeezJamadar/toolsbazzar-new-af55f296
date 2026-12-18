CREATE OR REPLACE FUNCTION public.reorder_marketplace_categories(p_ordered_ids uuid[])
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_total integer;
  v_requested integer;
  v_unique integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  SELECT count(*) INTO v_total FROM public.marketplace_categories;
  SELECT count(*) INTO v_requested
  FROM unnest(coalesce(p_ordered_ids, ARRAY[]::uuid[])) AS requested(id);
  SELECT count(DISTINCT requested.id) INTO v_unique
  FROM unnest(coalesce(p_ordered_ids, ARRAY[]::uuid[])) AS requested(id);

  IF v_requested <> v_total OR v_unique <> v_total OR EXISTS (
    SELECT 1
    FROM public.marketplace_categories AS category
    WHERE NOT (category.id = ANY(coalesce(p_ordered_ids, ARRAY[]::uuid[])))
  ) THEN
    RAISE EXCEPTION 'The category order does not match the current categories';
  END IF;

  UPDATE public.marketplace_categories AS category
  SET sort_order = ordered.ordinality::integer - 1,
      updated_at = now()
  FROM unnest(coalesce(p_ordered_ids, ARRAY[]::uuid[])) WITH ORDINALITY AS ordered(id, ordinality)
  WHERE category.id = ordered.id;

  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_marketplace_categories(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_marketplace_categories(uuid[]) TO authenticated;