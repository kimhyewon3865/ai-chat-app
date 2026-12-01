import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { readSupabaseEnv } from "@/lib/supabase/env";

export async function readRequestUser() {
  const env = readSupabaseEnv();
  if (!env) return null;

  const cookieStore = await cookies();
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Streaming responses can no longer change cookies.
        }
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  return data.user;
}
