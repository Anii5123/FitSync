import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getPublicEnv } from "@/lib/env";
import {
  buildGoogleHealthAuthUrl,
  isGoogleHealthConfigured,
} from "@/modules/activity/google-health";
import { isEncryptionKeyConfigured } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

  if (!user) {
    return NextResponse.redirect(`${baseUrl}/login`);
  }

  if (!isGoogleHealthConfigured() || !isEncryptionKeyConfigured()) {
    return NextResponse.redirect(`${baseUrl}/settings?gh=not_configured`);
  }

  const state = randomBytes(24).toString("base64url");
  const redirectUri = `${baseUrl}/api/integrations/google-health/callback`;
  const authUrl = buildGoogleHealthAuthUrl({ state, redirectUri });

  const response = NextResponse.redirect(authUrl);
  response.cookies.set("gh_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return response;
}
