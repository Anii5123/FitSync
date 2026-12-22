import { describe, it, expect, afterEach } from "vitest";
import { getSmtpEnv, isSupabaseConfigured } from "@/lib/env";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("env helpers", () => {
  it("reports Supabase as unconfigured when env vars are missing", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("supports new NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_demo";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(isSupabaseConfigured()).toBe(true);
  });

  it("supports legacy NEXT_PUBLIC_SUPABASE_ANON_KEY", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://demo.supabase.co";
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    expect(isSupabaseConfigured()).toBe(true);
  });

  it("parses default Gmail SMTP settings cleanly", () => {
    process.env.SMTP_USER = "fitsync.test@gmail.com";
    process.env.SMTP_PASS = "abcd1234efgh5678";
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_SECURE;
    delete process.env.SMTP_FROM;

    const smtp = getSmtpEnv();
    expect(smtp.SMTP_HOST).toBe("smtp.gmail.com");
    expect(smtp.SMTP_PORT).toBe(465);
    expect(smtp.SMTP_SECURE).toBe(true);
    expect(smtp.SMTP_FROM).toBe("FitSync <fitsync.test@gmail.com>");
  });
});
