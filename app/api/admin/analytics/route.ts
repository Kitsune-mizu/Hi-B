"use server";

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (userError || userData?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Fetch analytics data with optimized queries - limit to last 90 days for better performance
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const [
      { data: ordersData },
      { data: productsData },
      { data: revenueData },
      { data: cancelledOrdersData },
      { data: customersData },
    ] = await Promise.all([
      // Daily orders count - last 90 days only
      supabase
        .from("orders")
        .select("created_at")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
      // Top products - already optimized with limit
      supabase
        .from("order_items")
        .select("product_id, quantity, products(name)")
        .order("quantity", { ascending: false })
        .limit(10),
      // Daily revenue - last 90 days only
      supabase
        .from("orders")
        .select("total_price, created_at")
        .eq("status", "delivered")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
      // Daily canceled orders - last 90 days only
      supabase
        .from("orders")
        .select("created_at")
        .eq("status", "cancelled")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
      // Customer growth - last 90 days only
      supabase
        .from("users")
        .select("created_at")
        .neq("role", "admin")
        .gte("created_at", ninetyDaysAgo.toISOString())
        .order("created_at", { ascending: true }),
    ]);

    // Process orders data
    const ordersByDate: Record<string, number> = {};
    ordersData?.forEach((order: any) => {
      const date = new Date(order.created_at).toLocaleDateString("en-US");
      ordersByDate[date] = (ordersByDate[date] || 0) + 1;
    });

    const ordersChartData = Object.entries(ordersByDate).map(
      ([date, count]) => ({
        date,
        orders: count,
      }),
    );

    // Process revenue data
    const revenueByDate: Record<string, number> = {};
    revenueData?.forEach((order: any) => {
      const date = new Date(order.created_at).toLocaleDateString("en-US");
      revenueByDate[date] =
        (revenueByDate[date] || 0) + (order.total_price || 0);
    });

    const revenueChartData = Object.entries(revenueByDate).map(
      ([date, revenue]) => ({
        date,
        revenue,
      }),
    );

    // Process products data
    const topProductsData =
      productsData?.map((item: any) => ({
        name: item.products?.name || "Unknown",
        sales: item.quantity,
      })) || [];

    // Process customers data
    const customersByDate: Record<string, number> = {};
    customersData?.forEach((customer: any) => {
      const date = new Date(customer.created_at).toLocaleDateString("en-US");
      customersByDate[date] = (customersByDate[date] || 0) + 1;
    });

    const customersChartData = Object.entries(customersByDate).map(
      ([date, count]) => ({
        date,
        customers: count,
      }),
    );

    const cancelledByDate: Record<string, number> = {};
    cancelledOrdersData?.forEach((order: any) => {
      const date = new Date(order.created_at).toLocaleDateString("en-US");
      cancelledByDate[date] = (cancelledByDate[date] || 0) + 1;
    });

    const cancelledOrdersChartData = Object.entries(cancelledByDate).map(
      ([date, count]) => ({
        date,
        cancelled: count,
      }),
    );

    return NextResponse.json({
      ordersChartData: ordersChartData.slice(-30),
      revenueChartData: revenueChartData.slice(-30),
      cancelledOrdersChartData: cancelledOrdersChartData.slice(-30),
      topProductsData,
      customersChartData: customersChartData.slice(-30),
      totalOrders: ordersData?.length || 0,
      totalRevenue:
        revenueData?.reduce(
          (sum: number, order: any) => sum + (order.total_price || 0),
          0,
        ) || 0,
      totalCustomers: customersData?.length || 0,
      totalCancelledOrders: cancelledOrdersData?.length || 0,
    });
  } catch (error) {
    console.error("Analytics error:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 },
    );
  }
}
