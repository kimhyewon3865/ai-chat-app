import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readSupabaseEnv } from "@/lib/supabase/env";

export async function GET(request: NextRequest) {
  const destination = request.nextUrl.clone();
  destination.pathname = "/";
  destination.search = "";

  const code = request.nextUrl.searchParams.get("code");
  const env = readSupabaseEnv();
  if (!code || !env) {
    destination.searchParams.set("auth", "error");
    return NextResponse.redirect(destination);
  }

  const response = NextResponse.redirect(destination);
  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    destination.searchParams.set("auth", "error");
    return NextResponse.redirect(destination);
  }
  return response;
}
