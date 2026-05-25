"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Package, 
  ShoppingCart, 
  TrendingUp, 
  AlertCircle, 
  XCircle, 
  ShieldAlert 
} from "lucide-react";
import { formatPrice } from "@/lib/format";

interface DashboardStats {
  productsCount: number;
  ordersCount: number;
  cancelledOrdersCount: number;
  cancelledByAdminCount?: number;
  totalRevenue: number;
  lowStockCount: number;
}

export function DashboardStats() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setIsLoading(true);
        const response = await fetch("/api/admin/dashboard/stats");
        if (!response.ok) throw new Error("Failed to fetch stats");
        const data = await response.json();
        setStats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (error) {
    return (
      <div className="p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 text-xs font-bold uppercase tracking-wider">
        Error loading stats: {error}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {/* Total Products */}
      {/* PEMBARUAN: Diubah menggunakan sudut membulat kontemporer rounded-2xl */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
          {/* PEMBARUAN: Judul menggunakan teks uppercase tracking-wider yang konsisten */}
          <CardTitle className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Products</CardTitle>
          <div className="p-2 bg-blue-50/50 border border-blue-100 rounded-xl">
            <Package className="h-4 w-4 text-blue-600" />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <>
              <Skeleton className="h-8 w-16 mb-2 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded" />
            </>
          ) : (
            <>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {stats?.productsCount || 0}
              </div>
              <p className="text-xs font-medium text-slate-400 mt-0.5">Active products in catalog</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Total Orders */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
          <CardTitle className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Orders</CardTitle>
          <div className="p-2 bg-emerald-50/50 border border-emerald-100 rounded-xl">
            <ShoppingCart className="h-4 w-4 text-emerald-600" />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <>
              <Skeleton className="h-8 w-16 mb-2 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded" />
            </>
          ) : (
            <>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {stats?.ordersCount || 0}
              </div>
              <p className="text-xs font-medium text-slate-400 mt-0.5">All incoming orders</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Revenue */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
          <CardTitle className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Total Revenue</CardTitle>
          <div className="p-2 bg-teal-50/50 border border-teal-100 rounded-xl">
            <TrendingUp className="h-4 w-4 text-teal-600" />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <>
              <Skeleton className="h-8 w-24 mb-2 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded" />
            </>
          ) : (
            <>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {formatPrice(stats?.totalRevenue || 0)}
              </div>
              <p className="text-xs font-medium text-slate-400 mt-0.5">From completed orders</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Canceled Orders (by Customer) */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
          <CardTitle className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Cancelled by Customer</CardTitle>
          <div className="p-2 bg-orange-50/50 border border-orange-100 rounded-xl">
            <XCircle className="h-4 w-4 text-orange-600" />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <>
              <Skeleton className="h-8 w-16 mb-2 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded" />
            </>
          ) : (
            <>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {stats?.cancelledOrdersCount || 0}
              </div>
              <p className="text-xs font-medium text-slate-400 mt-0.5">Requested by users</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Cancelled by Admin */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
          <CardTitle className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Cancelled by Admin</CardTitle>
          <div className="p-2 bg-rose-50/50 border border-rose-100 rounded-xl">
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <>
              <Skeleton className="h-8 w-16 mb-2 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded" />
            </>
          ) : (
            <>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {stats?.cancelledByAdminCount || 0}
              </div>
              <p className="text-xs font-medium text-slate-400 mt-0.5">Manually rejected/cancelled</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Low Stock */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-slate-50/50">
          <CardTitle className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Low Stock Alert</CardTitle>
          <div className="p-2 bg-amber-50/50 border border-amber-100 rounded-xl">
            <AlertCircle className="h-4 w-4 text-amber-600" />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {isLoading ? (
            <>
              <Skeleton className="h-8 w-16 mb-2 rounded-lg" />
              <Skeleton className="h-3 w-24 rounded" />
            </>
          ) : (
            <>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {stats?.lowStockCount || 0}
              </div>
              <p className="text-xs font-medium text-slate-400 mt-0.5">Items that need restock</p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}