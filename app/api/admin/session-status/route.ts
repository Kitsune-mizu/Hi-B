import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  // The proxy verifies that this admin's Supabase Auth session still exists.
  return NextResponse.json(
    { success: true },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    },
  );
}
