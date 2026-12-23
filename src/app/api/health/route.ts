import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isSmtpConfigured } from "@/modules/mailer";
import { isGeminiConfigured } from "@/modules/ai/gemini";
import { isGoogleHealthConfigured } from "@/modules/activity/google-health";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "fitsync",
    phase: "mvp-2",
    timestamp: new Date().toISOString(),
    config: {
      supabase: isSupabaseConfigured(),
      smtp: isSmtpConfigured(),
      ai: isGeminiConfigured(),
      googleHealth: isGoogleHealthConfigured(),
    },
  });
}
