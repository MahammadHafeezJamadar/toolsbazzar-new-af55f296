CREATE OR REPLACE FUNCTION public.reset_daily_credit_usage()
RETURNS date
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_today date := timezone('UTC', now())::date;
BEGIN
  UPDATE public.profiles
  SET credits_used_today = 0,
      last_reset_date = v_today
  WHERE last_reset_date <> v_today;
  RETURN v_today;
END;
$function$;

REVOKE ALL ON FUNCTION public.reset_daily_credit_usage() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_daily_credit_usage() TO postgres;

SELECT cron.alter_job(
  1,
  command := 'SELECT public.reset_daily_credit_usage()'
);