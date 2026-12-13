"use server";

import { NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { getGlobalInventoryThresholds } from "@/lib/helpers/inventory-ledger";

interface StatsPayload {
  productsCount: number;
  ordersCount: number;
  cancelledOrdersCount: number;
  cancelledByAdminCount: number;
  unreadNotificationsCount: number;
  totalRevenue: number;
  lowStockCount: number;
}

const STATS_TTL_MS = 15_000;
let cachedStats: { userId: string; expiresAt: number; data: StatsPayload } | null = null;
let inflightStats: { userId: string; promise: Promise<StatsPayload> } | null = null;

async function computeDashboardStats(userId: string): Promise<StatsPayload> {
  const adminSupabase = createAdminClient();
  const thresholds = await getGlobalInventoryThresholds(adminSupabase);

  const [
    { count: productsCount },
    { count: allOrdersCount },
    { count: cancelledOrdersCount },
    { count: cancelledByAdminCount },
    { count: unreadNotificationsCount },
    { data: deliveredOrdersData },
    { count: lowStockCount },
  ] = await Promise.all([
    adminSupabase.from("products").select("id", { count: "exact", head: true }),
    adminSupabase.from("orders").select("id", { count: "exact", head: true }),
    adminSupabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "canceled_request"),
    adminSupabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "cancelled"),
    adminSupabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("read_status", false),
    adminSupabase
      .from("orders")
      .select("total_price")
      .eq("status", "delivered")
      .limit(1000),
    adminSupabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .lt("stock", thresholds.lowStockThreshold)
      .gte("stock", 0),
  ]);

  const totalRevenue =
    deliveredOrdersData?.reduce(
      (sum, order) => sum + (order.total_price || 0),
      0,
    ) || 0;

  return {
    productsCount: productsCount || 0,
    ordersCount: allOrdersCount || 0,
    cancelledOrdersCount: cancelledOrdersCount || 0,
    cancelledByAdminCount: cancelledByAdminCount || 0,
    unreadNotificationsCount: unreadNotificationsCount || 0,
    totalRevenue,
    lowStockCount: lowStockCount || 0,
  };
}

export async function GET() {
  try {
    const auth = await requireAdminApiSession("dashboard");

    if (!auth.ok) {
      return auth.response;
    }

    const userId = auth.user.id;
    const now = Date.now();

    if (cachedStats && cachedStats.userId === userId && cachedStats.expiresAt > now) {
      return NextResponse.json(cachedStats.data);
    }

    if (inflightStats && inflightStats.userId === userId) {
      const data = await inflightStats.promise;
      return NextResponse.json(data);
    }

    const promise = computeDashboardStats(userId);
    inflightStats = { userId, promise };

    try {
      const data = await promise;
      cachedStats = { userId, expiresAt: Date.now() + STATS_TTL_MS, data };
      return NextResponse.json(data);
    } finally {
      if (inflightStats?.promise === promise) {
        inflightStats = null;
      }
    }
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 },
    );
  }
}