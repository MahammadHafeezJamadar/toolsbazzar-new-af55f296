ALTER TABLE public.marketplace_categories ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
CREATE INDEX marketplace_categories_sort_order_idx ON public.marketplace_categories (sort_order, name);