import { createClient } from "@supabase/supabase-js";
import { getServerSupabaseConfig } from "@/lib/env/server";

// ⚠️ HANYA untuk server-side admin operations
// JANGAN pernah digunakan di client components
export function createAdminClient() {
  const config = getServerSupabaseConfig();
  
  return createClient(
    config.url,
    config.serviceRoleKey, // ✅ Ini yang bypass RLS
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
