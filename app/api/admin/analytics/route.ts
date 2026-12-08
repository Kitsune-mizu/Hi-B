"use server";

import { NextRequest, NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";

type PresetType =
  | "today"
  | "last_7d"
  | "this_week"
  | "last_30d"
  | "this_month"
  | "last_90d"
  | "this_year"
  | "custom";

type Granularity = "hour" | "day" | "month";

const ALLOWED_PRESETS: PresetType[] = [
  "today",
  "last_7d",
  "this_week",
  "last_30d",
  "this_month",
  "last_90d",
  "this_year",
  "custom",
];

const MONTH_NAMES = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

function parseDateInput(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function resolveRange(preset: PresetType, fromParam: string | null, toParam: string | null) {
  const now = new Date();
  let start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  let granularity: Granularity = "day";
  let rangeLabel = "BULAN INI (MTD)";

  if (preset === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    granularity = "hour";
    rangeLabel = "HARI INI (24H)";
  } else if (preset === "last_7d") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "7 HARI TERAKHIR (7D)";
  } else if (preset === "this_week") {
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "MINGGU INI (WTD)";
  } else if (preset === "last_30d") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "30 HARI TERAKHIR (30D)";
  } else if (preset === "last_90d") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89, 0, 0, 0, 0);
    granularity = "day";
    rangeLabel = "90 HARI TERAKHIR (90D)";
  } else if (preset === "this_year") {
    start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    granularity = "month";
    rangeLabel = `TAHUN INI (${now.getFullYear()})`;
  } else if (preset === "custom") {
    const parsedFrom = parseDateInput(fromParam);
    const parsedTo = parseDateInput(toParam);
    if (parsedFrom && parsedTo) {
      const [first, second] = parsedFrom <= parsedTo ? [parsedFrom, parsedTo] : [parsedTo, parsedFrom];
      start = new Date(first.getFullYear(), first.getMonth(), first.getDate(), 0, 0, 0, 0);
      end = new Date(second.getFullYear(), second.getMonth(), second.getDate(), 23, 59, 59, 999);
      const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000));
      if (diffDays <= 2) granularity = "hour";
      else if (diffDays <= 95) granularity = "day";
      else granularity = "month";
      rangeLabel = `${first.toLocaleDateString("en-US", { month: "short", day: "2-digit" })} - ${second.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}`;
    }
  }

  const durationMs = Math.max(1, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs + 1);

  return { start, end, prevStart, prevEnd, granularity, rangeLabel };
}

function getBucketKey(date: Date, granularity: Granularity): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  if (granularity === "hour") {
    const h = String(date.getHours()).padStart(2, "0");
    return `${y}-${m}-${d}T${h}`;
  }
  if (granularity === "month") {
    return `${y}-${m}`;
  }
  return `${y}-${m}-${d}`;
}

function calcDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession();
    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;
    const { searchParams } = new URL(request.url);
    const rawPreset = searchParams.get("preset") as PresetType | null;
    const preset: PresetType =
      rawPreset && ALLOWED_PRESETS.includes(rawPreset)
        ? rawPreset
        : "last_30d";

    const { start, end, prevStart, granularity, rangeLabel } = resolveRange(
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