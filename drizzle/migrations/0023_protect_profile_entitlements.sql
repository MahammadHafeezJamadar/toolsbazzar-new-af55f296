CREATE OR REPLACE FUNCTION public.prevent_self_subscription_privilege_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT coalesce(public.is_admin(auth.uid()), false) THEN
    IF NEW.plan IS DISTINCT FROM OLD.plan
       OR NEW.subscription_active IS DISTINCT FROM OLD.subscription_active
       OR NEW.expiry_date IS DISTINCT FROM OLD.expiry_date
       OR NEW.plan_start_date IS DISTINCT FROM OLD.plan_start_date
       OR NEW.private_plan_enabled IS DISTINCT FROM OLD.private_plan_enabled THEN
      RAISE EXCEPTION 'Subscription access can only be changed by an administrator';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS prevent_self_subscription_privilege_changes ON public.profiles;
CREATE TRIGGER prevent_self_subscription_privilege_changes
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_self_subscription_privilege_changes();