import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { reconcilePendingStripePayments } from "@/lib/payments/reconciliation";

export const dynamic = "force-dynamic";

function isValidCronAuthorization(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = request.headers.get("authorization") || "";
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) return false;

  const token = authHeader.slice(prefix.length).trim();
  const tokenBuf = Buffer.from(token, "utf8");
  const secretBuf = Buffer.from(secret, "utf8");

  return (
    tokenBuf.length === secretBuf.length &&
    timingSafeEqual(tokenBuf, secretBuf)
  );
}

async function handleReconcile(request: NextRequest) {
  if (!process.env.CRON_SECRET?.trim()) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured" },
      { status: 503 },
    );
  }

  if (!isValidCronAuthorization(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const adminSupabase = createAdminClient();
    const summary = await reconcilePendingStripePayments(adminSupabase, { limit: 25 });
    return NextResponse.json({
      success: true,
      summary,
      executedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[CRON RECONCILE PAYMENTS] Error:", error);
    return NextResponse.json(
      { error: "Payment reconciliation failed" },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  return handleReconcile(request);
}

export async function POST(request: NextRequest) {
  return handleReconcile(request);
}
