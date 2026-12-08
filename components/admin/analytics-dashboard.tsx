"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import {
  AreaChart,
  Area,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminCornerTicks, AdminPageHeader } from "@/components/admin/admin-page-header";
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Users,
  XCircle,
  Package,
  RefreshCw,
  Activity,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

const HUD_TOOLTIP_STYLE = {
  borderRadius: "8px",
  border: "1px solid #cbd5e1",
  borderTop: "3px solid #E10600",
  backgroundColor: "rgba(255, 255, 255, 0.98)",
  boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.14)",
  fontFamily: "monospace",
  fontSize: "11px",
  fontWeight: 700,
};

type TimeRange = 7 | 30 | 90;
type CohortFilter = "all" | "customers" | "cancelled";

interface TimelinePoint {
  isoDate: string;
  date: string;
  orders: number;
  revenue: number;
  cancelled: number;
  customers: number;
}

interface AnalyticsData {
  timeline?: TimelinePoint[];
  ordersChartData: Array<{ date: string; orders: number }>;
  revenueChartData: Array<{ date: string; revenue: number }>;
  cancelledOrdersChartData: Array<{ date: string; cancelled: number }>;
  topProductsData: Array<{ name: string; sales: number }>;
  customersChartData: Array<{ date: string; customers: number }>;
  totalOrders: number;
  deliveredOrdersCount?: number;
  totalRevenue: number;
  totalCustomers: number;
  totalCancelledOrders: number;
}

