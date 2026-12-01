import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readSupabaseEnv } from "@/lib/supabase/env";

let client: SupabaseClient | null | undefined;

export function getBrowserSupabase() {
  if (client !== undefined) return client;
  const env = readSupabaseEnv();
  client = env ? createBrowserClient(env.url, env.key) : null;
  return client;
}
