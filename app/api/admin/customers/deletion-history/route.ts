import { NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";

const MAX_HISTORY_LIMIT = 50;

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdminApiSession("customers");
    if (!auth.ok) {
      return auth.response;
    }

    const admin = createAdminClient();
    const url = new URL(request.url);
    const rawSearch = url.searchParams.get("search") || "";
    const safeSearch = rawSearch
      .trim()
      .toLowerCase()
      .slice(0, 120);
    const parsedLimit = parseInt(url.searchParams.get("limit") || "20", 10);
    const parsedOffset = parseInt(url.searchParams.get("offset") || "0", 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), MAX_HISTORY_LIMIT)
      : 20;
    const offset = Number.isFinite(parsedOffset)
      ? Math.max(parsedOffset, 0)
      : 0;

    let query = admin
      .from("customer_account_deletion_audit")
      .select(
        "id, deleted_user_id, email, status, initiated_by, requested_at, deleted_at",
        { count: "exact" },
      );

    if (safeSearch) {
      query = query.ilike(
        "normalized_email",
        `%${escapeIlike(safeSearch)}%`,
      );
    }

    const { data, count, error } = await query
      .order("requested_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    return NextResponse.json(
      {
        history: data || [],
        total: count ?? 0,
        limit,
        offset,
      },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error(
      "Customer deletion history fetch failed:",
      error instanceof Error ? error.name : "unknown",
    );
    return NextResponse.json(
      { error: "Failed to fetch customer deletion history" },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
