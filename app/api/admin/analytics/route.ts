"use server";

import { NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";

export async function GET() {
  try {
    const auth = await requireAdminApiSession();

    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setHours(0, 0, 0, 0);
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 89);

    const [
      { data: ordersData },
      { data: orderItemsData },
      { data: revenueData },
      { data: cancelledOrdersData },
      { data: customersData },
    ] = await Promise.all([
      supabase
        .from("orders")
        .select("created_at")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
      supabase
        .from("order_items")
        .select("product_id, quantity, products(name)")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .limit(500),
      supabase
        .from("orders")
        .select("total_price, created_at")
        .eq("status", "delivered")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
      supabase
        .from("orders")
        .select("created_at")
        .eq("status", "cancelled")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
      supabase
        .from("users")
        .select("created_at")
        .neq("role", "admin")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
    ]);

    const toDateKey = (iso: string) => {
      const d = new Date(iso);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };

    const ordersByKey: Record<string, number> = {};
    ordersData?.forEach((order: { created_at: string }) => {
      const key = toDateKey(order.created_at);
      ordersByKey[key] = (ordersByKey[key] || 0) + 1;
    });

    const revenueByKey: Record<string, number> = {};
    revenueData?.forEach((order: { created_at: string; total_price: number | null }) => {
      const key = toDateKey(order.created_at);
      revenueByKey[key] = (revenueByKey[key] || 0) + (Number(order.total_price) || 0);
    });

    const cancelledByKey: Record<string, number> = {};
    cancelledOrdersData?.forEach((order: { created_at: string }) => {
      const key = toDateKey(order.created_at);
      cancelledByKey[key] = (cancelledByKey[key] || 0) + 1;
    });

    const customersByKey: Record<string, number> = {};
    customersData?.forEach((customer: { created_at: string }) => {
      const key = toDateKey(customer.created_at);
      customersByKey[key] = (customersByKey[key] || 0) + 1;
    });

    // Bangun timeline kontinu 90 hari terakhir
    const timeline: Array<{
      isoDate: string;
      date: string;
      orders: number;
      revenue: number;
      cancelled: number;
      customers: number;
    }> = [];

    for (let i = 0; i < 90; i++) {
      const d = new Date(ninetyDaysAgo);
      d.setDate(ninetyDaysAgo.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });

      timeline.push({
        isoDate: key,
        date: label,
        orders: ordersByKey[key] || 0,
        revenue: revenueByKey[key] || 0,
        cancelled: cancelledByKey[key] || 0,
        customers: customersByKey[key] || 0,
      });
    }

    // Agregasi Top Products berdasarkan product_id
    const productSalesMap = new Map<string, { name: string; sales: number }>();
    orderItemsData?.forEach((item: any) => {
      const pid = String(item.product_id || item.products?.name || "unknown");
      const name = item.products?.name || "Unknown Product";
      const qty = Number(item.quantity) || 0;
      const existing = productSalesMap.get(pid);
      if (existing) {
        existing.sales += qty;
      } else {
        productSalesMap.set(pid, { name, sales: qty });
      }
    });

    const topProductsData = Array.from(productSalesMap.values())
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 6);

    const totalOrders = ordersData?.length || 0;
    const deliveredOrdersCount = revenueData?.length || 0;
    const totalRevenue =
      revenueData?.reduce(
        (sum: number, order: { total_price: number | null }) =>
          sum + (Number(order.total_price) || 0),
        0,
      ) || 0;
    const totalCustomers = customersData?.length || 0;
    const totalCancelledOrders = cancelledOrdersData?.length || 0;

    return NextResponse.json({
      timeline,
      ordersChartData: timeline.slice(-30).map(({ date, orders }) => ({ date, orders })),
      revenueChartData: timeline.slice(-30).map(({ date, revenue }) => ({ date, revenue })),
      cancelledOrdersChartData: timeline.slice(-30).map(({ date, cancelled }) => ({ date, cancelled })),
      customersChartData: timeline.slice(-30).map(({ date, customers }) => ({ date, customers })),
      topProductsData,
      totalOrders,
      deliveredOrdersCount,
      totalRevenue,
      totalCustomers,
      totalCancelledOrders,
    });
  } catch (error) {
    console.error("Analytics error:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 },
    );
  }
}