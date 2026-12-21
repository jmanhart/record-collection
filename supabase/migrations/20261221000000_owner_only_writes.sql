-- Owner-only writes.
-- Before this, the public anon key could write to most tables (and RLS was
-- disabled outright on `records`). Reads stay public; every write now
-- requires the single owner account (Supabase Auth, magic link).
-- The sync tools and backups use the service role key, which bypasses RLS.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(auth.uid() = '95ae21f0-13f0-4e15-a0da-fd0edd008295'::uuid, false)
$$;

-- records: RLS was disabled
ALTER TABLE records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read access" ON records;
CREATE POLICY "Public read" ON records FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owner write" ON records FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

-- wishlist / discography_targets: written by the sync tool (service role)
DROP POLICY IF EXISTS "Allow public read access" ON wishlist;
CREATE POLICY "Public read" ON wishlist FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owner write" ON wishlist FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "Owner write" ON discography_targets FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

-- listens: anon could insert and delete
DROP POLICY IF EXISTS "Allow public read access" ON listens;
DROP POLICY IF EXISTS "Allow public insert" ON listens;
DROP POLICY IF EXISTS "Allow public delete" ON listens;
CREATE POLICY "Public read" ON listens FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owner write" ON listens FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

-- listen_stats_daily: maintained by the SECURITY DEFINER trigger
DROP POLICY IF EXISTS "Allow public read access" ON listen_stats_daily;
CREATE POLICY "Public read" ON listen_stats_daily FOR SELECT TO anon, authenticated USING (true);

-- nfc_tags: fully owner-only, so tag UIDs can't be enumerated
DROP POLICY IF EXISTS "Allow public read access" ON nfc_tags;
DROP POLICY IF EXISTS "Allow public insert" ON nfc_tags;
DROP POLICY IF EXISTS "Allow public update" ON nfc_tags;
DROP POLICY IF EXISTS "Allow public delete" ON nfc_tags;
CREATE POLICY "Owner all" ON nfc_tags FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

-- option lists
DROP POLICY IF EXISTS "Allow public read" ON tag_options;
DROP POLICY IF EXISTS "Allow public insert" ON tag_options;
CREATE POLICY "Public read" ON tag_options FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owner write" ON tag_options FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS "Allow public read" ON purchase_location_options;
DROP POLICY IF EXISTS "Allow public insert" ON purchase_location_options;
CREATE POLICY "Public read" ON purchase_location_options FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Owner write" ON purchase_location_options FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

-- articles: anyone could insert/update
DROP POLICY IF EXISTS "Users can insert their own articles" ON articles;
DROP POLICY IF EXISTS "Users can update their own articles" ON articles;
CREATE POLICY "Owner write" ON articles FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());

-- legacy tables: RLS on, no policies => service role only
ALTER TABLE albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE records_backup ENABLE ROW LEVEL SECURITY;
ALTER TABLE records_backup_20240318 ENABLE ROW LEVEL SECURITY;
ALTER TABLE "records-backup" ENABLE ROW LEVEL SECURITY;

-- listen_details is a definer view (bypasses RLS): read-only for clients
REVOKE ALL ON listen_details FROM anon, authenticated;
GRANT SELECT ON listen_details TO anon, authenticated;

-- log_listen (unused) let anyone insert a listen for any release id
REVOKE EXECUTE ON FUNCTION public.log_listen(integer, text) FROM PUBLIC, anon, authenticated;

-- NFC tap entry point: the only anonymous write. Logs a listen for a known
-- tag UID and returns its release id (NULL for unknown UIDs). Repeat taps of
-- the same record within 2 minutes don't create duplicate listens.
CREATE OR REPLACE FUNCTION public.log_nfc_listen(p_nfc_uid text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_release_id integer;
BEGIN
  SELECT release_id INTO v_release_id FROM public.nfc_tags WHERE nfc_uid = p_nfc_uid;
  IF v_release_id IS NULL THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.listens (release_id, source)
  SELECT v_release_id, 'nfc'
  WHERE NOT EXISTS (
    SELECT 1 FROM public.listens
    WHERE release_id = v_release_id AND listened_at > now() - interval '2 minutes'
  );

  RETURN v_release_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_nfc_listen(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_nfc_listen(text) TO anon, authenticated;

COMMIT;
