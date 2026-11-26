"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

interface LowStockProduct {
  id: string;
  name: string;
  stock: number;
}

export function LowStockAlerts() {
  const [products, setProducts] = useState<LowStockProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setIsLoading(true);
        const response = await fetch("/api/admin/dashboard/low-stock");
        if (!response.ok) throw new Error("Failed to fetch low stock products");
        const data = await response.json();
        setProducts(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    };

    fetchProducts();
  }, []);

  if (!isLoading && products.length === 0) {
    return null;
  }

  return (
    /* PEMBARUAN: Menggunakan rounded-2xl & border amber halus yang seirama */
    <Card className="border-amber-100 bg-amber-50/10 shadow-sm rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-md">
      <CardHeader className="bg-amber-50/40 border-b border-amber-100/50 pb-3">
        {/* PEMBARUAN: Standardisasi judul TEXT UPPERCASE / text jepang */}
        <CardTitle className="text-xs font-black text-amber-800 tracking-tight flex items-center uppercase">
          <AlertTriangle className="h-4 w-4 text-amber-600 mr-1.5 shrink-0" />
          LOW STOCK ALERTS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-amber-700/80">在庫アラート</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5">
        {error && (
          <div className="text-xs font-bold uppercase tracking-wider text-red-600 bg-red-50 p-2.5 rounded-xl mb-3">
            {error}
          </div>
        )}
        
        <div className="space-y-2.5">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between py-1">
                <Skeleton className="h-4 w-32 bg-amber-100/50 rounded" />
                <Skeleton className="h-4 w-12 bg-amber-100/50 rounded-md" />
              </div>
            ))
          ) : products.length === 0 ? (
            <EmptyAccentCard
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="All Stock Healthy"
              japaneseTitle="在庫正常"
              japaneseSubtitle="在庫不足の商品はありません"
              description="Every product in your catalog has sufficient stock levels."
              kanjiWatermark="在"
              compact
            />
          ) : (
            products.map((product) => (
              <div
                key={product.id}
                className="flex items-center justify-between p-3 rounded-xl bg-white border border-amber-100/70 shadow-none transition-all hover:border-amber-200"
              >
                <span className="text-xs font-bold text-slate-700 truncate pr-4">
                  {product.name}
                </span>
                <span className="text-xs font-black font-mono text-amber-700 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-md shrink-0 uppercase tracking-wide">
                  {product.stock} left
                </span>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}