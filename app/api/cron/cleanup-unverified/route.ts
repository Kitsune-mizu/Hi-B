import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

const CRON_SECRET = process.env.NEXT_INTERNAL_CRON_SECRET;

function isValidCronSecret(provided: string | null): boolean {
  if (!CRON_SECRET || !provided) return false;
  const expectedBuf = Buffer.from(CRON_SECRET, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const bearerSecret = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;
    const provided =
      request.headers.get("x-cron-secret") || bearerSecret;

    if (!isValidCronSecret(provided)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return NextResponse.json(
        { success: false, error: "Admin client not initialized" },
        { status: 500 },
      );
    }

    const { data: listData, error: listErr } =
      await adminSupabase.auth.admin.listUsers();
    if (listErr) {
      return NextResponse.json(
        { success: false, error: "Failed to list users" },
        { status: 500 },
      );
    }

    const now = new Date();
    const threshold = new Date(now.getTime() - 5 * 60 * 1000);
    const removed: string[] = [];

    for (const u of listData.users) {
      if (u.email_confirmed_at) continue;
      const created = new Date(u.created_at);
      if (created > threshold) continue;

      const { data: profile } = await adminSupabase
        .from("users")
        .select("role")
        .eq("id", u.id)
        .single();

      if (profile?.role === "admin") continue;

      await adminSupabase.from("users").delete().eq("id", u.id);
      await adminSupabase.auth.admin.deleteUser(u.id);
      removed.push(u.email || u.id);
    }

    return NextResponse.json({ success: true, removed });
  } catch (error) {
    console.error("[cron/cleanup-unverified] error", error);
    return NextResponse.json(
      { success: false, error: "Unexpected error" },
      { status: 500 },
    );
  }
}
