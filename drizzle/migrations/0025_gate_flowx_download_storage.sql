DROP POLICY IF EXISTS "Authenticated users can read the Windows download setting" ON public.global_settings;

CREATE POLICY "FlowX administrators can inspect secured packages"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'flowx-downloads'
  AND public.is_admin(auth.uid())
);