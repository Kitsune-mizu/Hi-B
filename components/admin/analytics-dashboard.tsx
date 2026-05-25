"use client";

import { useEffect, useState } from "react";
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
import { 
  TrendingUp, 
  DollarSign, 
  ShoppingCart, 
  Users, 
  XCircle,
  Package
} from "lucide-react";
import { formatPrice } from "@/lib/format";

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
      <div className="p-4 bg-red-50 text-red-600 rounded-xl border border-red-100 text-sm font-semibold">
        Error loading analytics: {error}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      {/* PEMBARUAN: Judul utama disesuaikan menggunakan format | TEXT UPPERCASE / text jepang */}
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-bold flex items-center uppercase tracking-tight text-slate-900 leading-none">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          ANALYTICS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">データ分析センター</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4 mt-2">
          Business metrics and store performance overview
        </p>
      </div>

      {/* KPI Cards */}
      {/* PEMBARUAN: Seluruh kartu KPI menggunakan rounded-2xl dan header yang selaras */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Orders */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white transition-all hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
            <CardTitle className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Orders</CardTitle>
            <div className="p-1.5 bg-blue-50 border border-blue-100 rounded-xl">
              <ShoppingCart className="h-3.5 w-3.5 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-900 font-mono">
                  {analytics?.totalOrders || 0}
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">All time orders</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Total Revenue */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white transition-all hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
            <CardTitle className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Revenue</CardTitle>
            <div className="p-1.5 bg-emerald-50 border border-emerald-100 rounded-xl">
              <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-24 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-900 font-mono">
                  {formatPrice(analytics?.totalRevenue || 0)}
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">Delivered orders</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Total Customers */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white transition-all hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
            <CardTitle className="text-[10px] font-black uppercase tracking-wider text-slate-400">Customers</CardTitle>
            <div className="p-1.5 bg-indigo-50 border border-indigo-100 rounded-xl">
              <Users className="h-3.5 w-3.5 text-indigo-600" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-slate-900 font-mono">
                  {analytics?.totalCustomers || 0}
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">Registered users</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Cancelled Orders */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white transition-all hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
            <CardTitle className="text-[10px] font-black uppercase tracking-wider text-slate-400">Cancelled Orders</CardTitle>
            <div className="p-1.5 bg-rose-50 border border-rose-100 rounded-xl">
              <XCircle className="h-3.5 w-3.5 text-rose-600" />
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-7 w-16 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            ) : (
              <>
                <div className="text-2xl font-black text-rose-600 font-mono">
                  {analytics?.totalCancelledOrders || 0}
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">Total cancelled orders</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Charts (2 Columns) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Orders Trend */}
        {/* PEMBARUAN: Menggunakan rounded-2xl dan penyesuaian format CardTitle */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <TrendingUp className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> ORDERS TREND (30 DAYS) <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">注文推移グラフ</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={analytics?.ordersChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.ordersChartData.length || 0) / 6)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #f1f5f9', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.05)' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }} />
                  <Line
                    type="monotone"
                    dataKey="orders"
                    stroke="#2563eb"
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 5, fill: "#2563eb", stroke: "#fff", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Revenue Trend */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <DollarSign className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> REVENUE TREND (30 DAYS) <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">売上推移グラフ</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={analytics?.revenueChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.revenueChartData.length || 0) / 6)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value: number) => formatPrice(value)}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #f1f5f9', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.05)' }}
                  />
                  <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }} />
                  <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Secondary Charts (3 Columns) */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Cancelled Orders Trend */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <XCircle className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> CANCELLED TREND <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">注文取消履歴</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={analytics?.cancelledOrdersChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.cancelledOrdersChartData.length || 0) / 4)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #f1f5f9', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.05)' }} />
                  <Line
                    type="monotone"
                    dataKey="cancelled"
                    stroke="#e11d48"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Top Products */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <Package className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> TOP PRODUCTS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">売上上位商品</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full rounded" />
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
                    width={140} // PEMBARUAN: Diperlebar agar teks panjang memiliki ruang lebih
                    tick={{ fontSize: 10, fill: "#475569", fontWeight: 600, dx: -4 }}
                    axisLine={false}
                    tickLine={false}
                    // PEMBARUAN: Proteksi teks panjang dengan auto-truncate (maksimal 16 karakter)
                    tickFormatter={(value) => 
                      value.length > 16 ? `${value.substring(0, 16)}...` : value
                    }
                  />
                  {/* PEMBARUAN: Tooltip tetap menampilkan nama lengkap asli saat di-hover */}
                  <Tooltip 
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #f1f5f9', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.05)' }} 
                  />
                  <Bar dataKey="sales" fill="#f59e0b" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Customer Growth */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <Users className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> CUSTOMER GROWTH <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">新規顧客推移</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <Skeleton className="h-[250px] w-full rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={analytics?.customersChartData || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    interval={Math.floor((analytics?.customersChartData.length || 0) / 4)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #f1f5f9', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.05)' }} />
                  <Line
                    type="monotone"
                    dataKey="customers"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}