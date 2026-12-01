"use client";

import { useEffect, useState } from "react";
import { Audiowide } from "next/font/google";
import { m } from "motion/react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Users,
  XCircle,
  Package,
} from "lucide-react";
import { formatPrice } from "@/lib/format";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

const HUD_TOOLTIP_STYLE = {
  borderRadius: "0px",
  border: "1px solid #cbd5e1",
  borderTop: "2px solid #E10600",
  backgroundColor: "rgba(255, 255, 255, 0.97)",
  boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.12)",
  fontFamily: "monospace",
  fontSize: "11px",
  fontWeight: 700,
};

interface AnalyticsData {
  ordersChartData: Array<{ date: string; orders: number }>;
  revenueChartData: Array<{ date: string; revenue: number }>;
  cancelledOrdersChartData: Array<{ date: string; cancelled: number }>;
  topProductsData: Array<{ name: string; sales: number }>;
  customersChartData: Array<{ date: string; customers: number }>;
  totalOrders: number;
  totalRevenue: number;
  totalCustomers: number;
  totalCancelledOrders: number;
}

export function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setIsLoading(true);
        const response = await fetch("/api/admin/analytics");
        if (!response.ok) throw new Error("Failed to fetch analytics");
        const data = await response.json();
        setAnalytics(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (error) {
    return (
      <div className="p-6 lg:p-8">
        <div className="p-4 bg-red-50/90 text-[#E10600] rounded-none border border-red-200 border-l-4 border-l-[#E10600] font-mono text-xs font-bold uppercase tracking-wider">
          SYS.ERR // ANALYTICS TELEMETRY FAILURE: {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
      {/* Architectural Corner Framing Ticks */}
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: -4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#E10600]/80"
      />
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: 4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-slate-400/70"
      />

      {/* Endfield Header Banner */}
      <m.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: CYBER_EASE }}
        className="relative overflow-hidden border border-slate-200/90 bg-white/95 p-6 shadow-2xs"
      >
        <CyberHudLines code="MET // SECTOR.06" japaneseTag="データ分析" hideBottomLeft />
        <m.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.55, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="absolute -top-[0.5px] left-0 h-[3px] w-24 bg-[#E10600]"
        />
        <span className="absolute top-2.5 left-3 font-mono text-[10px] font-bold text-[#E10600]">+</span>
        <span className="absolute bottom-2 right-3 font-mono text-[10px] font-bold text-slate-400">+</span>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2.5">
              <m.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.08, ease: CYBER_EASE }}
                style={{ originX: 0 }}
                className="h-0.5 w-8 bg-[#E10600]"
              />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                TELEMETRY // BUSINESS INTELLIGENCE
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`${audiowide.className} bg-[#FFE600] px-2.5 py-1 text-xs tracking-[0.2em] text-black leading-none`}
              >
                06
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 flex items-center">
                ANALYTICS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
                <span className="normal-case text-xl sm:text-2xl font-bold text-slate-600">
                  データ分析センター
                </span>
              </h1>
            </div>
            <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.18em] mt-2">
              STORE PERFORMANCE METRICS // 30-DAY DIAGNOSTIC MATRIX
            </p>
          </div>

          <div className="hidden md:flex items-center gap-4 pr-4">
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase">
                <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
                <span>MATRIX // ACTIVE</span>
              </div>
              <span className="font-mono text-[9px] tracking-[0.2em] text-slate-400/80 uppercase">
                METRICS.LOG // 統計解析
              </span>
            </div>
            <HankoStamp
              topChar="分析"
              bottomChar="統計"
              subLabel="MET.06"
              className="-rotate-3 bg-white/95"
            />
          </div>
        </div>
      </m.section>

      {/* KPI Cards */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.06, ease: CYBER_EASE }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {/* Total Orders */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                ORD
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Total Orders
              </CardTitle>
            </div>
            <div className="p-1.5 bg-blue-50/80 border border-blue-200 rounded-none">
              <ShoppingCart className="h-3.5 w-3.5 text-blue-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded-none" />
                <Skeleton className="h-3 w-24 rounded-none" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-950 font-mono tracking-tight">
                  {String(analytics?.totalOrders || 0).padStart(2, "0")}
                </div>
                <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1.5">
                  ALL TIME ORDERS // 累計注文
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Total Revenue */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#FFE600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                REV
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Total Revenue
              </CardTitle>
            </div>
            <div className="p-1.5 bg-emerald-50/80 border border-emerald-200 rounded-none">
              <DollarSign className="h-3.5 w-3.5 text-emerald-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-28 rounded-none" />
                <Skeleton className="h-3 w-24 rounded-none" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-950 font-mono tracking-tight">
                  {formatPrice(analytics?.totalRevenue || 0)}
                </div>
                <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1.5">
                  DELIVERED ORDERS // 確定売上
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Total Customers */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-slate-950 transition-all duration-300 group-hover:w-full group-hover:bg-[#E10600]" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                USR
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Customers
              </CardTitle>
            </div>
            <div className="p-1.5 bg-indigo-50/80 border border-indigo-200 rounded-none">
              <Users className="h-3.5 w-3.5 text-indigo-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded-none" />
                <Skeleton className="h-3 w-24 rounded-none" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-950 font-mono tracking-tight">
                  {String(analytics?.totalCustomers || 0).padStart(2, "0")}
                </div>
                <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1.5">
                  REGISTERED USERS // 登録顧客
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Cancelled Orders */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-400 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 pt-4 px-5 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[8px] px-1.5 py-0.5`}>
                CXL
              </span>
              <CardTitle className="font-mono text-[10px] font-black uppercase tracking-[0.16em] text-slate-600">
                Cancelled Orders
              </CardTitle>
            </div>
            <div className="p-1.5 bg-red-50/80 border border-red-200 rounded-none">
              <XCircle className="h-3.5 w-3.5 text-[#E10600]" />
            </div>
          </CardHeader>
          <CardContent className="pt-4 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded-none" />
                <Skeleton className="h-3 w-24 rounded-none" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-[#E10600] font-mono tracking-tight">
                  {String(analytics?.totalCancelledOrders || 0).padStart(2, "0")}
                </div>
                <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1.5">
                  TOTAL CANCELLED // 取消件数
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* Main Charts (2 Columns) */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.12, ease: CYBER_EASE }}
        className="grid gap-6 lg:grid-cols-2"
      >
        {/* Orders Trend */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                TRD
              </span>
              <TrendingUp className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ORDERS TREND (30 DAYS) <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">注文推移グラフ</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-none" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={analytics?.ordersChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.ordersChartData.length || 0) / 6)}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={HUD_TOOLTIP_STYLE} />
                  <Legend
                    wrapperStyle={{
                      paddingTop: "10px",
                      fontSize: "10px",
                      fontWeight: 800,
                      fontFamily: "monospace",
                      textTransform: "uppercase",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="orders"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5, fill: "#E10600", stroke: "#fff", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Revenue Trend */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                REV
              </span>
              <DollarSign className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              REVENUE TREND (30 DAYS) <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">売上推移グラフ</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-none" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={analytics?.revenueChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.revenueChartData.length || 0) / 6)}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => formatPrice(Number(value ?? 0))}
                    contentStyle={HUD_TOOLTIP_STYLE}
                  />
                  <Legend
                    wrapperStyle={{
                      paddingTop: "10px",
                      fontSize: "10px",
                      fontWeight: 800,
                      fontFamily: "monospace",
                      textTransform: "uppercase",
                    }}
                  />
                  <Bar dataKey="revenue" fill="#10b981" radius={[0, 0, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* Secondary Charts (3 Columns) */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.18, ease: CYBER_EASE }}
        className="grid gap-6 lg:grid-cols-3"
      >
        {/* Cancelled Orders Trend */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                CXL
              </span>
              <XCircle className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              CANCELLED TREND <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">注文取消履歴</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-none" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={analytics?.cancelledOrdersChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.cancelledOrdersChartData.length || 0) / 4)}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={HUD_TOOLTIP_STYLE} />
                  <Line
                    type="monotone"
                    dataKey="cancelled"
                    stroke="#E10600"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: "#E10600", stroke: "#fff", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Top Products */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#FFE600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                TOP
              </span>
              <Package className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              TOP PRODUCTS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">売上上位商品</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full rounded-none" />
                ))}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={analytics?.topProductsData || []}
                  layout="vertical"
                  margin={{ left: -10, right: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" hide />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={140}
                    tick={{ fontSize: 10, fill: "#334155", fontWeight: 700, dx: -4 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) =>
                      value.length > 16 ? `${value.substring(0, 16)}...` : value
                    }
                  />
                  <Tooltip
                    cursor={{ fill: "#f1f5f9" }}
                    contentStyle={HUD_TOOLTIP_STYLE}
                  />
                  <Bar dataKey="sales" fill="#f59e0b" radius={[0, 0, 0, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Customer Growth */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-slate-950" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                GRW
              </span>
              <Users className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              CUSTOMER GROWTH <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">新規顧客推移</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 px-5 pb-5">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-none" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={analytics?.customersChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.customersChartData.length || 0) / 4)}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={HUD_TOOLTIP_STYLE} />
                  <Line
                    type="monotone"
                    dataKey="customers"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: "#E10600", stroke: "#fff", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </m.div>
    </div>
  );
}