-- refresh_daily_stats (listens trigger) uses unqualified table names, so the
-- empty search_path on log_nfc_listen made every NFC insert fail.
ALTER FUNCTION public.log_nfc_listen(text) SET search_path = public, pg_temp;
