import { NextRequest, NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import {
  ALLOWED_ANALYTICS_PRESETS,
  calcDeltaPct,
  getBucketKey,
  resolveAnalyticsDateRange,
  type PresetType,
} from "@/lib/analytics/date-range";

const MONTH_NAMES = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession("analytics");
    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;
    const { searchParams } = new URL(request.url);
    const rawPreset = searchParams.get("preset") as PresetType | null;
    const preset: PresetType =
      rawPreset && ALLOWED_ANALYTICS_PRESETS.includes(rawPreset)
        ? rawPreset
        : "last_30d";

    const { start, end, prevStart, granularity, rangeLabel } =
      resolveAnalyticsDateRange(
        preset,
        searchParams.get("from"),
        searchParams.get("to"),
      );

    const startIso = start.toISOString();
    const endIso = end.toISOString();
    const prevStartIso = prevStart.toISOString();

    const [
      { data: allOrdersWindow },
      { data: orderItemsData },
      { data: customersWindow },
    ] = await Promise.all([
      supabase
        .from("orders")
        .select("total_price, status, created_at")
        .gte("created_at", prevStartIso)
        .lte("created_at", endIso)
        .order("created_at", { ascending: true }),
      supabase
        .from("order_items")
        .select("product_id, quantity, products(name, price)")
        .gte("created_at", startIso)
        .lte("created_at", endIso)
        .limit(1000),
      supabase
        .from("users")
        .select("created_at")
        .neq("role", "admin")
        .gte("created_at", prevStartIso)
        .lte("created_at", endIso)
        .order("created_at", { ascending: true }),
    ]);

    const currentOrders = (allOrdersWindow || []).filter((o: any) => o.created_at >= startIso);
    const prevOrders = (allOrdersWindow || []).filter((o: any) => o.created_at < startIso);

    const currentCustomers = (customersWindow || []).filter((c: any) => c.created_at >= startIso);
    const prevCustomers = (customersWindow || []).filter((c: any) => c.created_at < startIso);

    const ordersMap: Record<string, number> = {};
    const revenueMap: Record<string, number> = {};
    const cancelledMap: Record<string, number> = {};
    const customersMap: Record<string, number> = {};
    const statusBreakdown: Record<string, number> = {
      pending: 0,
      processing: 0,
      confirmed: 0,
      preparing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };

    currentOrders.forEach((order: any) => {
      const d = new Date(order.created_at);
      const key = getBucketKey(d, granularity);
      ordersMap[key] = (ordersMap[key] || 0) + 1;

      const st = String(order.status || "pending");
      statusBreakdown[st] = (statusBreakdown[st] || 0) + 1;

      if (st === "delivered") {
        revenueMap[key] = (revenueMap[key] || 0) + (Number(order.total_price) || 0);
      }
      if (st === "cancelled") {
        cancelledMap[key] = (cancelledMap[key] || 0) + 1;
      }
    });

    currentCustomers.forEach((customer: any) => {
      const d = new Date(customer.created_at);
      const key = getBucketKey(d, granularity);
      customersMap[key] = (customersMap[key] || 0) + 1;
    });

    const timeline: Array<{
      bucketKey: string;
      label: string;
      fullLabel: string;
      orders: number;
      revenue: number;
      cancelled: number;
      customers: number;
    }> = [];

    if (granularity === "hour") {
      const cursor = new Date(start);
      cursor.setMinutes(0, 0, 0);
      while (cursor <= end) {
        const key = getBucketKey(cursor, "hour");
        const hourStr = `${String(cursor.getHours()).padStart(2, "0")}:00`;
        const dayPrefix = cursor.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
        timeline.push({
          bucketKey: key,
          label: hourStr,
          fullLabel: `${dayPrefix} ${hourStr}`,
          orders: ordersMap[key] || 0,
          revenue: revenueMap[key] || 0,
          cancelled: cancelledMap[key] || 0,
          customers: customersMap[key] || 0,
        });
        cursor.setHours(cursor.getHours() + 1);
      }
    } else if (granularity === "month") {
      const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
      const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);
      while (cursor <= endMonth) {
        const key = getBucketKey(cursor, "month");
        const mLabel = `${MONTH_NAMES[cursor.getMonth()]} ${String(cursor.getFullYear()).slice(-2)}`;
        const fullM = `${MONTH_NAMES[cursor.getMonth()]} ${cursor.getFullYear()}`;
        timeline.push({
          bucketKey: key,
          label: mLabel,
          fullLabel: fullM,
          orders: ordersMap[key] || 0,
          revenue: revenueMap[key] || 0,
          cancelled: cancelledMap[key] || 0,
          customers: customersMap[key] || 0,
        });
        cursor.setMonth(cursor.getMonth() + 1);
      }
    } else {
      const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
      while (cursor <= endDay) {
        const key = getBucketKey(cursor, "day");
        const dLabel = cursor.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
        const fullD = cursor.toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric",
        });
        timeline.push({
          bucketKey: key,
          label: dLabel,
          fullLabel: fullD,
          orders: ordersMap[key] || 0,
          revenue: revenueMap[key] || 0,
          cancelled: cancelledMap[key] || 0,
          customers: customersMap[key] || 0,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    const productMap = new Map<string, { name: string; sales: number; revenue: number }>();
    (orderItemsData || []).forEach((item: any) => {
      const pid = String(item.product_id || item.products?.name || "unknown");
      const name = item.products?.name || "Unknown Product";
      const qty = Number(item.quantity) || 0;
      const unitPrice = Number(item.products?.price) || 0;
      const existing = productMap.get(pid);
      if (existing) {
        existing.sales += qty;
        existing.revenue += qty * unitPrice;
      } else {
        productMap.set(pid, { name, sales: qty, revenue: qty * unitPrice });
      }
    });

    const topProductsData = Array.from(productMap.values())
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 6);

    const totalOrders = currentOrders.length;
    const prevTotalOrders = prevOrders.length;

    const deliveredOrders = currentOrders.filter((o: any) => o.status === "delivered");
    const prevDeliveredOrders = prevOrders.filter((o: any) => o.status === "delivered");

    const totalRevenue = deliveredOrders.reduce(
      (sum: number, o: any) => sum + (Number(o.total_price) || 0),
      0,
    );
    const prevTotalRevenue = prevDeliveredOrders.reduce(
      (sum: number, o: any) => sum + (Number(o.total_price) || 0),
      0,
    );

    const totalCustomers = currentCustomers.length;
    const prevTotalCustomers = prevCustomers.length;

    const totalCancelledOrders = currentOrders.filter((o: any) => o.status === "cancelled").length;
    const prevTotalCancelledOrders = prevOrders.filter((o: any) => o.status === "cancelled").length;

    return NextResponse.json({
      preset,
      granularity,
      rangeLabel,
      timeline,
      topProductsData,
      statusBreakdown,
      totalOrders,
      deliveredOrdersCount: deliveredOrders.length,
      totalRevenue,
      totalCustomers,
      totalCancelledOrders,
      deltas: {
        orders: calcDeltaPct(totalOrders, prevTotalOrders),
        revenue: calcDeltaPct(totalRevenue, prevTotalRevenue),
        customers: calcDeltaPct(totalCustomers, prevTotalCustomers),
        cancelled: calcDeltaPct(totalCancelledOrders, prevTotalCancelledOrders),
      },
    });
  } catch (error) {
    console.error("Analytics error:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 },
    );
  }
}