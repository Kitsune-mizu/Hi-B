import { createBrowserClient } from "@supabase/ssr";
import { getClientSupabaseConfig } from "@/lib/env/client";

export function createClient() {
  const config = getClientSupabaseConfig();

  return createBrowserClient(
    config.url,
    config.anonKey,
    {
      auth: {
        // Supabase Auth passkey APIs are experimental and require explicit opt-in.
        experimental: { passkey: true },
      },
    },
  );
}
