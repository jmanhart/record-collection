-- Advisor cleanup: pin search_path on remaining functions; trigger-only
-- function shouldn't be exposed via /rest/v1/rpc.
ALTER FUNCTION public.log_listen(integer, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.refresh_daily_stats() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public, pg_temp;
REVOKE EXECUTE ON FUNCTION public.refresh_daily_stats() FROM PUBLIC, anon, authenticated;
