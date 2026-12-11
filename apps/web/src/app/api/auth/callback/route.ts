import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/features/auth/oauth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function loginErrorResponse(requestUrl: string, error: string): NextResponse {
  const response = NextResponse.redirect(new URL(`/login?error=${error}`, requestUrl));
  response.cookies.delete("forge_oauth_redirect");
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) return loginErrorResponse(request.url, "github_cancelled");
  if (!code) return loginErrorResponse(request.url, "oauth_failed");

  const redirectPath = safeRedirectPath(request.cookies.get("forge_oauth_redirect")?.value);
  const successResponse = NextResponse.redirect(new URL(redirectPath, request.url));
  const supabase = await createSupabaseServerClient();

  let exchangeResult;
  try {
    exchangeResult = await supabase.auth.exchangeCodeForSession(code);
  } catch {
    return loginErrorResponse(request.url, "oauth_failed");
  }

  const { data, error } = exchangeResult;
  const user = data?.user;
  if (error || !user) return loginErrorResponse(request.url, "oauth_failed");
  if (typeof user.email !== "string" || !user.email.trim() || !user.email_confirmed_at) {
    await supabase.auth.signOut({ scope: "local" });
    return loginErrorResponse(request.url, "github_email_unverified");
  }

  successResponse.cookies.delete("forge_oauth_redirect");
  return successResponse;
}
