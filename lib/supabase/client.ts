import { createBrowserClient } from "@supabase/ssr";
import { getClientSupabaseConfig } from "@/lib/env/client";

export function createClient() {
  const config = getClientSupabaseConfig();

  return createBrowserClient(
    config.url,
    config.anonKey
  );
}