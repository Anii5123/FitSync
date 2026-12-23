import { shiftDateString } from "@/modules/reports/aggregate";

export const GOOGLE_HEALTH_SCOPE =
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly";

export function isGoogleHealthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function buildGoogleHealthAuthUrl(params: {
  state: string;
  redirectUri: string;
}): string {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error("GOOGLE_CLIENT_ID is not configured.");
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_HEALTH_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", params.state);
  return url.toString();
}

export interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
}

export async function exchangeCodeForTokens(params: {
  code: string;
  redirectUri: string;
}): Promise<GoogleTokenResponse> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google token exchange failed (${res.status}): ${text.slice(0, 140)}`);
  }

  return (await res.json()) as GoogleTokenResponse;
}

export async function refreshGoogleAccessToken(refreshToken: string): Promise<GoogleTokenResponse> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google token refresh failed (${res.status}): ${text.slice(0, 140)}`);
  }

  return (await res.json()) as GoogleTokenResponse;
}

/**
 * Queries Google Health API v4 dailyRollUp for total steps on a single local date.
 * Returns null if the user has no cloud step samples synced for that date.
 */
export async function fetchDailyStepsRollUp(params: {
  accessToken: string;
  localDate: string; // YYYY-MM-DD
  timezone: string;
}): Promise<number | null> {
  const [y, m, d] = params.localDate.split("-").map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return null;
  const nextDate = shiftDateString(params.localDate, 1);
  const [ny, nm, nd] = nextDate.split("-").map((n) => Number.parseInt(n, 10));

  const url =
    "https://health.googleapis.com/v4/users/me/dataTypes/steps/dataPoints:dailyRollUp";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        range: {
          start: { date: { year: y, month: m, day: d } },
          end: { date: { year: ny, month: nm, day: nd } },
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Google Health v4 error (${res.status}): ${errText.slice(0, 140)}`);
    }

    const payload = (await res.json()) as {
      rollupDataPoints?: Array<{
        steps?: { countSum?: string | number };
        count?: { sum?: string | number };
      }>;
    };

    const points = payload.rollupDataPoints ?? [];
    if (points.length === 0) return null;

    let total = 0;
    for (const pt of points) {
      const raw = pt.steps?.countSum ?? pt.count?.sum ?? 0;
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) total += n;
    }

    return total > 0 ? Math.round(total) : null;
  } finally {
    clearTimeout(timer);
  }
}
