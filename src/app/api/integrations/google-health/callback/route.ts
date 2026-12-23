import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptSecret } from "@/lib/crypto";
import { getPublicEnv } from "@/lib/env";
import { exchangeCodeForTokens } from "@/modules/activity/google-health";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(`${baseUrl}/settings?gh=denied`);
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(`${baseUrl}/login`);
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get("gh_oauth_state")?.value;

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(`${baseUrl}/settings?gh=invalid_state`);
  }

  try {
    const redirectUri = `${baseUrl}/api/integrations/google-health/callback`;
    const tokens = await exchangeCodeForTokens({ code, redirectUri });

    const admin = createAdminClient();
    const payload: Record<string, unknown> = {
      user_id: user.id,
      provider: "google_health",
      access_token_enc: encryptSecret(tokens.access_token),
      expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      scopes: tokens.scope ?? "",
      status: "connected",
      last_error: "",
    };

    if (tokens.refresh_token) {
      payload.refresh_token_enc = encryptSecret(tokens.refresh_token);
    }

    const { error: dbErr } = await admin
      .from("external_connections")
      .upsert(payload, { onConflict: "user_id,provider" });

    if (dbErr) {
      return NextResponse.redirect(`${baseUrl}/settings?gh=db_error`);
    }

    const response = NextResponse.redirect(`${baseUrl}/settings?gh=connected`);
    response.cookies.delete("gh_oauth_state");
    return response;
  } catch {
    return NextResponse.redirect(`${baseUrl}/settings?gh=exchange_error`);
  }
}
