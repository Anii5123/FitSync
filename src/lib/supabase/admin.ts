import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, getSupabaseSecretKey } from "@/lib/env";

/**
 * Server-only Supabase client with elevated secret / service role access.
 * NEVER import this module into Client Components.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient() must only be called on the server.");
  }

  const secretKey = getSupabaseSecretKey();
  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is not configured.");
  }

  const { NEXT_PUBLIC_SUPABASE_URL } = getPublicEnv();

  return createClient(NEXT_PUBLIC_SUPABASE_URL, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
