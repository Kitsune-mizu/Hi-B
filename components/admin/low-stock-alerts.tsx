"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { audiowide } from "@/lib/fonts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2, ArrowUpRight } from "lucide-react";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import type { StockAlertSeverity, InventoryAlertThresholds } from "@/lib/helpers/inventory-ledger";

interface LowStockProduct {
  id: string;
  name: string;
  stock: number;
  severity?: StockAlertSeverity;
}

export function LowStockAlerts() {
  const [products, setProducts] = useState<LowStockProduct[]>([]);
  const [thresholds, setThresholds] = useState<InventoryAlertThresholds | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setIsLoading(true);
        const response = await fetch("/api/admin/dashboard/low-stock");
        if (!response.ok) throw new Error("Failed to fetch low stock products");
        const data = await response.json();
        if (Array.isArray(data)) {
          setProducts(data);
        } else {
          setProducts(Array.isArray(data?.products) ? data.products : []);
          if (data?.thresholds) setThresholds(data.thresholds);
        }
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
    <Card className="relative border-amber-300/80 bg-white/95 shadow-2xs rounded-[8px] overflow-hidden transition-all duration-300 hover:shadow-md">
      <span className="absolute top-0 left-0 h-[3px] w-20 bg-amber-500" />
      <span className="absolute top-0 left-20 h-[3px] w-6 bg-red-600" />

      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute -bottom-4 right-4 text-8xl font-black text-amber-500/[0.06] leading-none"
      >
        在庫
      </span>

      <CardHeader className="bg-amber-50/60 border-b border-amber-200/70 pb-3 pt-4 px-5 flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
          <span
            className={`${audiowide.className} rounded-[4px] bg-[#FFE600] text-black text-[9px] px-1.5 py-0.5 mr-2.5`}
          >
            WARN
          </span>
          <AlertTriangle className="h-4 w-4 text-amber-600 mr-2 shrink-0" />
          LOW &amp; CRITICAL STOCK ALERTS
          <span className="text-red-600 mx-2 font-bold normal-case">/</span>
          <span className="normal-case font-bold text-amber-800">在庫アラート</span>
        </CardTitle>
        <div className="flex items-center gap-3">
          {thresholds && (
            <span className="hidden sm:inline font-mono text-[9px] tracking-[0.2em] text-amber-700/80 uppercase">
              LOW &lt; {thresholds.lowStockThreshold} {"//"} CRIT &le; {thresholds.criticalStockThreshold}
            </span>
          )}
          <Link
            href="/admin/products#inventory-ledger"
            className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-slate-700 hover:text-[#E10600] uppercase tracking-wider"
          >
            LEDGER <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="p-5 relative z-10">
        {error && (
          <div className="font-mono text-xs font-bold uppercase tracking-wider text-red-600 bg-red-50 border border-red-200 p-2.5 mb-3">
            SYS.ERR // {error}
          </div>
        )}

        <div className="space-y-2.5">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between py-1">
                <Skeleton className="h-4 w-32 bg-amber-100/50 rounded-[8px]" />
                <Skeleton className="h-4 w-16 bg-amber-100/50 rounded-[8px]" />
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
            products.map((product, idx) => {
              const severity =
                product.severity ||
                (product.stock <= 0 ? "out_of_stock" : product.stock <= 3 ? "critical" : "low");

              const isOos = severity === "out_of_stock";
              const isCritical = severity === "critical";

              return (
                <Link
                  key={product.id}
                  href={`/admin/products/${product.id}`}
                  className={`flex items-center justify-between p-3 rounded-[8px] bg-slate-50/70 border border-slate-200/80 border-l-2 transition-all hover:bg-amber-50/30 hover:border-amber-300 ${
                    isOos
                      ? "border-l-[#E10600]"
                      : isCritical
                        ? "border-l-red-500"
                        : "border-l-amber-500"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-4">
                    <span className="font-mono text-[10px] font-bold text-slate-400">
                      #{String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {product.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-[6px] text-[10px] font-black font-mono px-2.5 py-0.5 uppercase tracking-wider border ${
                        isOos
                          ? "text-white bg-[#E10600] border-[#E10600]"
                          : isCritical
                            ? "text-[#E10600] bg-red-50 border-red-300"
                            : "text-amber-800 bg-[#FFE600]/80 border-amber-400/60"
                      }`}
                    >
                      {isOos
                        ? "OUT OF STOCK // 00"
                        : isCritical
                          ? `CRITICAL // ${String(product.stock).padStart(2, "0")} LEFT`
                          : `${String(product.stock).padStart(2, "0")} LEFT`}
                    </span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
