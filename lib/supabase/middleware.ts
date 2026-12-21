import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { staffContextFromClaims } from "@/lib/ops/claims";
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from "./keys";

function copySession(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = from.headers.get(header);
    if (value) to.headers.set(header, value);
  }
  return to;
}

export async function updateOpsSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const path = request.nextUrl.pathname;

  const isVoiceDevicePost = path === "/api/ops/voice" && request.method === "POST";
  const isLogin = path === "/ops/login";

  if (!isSupabaseConfigured()) {
    if (path.startsWith("/api/ops")) {
      if (isVoiceDevicePost) return supabaseResponse;
      return NextResponse.json(
        {
          error:
            "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        },
        { status: 503 }
      );
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(getSupabaseUrl(), getSupabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        Object.entries(headers).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value)
        );
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const claims = (data?.claims ?? null) as Record<string, unknown> | null;
  const staff = staffContextFromClaims(claims);

  if (isVoiceDevicePost) {
    return supabaseResponse;
  }

  if (path.startsWith("/api/ops")) {
    if (!staff) {
      return copySession(
        supabaseResponse,
        NextResponse.json({ error: "Staff sign-in required." }, { status: 401 })
      );
    }
    return supabaseResponse;
  }

  if (isLogin) {
    if (staff) {
      const url = request.nextUrl.clone();
      url.pathname = "/ops";
      return copySession(supabaseResponse, NextResponse.redirect(url));
    }
    return supabaseResponse;
  }

  if (path.startsWith("/ops") && !staff) {
    const url = request.nextUrl.clone();
    url.pathname = "/ops/login";
    url.searchParams.set("next", path);
    return copySession(supabaseResponse, NextResponse.redirect(url));
  }

  return supabaseResponse;
}
