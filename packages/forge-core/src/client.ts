import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ForgeConfig } from "./types.js";

export function createForgeClient(config: ForgeConfig, accessToken?: string): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(accessToken ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } } : {}),
  });
}
