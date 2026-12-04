DROP POLICY IF EXISTS "Authenticated users can read global_settings" ON public.global_settings;

CREATE POLICY "Authenticated users can read the Windows download setting"
ON public.global_settings
FOR SELECT
TO authenticated
USING (key = 'flowx_windows_url');