export function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<TimeRange>(30);
  const [cohortFilter, setCohortFilter] = useState<CohortFilter>("all");

  const fetchAnalytics = useCallback(async (manual = false) => {
    try {
      if (manual) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);

      const response = await fetch("/api/admin/analytics");
      if (!response.ok) throw new Error("Failed to fetch analytics");
      const data = await response.json();
      setAnalytics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAnalytics(false);
  }, [fetchAnalytics]);

  const activeTimeline = useMemo<TimelinePoint[]>(() => {
    if (!analytics) return [];
    if (analytics.timeline && analytics.timeline.length > 0) {
      return analytics.timeline.slice(-range);
    }
    return analytics.ordersChartData.map((pt, idx) => ({
      isoDate: pt.date,
      date: pt.date,
      orders: pt.orders,
      revenue: analytics.revenueChartData[idx]?.revenue || 0,
      cancelled: analytics.cancelledOrdersChartData[idx]?.cancelled || 0,
      customers: analytics.customersChartData[idx]?.customers || 0,
    }));
  }, [analytics, range]);

  const windowStats = useMemo(() => {
    const windowOrders = activeTimeline.reduce((acc, d) => acc + d.orders, 0);
    const windowRevenue = activeTimeline.reduce((acc, d) => acc + d.revenue, 0);
    const windowCustomers = activeTimeline.reduce((acc, d) => acc + d.customers, 0);
    const windowCancelled = activeTimeline.reduce((acc, d) => acc + d.cancelled, 0);
    const peakRevenue = activeTimeline.reduce((max, d) => Math.max(max, d.revenue), 0);
    const peakOrders = activeTimeline.reduce((max, d) => Math.max(max, d.orders), 0);

    const deliveredCount = analytics?.deliveredOrdersCount || analytics?.totalOrders || 0;
    const avgOrderValue =
      deliveredCount > 0 ? Math.round((analytics?.totalRevenue || 0) / deliveredCount) : 0;
    const cancelRate =
      (analytics?.totalOrders || 0) > 0
        ? (((analytics?.totalCancelledOrders || 0) / (analytics?.totalOrders || 1)) * 100).toFixed(1)
        : "0.0";

    return {
      windowOrders,
      windowRevenue,
      windowCustomers,
      windowCancelled,
      peakRevenue,
      peakOrders,
      avgOrderValue,
      cancelRate,
    };
  }, [activeTimeline, analytics]);

  const maxProductSales = useMemo(() => {
    if (!analytics?.topProductsData?.length) return 1;
    return Math.max(...analytics.topProductsData.map((p) => p.sales), 1);
  }, [analytics]);

  const tickInterval = range === 7 ? 0 : range === 30 ? 4 : 13;

  const formatAxisDate = (iso: string) => {
    const parts = iso.split("-");
    if (parts.length !== 3) return iso;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
  };

  if (error) {
    return (
      <div className="p-6 lg:p-8">
        <div className="p-4 bg-red-50/90 text-[#E10600] rounded-[8px] border border-red-200 border-l-4 border-l-[#E10600] font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-between gap-4">
          <span>SYS.ERR // ANALYTICS TELEMETRY FAILURE: {error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchAnalytics(true)}
            className="h-8 rounded-[6px] border-red-300 bg-white text-[#E10600] hover:bg-[#E10600] hover:text-white font-mono text-[10px] font-bold uppercase"
          >
            RETRY
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
      <AdminCornerTicks />

      <AdminPageHeader
        hudCode="MET // SECTOR.06"
        hudJapaneseTag={"\u30c7\u30fc\u30bf\u5206\u6790"}
        eyebrow="TELEMETRY // BUSINESS INTELLIGENCE"
        sectorNumber="06"
        title="ANALYTICS"
        japaneseTitle={"\u30c7\u30fc\u30bf\u5206\u6790\u30bb\u30f3\u30bf\u30fc"}
        subtitle={`STORE PERFORMANCE METRICS // ${range}-DAY DIAGNOSTIC MATRIX`}
        statusLabel="MATRIX // ACTIVE"
        logLabel={"METRICS.LOG // \u7d71\u8a08\u89e3\u6790"}
        stampTopChar={"\u5206\u6790"}
        stampBottomChar={"\u7d71\u8a08"}
        stampSubLabel="MET.06"
      />

      {/* HUD Filter & Telemetry Control Strip */}
      <m.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: CYBER_EASE }}
        className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-slate-200/90 bg-white/95 px-4 py-3 shadow-2xs"
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`${audiowide.className} rounded-[4px] bg-slate-950 px-2 py-0.5 text-[9px] tracking-wider text-[#FFE600]`}
          >
            WINDOW
          </span>
          <Activity className="h-3.5 w-3.5 text-[#E10600]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600">
            TELEMETRY RANGE:{" "}
            <span className="text-slate-950 font-black">LAST {range} DAYS</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-[6px] border border-slate-200 bg-slate-50 p-0.5">
            {([7, 30, 90] as TimeRange[]).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                className={cn(
                  "rounded-[4px] px-2.5 py-1 font-mono text-[10px] font-black uppercase tracking-wider transition-all",
                  range === days
                    ? "bg-slate-950 text-[#FFE600] shadow-2xs"
                    : "text-slate-600 hover:text-slate-950"
                )}
              >
                {days}D
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchAnalytics(true)}
            disabled={isLoading || isRefreshing}
            className="h-8 rounded-[6px] border-slate-200 bg-white px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700 hover:border-slate-950 hover:bg-slate-950 hover:text-white transition-all shadow-none inline-flex items-center justify-center gap-1.5"
          >
            <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center">
              <RefreshCw
                className={cn(
                  "h-3 w-3 origin-center",
                  isRefreshing && "animate-spin"
                )}
              />
            </span>
            <span className="leading-none">SYNC</span>
          </Button>
        </div>
      </m.div>

      {/* KPI Cards */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.06, ease: CYBER_EASE }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {/* Total Orders */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                ORD
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Total Orders
              </CardTitle>
            </div>
            <div className="p-1.5 bg-blue-50/80 border border-blue-200 rounded-[6px]">
              <ShoppingCart className="h-3.5 w-3.5 text-blue-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded-[6px]" />
                <Skeleton className="h-3 w-28 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-2xl font-black text-slate-950 font-mono tracking-tight">
                    {String(analytics?.totalOrders || 0).padStart(2, "0")}
                  </div>
                  <span className="rounded-[4px] bg-blue-50 border border-blue-200/80 px-1.5 py-0.5 font-mono text-[9px] font-black text-blue-700 uppercase">
                    {range}D: {windowStats.windowOrders}
                  </span>
                </div>
                <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-2">
                  90D ORDERS // {"\u7d2f\u8a08\u6ce8\u6587"}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Total Revenue */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#FFE600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                REV
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Total Revenue
              </CardTitle>
            </div>
            <div className="p-1.5 bg-emerald-50/80 border border-emerald-200 rounded-[6px]">
              <DollarSign className="h-3.5 w-3.5 text-emerald-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-28 rounded-[6px]" />
                <Skeleton className="h-3 w-28 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-950 font-mono tracking-tight truncate">
                  {formatPrice(analytics?.totalRevenue || 0)}
                </div>
                <div className="flex items-center justify-between gap-2 mt-2">
                  <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    DELIVERED // {"\u78ba\u5b9a\u58f2\u4e0a"}
                  </p>
                  <span className="rounded-[4px] bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 font-mono text-[9px] font-black text-emerald-700 uppercase">
                    AOV: {formatPrice(windowStats.avgOrderValue)}
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Total Customers */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-slate-950 transition-all duration-300 group-hover:w-full group-hover:bg-[#E10600]" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                USR
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Customers
              </CardTitle>
            </div>
            <div className="p-1.5 bg-indigo-50/80 border border-indigo-200 rounded-[6px]">
              <Users className="h-3.5 w-3.5 text-indigo-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded-[6px]" />
                <Skeleton className="h-3 w-28 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-2xl font-black text-slate-950 font-mono tracking-tight">
                    {String(analytics?.totalCustomers || 0).padStart(2, "0")}
                  </div>
                  <span className="rounded-[4px] bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 font-mono text-[9px] font-black text-indigo-700 uppercase">
                    +{windowStats.windowCustomers} ({range}D)
                  </span>
                </div>
                <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-2">
                  NEW USERS // {"\u767b\u9332\u9867\u5ba2"}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Cancelled Orders */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                CXL
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Cancelled Orders
              </CardTitle>
            </div>
            <div className="p-1.5 bg-red-50/80 border border-red-200 rounded-[6px]">
              <XCircle className="h-3.5 w-3.5 text-[#E10600]" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded-[6px]" />
                <Skeleton className="h-3 w-28 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-2xl font-black text-[#E10600] font-mono tracking-tight">
                    {String(analytics?.totalCancelledOrders || 0).padStart(2, "0")}
                  </div>
                  <span className="rounded-[4px] bg-red-50 border border-red-200/80 px-1.5 py-0.5 font-mono text-[9px] font-black text-[#E10600] uppercase">
                    RATE: {windowStats.cancelRate}%
                  </span>
                </div>
                <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-2">
                  CANCELLED // {"\u53d6\u6d88\u4ef6\u6570"}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* Primary Charts: Revenue & Orders (2 Columns) */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.12, ease: CYBER_EASE }}
        className="grid gap-6 lg:grid-cols-2"
      >
        {/* Revenue Trend */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                REV
              </span>
              <DollarSign className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              REVENUE TREND <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u58f2\u4e0a\u63a8\u79fb"}
              </span>
            </CardTitle>
            {!isLoading && (
              <span className="hidden sm:inline-flex rounded-[4px] bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[10px] font-black text-emerald-700 uppercase">
                {range}D: {formatPrice(windowStats.windowRevenue)}
              </span>
            )}
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <Skeleton className="h-[260px] w-full rounded-[6px]" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart key={`rev-chart-${range}`} data={activeTimeline}>
                  <defs>
                    <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="isoDate"
                    tickFormatter={formatAxisDate}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={tickInterval}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    tickFormatter={(val) =>
                      val >= 1_000_000
                        ? `${(val / 1_000_000).toFixed(1)}M`
                        : val >= 1_000
                          ? `${(val / 1_000).toFixed(0)}K`
                          : `${val}`
                    }
                  />
                  <Tooltip
                    labelFormatter={(label) => formatAxisDate(String(label ?? ""))}
                    formatter={(value) => [formatPrice(Number(value ?? 0)), "REVENUE"]}
                    contentStyle={HUD_TOOLTIP_STYLE}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#revenueAreaGrad)"
                    activeDot={{ r: 5, fill: "#10b981", stroke: "#fff", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Orders Trend */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                TRD
              </span>
              <TrendingUp className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ORDERS VOLUME <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u6ce8\u6587\u63a8\u79fb"}
              </span>
            </CardTitle>
            {!isLoading && (
              <span className="hidden sm:inline-flex rounded-[4px] bg-blue-50 border border-blue-200 px-2 py-0.5 font-mono text-[10px] font-black text-blue-700 uppercase">
                PEAK: {windowStats.peakOrders} / DAY
              </span>
            )}
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <Skeleton className="h-[260px] w-full rounded-[6px]" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart key={`ord-chart-${range}`} data={activeTimeline}>
                  <defs>
                    <linearGradient id="ordersAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="isoDate"
                    tickFormatter={formatAxisDate}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={tickInterval}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    labelFormatter={(label) => formatAxisDate(String(label ?? ""))}
                    formatter={(value) => [Number(value ?? 0), "ORDERS"]}
                    contentStyle={HUD_TOOLTIP_STYLE}
                  />
                  <Area
                    type="monotone"
                    dataKey="orders"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#ordersAreaGrad)"
                    activeDot={{ r: 5, fill: "#E10600", stroke: "#fff", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* Bottom Intelligence Grid (Asymmetric 5 : 7) */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.18, ease: CYBER_EASE }}
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* Top Products Leaderboard (5 Cols) */}
        <Card className="lg:col-span-5 relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#FFE600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5 flex flex-row items-center justify-between">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                TOP
              </span>
              <Package className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              TOP PRODUCTS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u58f2\u4e0a\u4e0a\u4f4d"}
              </span>
            </CardTitle>
            <span className="font-mono text-[10px] font-bold text-slate-400 uppercase">
              UNITS SOLD
            </span>
          </CardHeader>
          <CardContent className="pt-5 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-3.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-[6px]" />
                ))}
              </div>
            ) : analytics?.topProductsData && analytics.topProductsData.length > 0 ? (
              <div className="space-y-3.5">
                {analytics.topProductsData.map((product, index) => {
                  const pct = Math.max(8, Math.round((product.sales / maxProductSales) * 100));
                  return (
                    <div
                      key={`${product.name}-${index}`}
                      className="rounded-[6px] border border-slate-200/80 bg-slate-50/50 p-3 transition-colors hover:border-slate-300 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              `${audiowide.className} rounded-[4px] px-1.5 py-0.5 text-[9px] shrink-0`,
                              index === 0
                                ? "bg-[#E10600] text-white"
                                : index === 1
                                  ? "bg-[#FFE600] text-slate-950"
                                  : "bg-slate-900 text-white"
                            )}
                          >
                            #{String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {product.name}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] font-black text-slate-950 shrink-0">
                          {product.sales} <span className="text-[9px] text-slate-400">PCS</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-[4px] bg-slate-200/80 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={cn(
                            "h-full rounded-[4px] transition-all duration-500",
                            index === 0
                              ? "bg-[#E10600]"
                              : index === 1
                                ? "bg-amber-500"
                                : "bg-slate-900"
                          )}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-[240px] items-center justify-center rounded-[6px] border border-dashed border-slate-200 bg-slate-50/50">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  NO PRODUCT SALES DATA // {"\u30c7\u30fc\u30bf\u306a\u3057"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Customer Acquisition & Cancellations (7 Cols) */}
        <Card className="lg:col-span-7 relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-slate-950" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                COHORT
              </span>
              <Users className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ACQUISITION VS CANCELLATIONS
            </CardTitle>

            <div className="inline-flex items-center rounded-[6px] border border-slate-200 bg-white p-0.5 self-start sm:self-auto">
              {(
                [
                  { id: "all", label: "ALL" },
                  { id: "customers", label: "NEW USERS" },
                  { id: "cancelled", label: "CANCELLED" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCohortFilter(tab.id)}
                  className={cn(
                    "rounded-[4px] px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider transition-all",
                    cohortFilter === tab.id
                      ? "bg-slate-950 text-[#FFE600]"
                      : "text-slate-500 hover:text-slate-950"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <Skeleton className="h-[260px] w-full rounded-[6px]" />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart
                  key={`cohort-chart-${range}-${cohortFilter}`}
                  data={activeTimeline}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="isoDate"
                    tickFormatter={formatAxisDate}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={tickInterval}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    labelFormatter={(label) => formatAxisDate(String(label ?? ""))}
                    contentStyle={HUD_TOOLTIP_STYLE}
                  />
                  {(cohortFilter === "all" || cohortFilter === "customers") && (
                    <Bar
                      dataKey="customers"
                      name="NEW CUSTOMERS"
                      fill="#4f46e5"
                      radius={[4, 4, 0, 0]}
                      barSize={range === 90 ? 6 : 14}
                      isAnimationActive={false}
                    />
                  )}
                  {(cohortFilter === "all" || cohortFilter === "cancelled") && (
                    <Line
                      type="monotone"
                      dataKey="cancelled"
                      name="CANCELLED ORDERS"
                      stroke="#E10600"
                      strokeWidth={2.2}
                      dot={false}
                      activeDot={{ r: 4, fill: "#E10600", stroke: "#fff", strokeWidth: 2 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </m.div>
    </div>
  );
}