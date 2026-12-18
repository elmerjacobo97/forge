export interface Env {
  MCP_OBJECT: DurableObjectNamespace;
  OAUTH_KV: KVNamespace;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  ALLOWED_GITHUB_LOGIN: string;
  /** Optional legacy fallback for clients authorized before Supabase OAuth. */
  FORGE_REFRESH_TOKEN?: string;
}
