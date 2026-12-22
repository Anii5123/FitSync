import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

/**
 * Request-scoped cached auth lookup.
 * Deduplicates supabase.auth.getUser() across (app)/layout.tsx and page.tsx
 * so each navigation makes at most one Auth round-trip inside the Server render.
 */
export const getCurrentUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
});
