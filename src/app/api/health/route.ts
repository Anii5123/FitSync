import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isSmtpConfigured } from "@/modules/mailer";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "fitsync",
    phase: "1.1",
    timestamp: new Date().toISOString(),
    config: {
      supabase: isSupabaseConfigured(),
      smtp: isSmtpConfigured(),
    },
  });
}
