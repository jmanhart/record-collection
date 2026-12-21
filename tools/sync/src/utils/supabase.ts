import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

// Service-role client: RLS allows writes only for the site owner's session,
// so every sync write goes through this (bypasses RLS).
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY
);

export const STORAGE_BUCKET = "record-images";
export const COVERS_PATH = "covers";
export const SUPABASE_STORAGE_URL = `${env.SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${COVERS_PATH}/`;
