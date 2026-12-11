import "server-only";

import { createClient } from "@supabase/supabase-js";

import { supabaseEnv } from "./config";

/**
 * Privileged Supabase client for trusted server code (Route Handlers).
 * Uses SUPABASE_SECRET_KEY — never import this module from client components.
 */
export function createSupabaseAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) throw new Error("SUPABASE_SECRET_KEY is not configured");

  return createClient(supabaseEnv().url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
