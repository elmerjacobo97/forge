"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { loginSchema } from "@/features/auth/schemas/auth-schema";
import { safeRedirectPath } from "@/features/auth/oauth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionResult = { ok: true } | { ok: false; message: string };

const oauthCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 600,
};

export async function signInWithGitHubAction(redirectTo?: string): Promise<AuthActionResult> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) return { ok: false, message: "GitHub sign-in is not configured." };

  let callbackUrl: string;
  try {
    callbackUrl = new URL("/api/auth/callback", appUrl).toString();
  } catch {
    return { ok: false, message: "GitHub sign-in is not configured." };
  }

  const supabase = await createSupabaseServerClient();
  let result;
  try {
    result = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: {
        redirectTo: callbackUrl,
        skipBrowserRedirect: true,
      },
    });
  } catch {
    return { ok: false, message: "Unable to start GitHub sign-in. Please try again." };
  }

  const { data, error } = result;
  if (error || !data.url) {
    return { ok: false, message: "Unable to start GitHub sign-in. Please try again." };
  }

  const cookieStore = await cookies();
  cookieStore.set("forge_oauth_redirect", safeRedirectPath(redirectTo), oauthCookieOptions);

  redirect(data.url);
}

export async function signInAction(input: unknown, redirectTo?: string): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a valid email and password." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, message: error.message };

  redirect(safeRedirectPath(redirectTo));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
