import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { resolveStepWrite, type ActivitySource } from "./adapter";
import { fetchDailyStepsRollUp, refreshGoogleAccessToken } from "./google-health";
import { refreshDailySummary } from "@/modules/habits/summary";

export interface SyncUserResult {
  ok: boolean;
  status: "synced" | "no_data" | "manual_override_preserved" | "not_connected" | "error";
  steps?: number;
  message: string;
}

export async function syncUserGoogleHealthSteps(userId: string): Promise<SyncUserResult> {
  const admin = createAdminClient();

  const { data: conn, error: connErr } = await admin
    .from("external_connections")
    .select("id, access_token_enc, refresh_token_enc, expires_at, status")
    .eq("user_id", userId)
    .eq("provider", "google_health")
    .maybeSingle();

  if (connErr) {
    return {
      ok: false,
      status: "error",
      message: connErr.message.includes("external_connections")
        ? "Run supabase/migrations/0014_phase_2_1_external_connections.sql in Supabase first."
        : connErr.message,
    };
  }

  if (!conn || conn.status === "disconnected" || (!conn.access_token_enc && !conn.refresh_token_enc)) {
    return { ok: false, status: "not_connected", message: "Google Health is not connected." };
  }

  try {
    let accessToken = conn.access_token_enc ? decryptSecret(conn.access_token_enc) : "";
    const expiresAtMs = conn.expires_at ? new Date(conn.expires_at).getTime() : 0;

    // Refresh if expired or within 2 minutes of expiring
    if (!accessToken || Date.now() >= expiresAtMs - 120_000) {
      if (!conn.refresh_token_enc) {
        throw new Error("Missing refresh token. Please reconnect Google Health.");
      }
      const refreshToken = decryptSecret(conn.refresh_token_enc);
      const refreshed = await refreshGoogleAccessToken(refreshToken);
      accessToken = refreshed.access_token;

      await admin
        .from("external_connections")
        .update({
          access_token_enc: encryptSecret(refreshed.access_token),
          expires_at: new Date(Date.now() + refreshed.expires_in * 1000).toISOString(),
          status: "connected",
          last_error: "",
        })
        .eq("id", conn.id);
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("timezone")
      .eq("id", userId)
      .maybeSingle();

    const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
    const localDate = getLocalDateString(new Date(), timezone);

    const steps = await fetchDailyStepsRollUp({
      accessToken,
      localDate,
      timezone,
    });

    const syncedAt = new Date().toISOString();

    if (steps === null) {
      await admin
        .from("external_connections")
        .update({ last_synced_at: syncedAt, last_error: "", status: "connected" })
        .eq("id", conn.id);

      return {
        ok: true,
        status: "no_data",
        message: "No Google Health cloud step samples found for today. Manual entry stays active.",
      };
    }

    const { data: existing } = await admin
      .from("activity_logs")
      .select("steps, source, is_manual_override")
      .eq("user_id", userId)
      .eq("local_date", localDate)
      .maybeSingle();

    const decision = resolveStepWrite({
      incomingSteps: steps,
      incomingSource: "google_health",
      existing: existing
        ? {
            steps: Number(existing.steps),
            source: existing.source as ActivitySource,
            is_manual_override: Boolean(existing.is_manual_override),
          }
        : null,
    });

    await admin
      .from("external_connections")
      .update({ last_synced_at: syncedAt, last_error: "", status: "connected" })
      .eq("id", conn.id);

    if (!decision.shouldWrite) {
      return {
        ok: true,
        status: "manual_override_preserved",
        steps: decision.steps,
        message: `Kept your manual entry (${decision.steps.toLocaleString("en-IN")} steps).`,
      };
    }

    await admin.from("activity_logs").upsert(
      {
        user_id: userId,
        local_date: localDate,
        steps: decision.steps,
        distance_m: decision.distance_m,
        active_minutes: decision.active_minutes,
        source: decision.source,
        is_manual_override: decision.is_manual_override,
        synced_at: syncedAt,
      },
      { onConflict: "user_id,local_date" }
    );

    await refreshDailySummary(admin, userId, localDate);

    return {
      ok: true,
      status: "synced",
      steps: decision.steps,
      message: `Synced ${decision.steps.toLocaleString("en-IN")} steps from Google Health.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 240) : "Google Health sync failed.";
    await admin
      .from("external_connections")
      .update({ status: "error", last_error: msg })
      .eq("id", conn.id);

    return { ok: false, status: "error", message: msg };
  }
}
