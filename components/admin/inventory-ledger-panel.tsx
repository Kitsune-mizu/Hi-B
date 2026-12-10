"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { audiowide } from "@/lib/fonts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowDownUp,
  History,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import {
  DEFAULT_INVENTORY_THRESHOLDS,
  type InventoryAlertThresholds,
} from "@/lib/helpers/inventory-ledger";

interface LedgerProductOption {
  id: string;
  name: string;
  stock: number;
}

interface InventoryMovementRow {
  id: string;
  product_id: string;
  quantity_delta: number;
  stock_before: number;
  stock_after: number;
  movement_type: string;
  reason: string;
  reference_id: string | null;
  created_at: string;
  products?: { id: string; name: string; slug: string } | null;
  users?: { id: string; name: string | null; email: string } | null;
}

interface InventoryLedgerPanelProps {
  products: LedgerProductOption[];
  fixedProductId?: string;
}

const MOVEMENT_BADGE_MAP: Record<string, { label: string; style: string }> = {
  checkout_deduction: {
    label: "CHECKOUT",
    style: "bg-red-50 text-[#E10600] border-red-200",
  },
  cancellation_restore: {
    label: "CANCEL RESTORE",
    style: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  manual_adjustment: {
    label: "ADJUSTMENT",
    style: "bg-slate-100 text-slate-700 border-slate-200",
  },
  restock: {
    label: "RESTOCK",
    style: "bg-blue-50 text-blue-700 border-blue-200",
  },
  initial_stock: {
    label: "INITIAL",
    style: "bg-[#FFE600]/40 text-black border-amber-300",
  },
};

export function InventoryLedgerPanel({
  products,
  fixedProductId,
}: InventoryLedgerPanelProps) {
  const router = useRouter();
  const [movements, setMovements] = useState<InventoryMovementRow[]>([]);
  const [thresholds, setThresholds] = useState<InventoryAlertThresholds>(
    DEFAULT_INVENTORY_THRESHOLDS,
  );
  const [ledgerAvailable, setLedgerAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("all");

  // Adjustment state
  const [selectedProductId, setSelectedProductId] = useState<string>(
    fixedProductId || products[0]?.id || "",
  );
  const [newStock, setNewStock] = useState<string>(() => {
    const initial = products.find((p) => p.id === (fixedProductId || products[0]?.id));
    return initial ? String(initial.stock) : "0";
  });
  // Derive movement type from the stock direction.
  const adjustmentProduct = products.find(
    (product) => product.id === selectedProductId,
  );
  const parsedStockPreview = Number(newStock);
  const movementType: "restock" | "manual_adjustment" =
    adjustmentProduct &&
    newStock.trim() !== "" &&
    Number.isInteger(parsedStockPreview) &&
    parsedStockPreview > adjustmentProduct.stock
      ? "restock"
      : "manual_adjustment";
  const [reason, setReason] = useState<string>("");
  const [submittingAdjust, setSubmittingAdjust] = useState(false);

  // Threshold settings state
  const [lowThresholdInput, setLowThresholdInput] = useState(
    String(DEFAULT_INVENTORY_THRESHOLDS.lowStockThreshold),
  );
  const [criticalThresholdInput, setCriticalThresholdInput] = useState(
    String(DEFAULT_INVENTORY_THRESHOLDS.criticalStockThreshold),
  );
  const [notifyOos, setNotifyOos] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadLedger = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: "30" });
      if (fixedProductId) params.set("productId", fixedProductId);
      if (filterType !== "all") params.set("type", filterType);

      const response = await fetch(`/api/admin/inventory?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to load inventory ledger");
      const data = await response.json();
      setMovements(Array.isArray(data.movements) ? data.movements : []);
      setLedgerAvailable(data.ledgerAvailable !== false);
      if (data.thresholds) {
        setThresholds(data.thresholds);
        setLowThresholdInput(String(data.thresholds.lowStockThreshold));
        setCriticalThresholdInput(String(data.thresholds.criticalStockThreshold));
        setNotifyOos(Boolean(data.thresholds.notifyOutOfStock));
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to fetch inventory ledger",
      );
    } finally {
      setLoading(false);
    }
  }, [fixedProductId, filterType]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadLedger();
    });
  }, [loadLedger]);

  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId);
    const match = products.find((p) => p.id === productId);
    if (match) setNewStock(String(match.stock));
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) {
      toast.error("Please select a product");
      return;
    }

    const parsedStock = Number(newStock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      toast.error("Stock must be a whole number 0 or greater");
      return;
    }

    if (reason.trim().length < 2) {
      toast.error("Please enter an audit reason");
      return;
    }

    setSubmittingAdjust(true);
    try {
      const response = await fetch("/api/admin/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId,
          newStock: parsedStock,
          movementType,
          reason: reason.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Stock adjustment failed");
      }

      toast.success("Stock adjusted and recorded in audit ledger");
      setReason("");
      await loadLedger();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to adjust stock");
    } finally {
      setSubmittingAdjust(false);
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    const low = Number(lowThresholdInput);
    const critical = Number(criticalThresholdInput);

    if (!Number.isInteger(low) || low < 1 || !Number.isInteger(critical) || critical < 0) {
      toast.error("Thresholds must be valid whole numbers");
      return;
    }
    if (critical > low) {
      toast.error("Critical threshold cannot exceed low stock threshold");
      return;
    }

    setSavingSettings(true);
    try {
      const response = await fetch("/api/admin/inventory/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lowStockThreshold: low,
          criticalStockThreshold: critical,
          notifyOutOfStock: notifyOos,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save thresholds");
      }
      setThresholds(data.thresholds);
      toast.success("Inventory alert thresholds updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update thresholds");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div id="inventory-ledger" className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Manual Stock Adjustment & Audit Card */}
        <Card className="relative border-slate-200/90 rounded-[8px] bg-white/95 shadow-2xs overflow-hidden">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-3.5 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center gap-2 uppercase">
              <ArrowDownUp className="h-4 w-4 text-[#E10600]" />
              STOCK ADJUSTMENT
              <span className="text-[#E10600] font-bold">/</span>
              <span className="normal-case text-slate-600">在庫調整</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <form onSubmit={handleAdjustStock} className="space-y-4">
              {!fixedProductId && (
                <div className="space-y-1.5">
                  <Label className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Product
                  </Label>
                  <Select value={selectedProductId} onValueChange={handleProductChange}>
                    <SelectTrigger className="rounded-[6px] border-slate-200 font-mono text-xs">
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id} className="font-mono text-xs">
                          {p.name} (Stock: {p.stock})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Movement Type
                  </Label>
                  <Select
                    value={movementType}
                    disabled
                  >
                    <SelectTrigger className="rounded-[6px] border-slate-200 font-mono text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="restock" className="font-mono text-xs">
                        Restock
                      </SelectItem>
                      <SelectItem value="manual_adjustment" className="font-mono text-xs">
                        Manual Adjustment
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    New Stock Quantity
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="rounded-[6px] border-slate-200 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Audit Reason (Required)
                </Label>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Supplier batch #2026-12 received / physical stock count correction"
                  className="rounded-[6px] border-slate-200 text-xs"
                />
              </div>

              <Button
                type="submit"
                disabled={submittingAdjust || !selectedProductId}
                className="w-full rounded-full bg-slate-950 hover:bg-slate-900 text-white font-mono text-xs font-bold uppercase tracking-wider"
              >
                {submittingAdjust ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2 shrink-0 origin-center" />
                ) : null}
                COMMIT STOCK MOVEMENT
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Configurable Critical & Low Stock Thresholds */}
        {!fixedProductId && (
          <Card className="relative border-slate-200/90 rounded-[8px] bg-white/95 shadow-2xs overflow-hidden">
            <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#FFE600]" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-3.5 px-5">
              <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center gap-2 uppercase">
                <SlidersHorizontal className="h-4 w-4 text-amber-600" />
                ALERT THRESHOLDS
                <span className="text-[#E10600] font-bold">/</span>
                <span className="normal-case text-slate-600">閾値設定</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <form onSubmit={handleSaveThresholds} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Low Stock (&lt; N)
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      max={10000}
                      value={lowThresholdInput}
                      onChange={(e) => setLowThresholdInput(e.target.value)}
                      className="rounded-[6px] border-slate-200 font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Critical Stock (&le; N)
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      max={10000}
                      value={criticalThresholdInput}
                      onChange={(e) => setCriticalThresholdInput(e.target.value)}
                      className="rounded-[6px] border-slate-200 font-mono text-xs"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={notifyOos}
                    onChange={(e) => setNotifyOos(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#E10600]"
                  />
                  <span>Dispatch deduplicated high-priority alerts when stock reaches 0</span>
                </label>

                <div className="rounded-[6px] bg-slate-50 border border-slate-200/80 px-3 py-2 font-mono text-[10px] text-slate-600">
                  ACTIVE RULES: LOW &lt; {thresholds.lowStockThreshold} {"//"} CRITICAL &le;{" "}
                  {thresholds.criticalStockThreshold} {"//"} OOS ALERT:{" "}
                  {thresholds.notifyOutOfStock ? "ON" : "OFF"}
                </div>

                <Button
                  type="submit"
                  variant="outline"
                  disabled={savingSettings}
                  className="w-full rounded-full border-slate-300 font-mono text-xs font-bold uppercase tracking-wider hover:border-[#E10600] hover:text-[#E10600]"
                >
                  {savingSettings ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2 shrink-0 origin-center" />
                  ) : null}
                  SAVE THRESHOLD RULES
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Inventory Movement Audit Ledger */}
      <Card className="relative border-slate-200/90 rounded-[8px] bg-white/95 shadow-2xs overflow-hidden">
        <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
        <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-3.5 px-5 flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
            <span
              className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
            >
              LEDGER
            </span>
            <History className="h-4 w-4 text-[#E10600] mr-2" />
            INVENTORY MOVEMENT AUDIT
            <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
            <span className="normal-case font-bold text-slate-600">入出庫履歴</span>
          </CardTitle>

          <div className="flex items-center gap-2">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="h-8 w-[175px] rounded-[6px] border-slate-200 bg-white font-mono text-[10px] font-bold uppercase">
                <SelectValue placeholder="Filter movement" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="font-mono text-xs">
                  All Movements
                </SelectItem>
                <SelectItem value="checkout_deduction" className="font-mono text-xs">
                  Checkout Deduction
                </SelectItem>
                <SelectItem value="cancellation_restore" className="font-mono text-xs">
                  Cancel Restore
                </SelectItem>
                <SelectItem value="restock" className="font-mono text-xs">
                  Restock
                </SelectItem>
                <SelectItem value="manual_adjustment" className="font-mono text-xs">
                  Manual Adjustment
                </SelectItem>
                <SelectItem value="initial_stock" className="font-mono text-xs">
                  Initial Stock
                </SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadLedger()}
              disabled={loading}
              className="h-8 rounded-[6px] border-slate-200 px-2.5 font-mono text-[10px] inline-flex items-center justify-center"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 origin-center ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {!ledgerAvailable ? (
            <div className="p-6 text-center font-mono text-xs text-slate-500">
              LEDGER MIGRATION PENDING // Apply latest SQL migration to enable persistent audit rows.
            </div>
          ) : loading ? (
            <div className="p-8 flex items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-[#E10600] shrink-0 origin-center" />
            </div>
          ) : movements.length === 0 ? (
            <div className="p-8 text-center font-mono text-xs text-slate-400 uppercase tracking-wider">
              NO INVENTORY MOVEMENTS RECORDED YET
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/90 border-b border-slate-200/80 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Timestamp</th>
                    {!fixedProductId && <th className="py-2.5 px-4">Product</th>}
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4 text-right">Delta</th>
                    <th className="py-2.5 px-4 text-right">Stock</th>
                    <th className="py-2.5 px-4">Reason &amp; Reference</th>
                    <th className="py-2.5 px-4">Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((row) => {
                    const meta = MOVEMENT_BADGE_MAP[row.movement_type] || {
                      label: row.movement_type,
                      style: "bg-slate-100 text-slate-700 border-slate-200",
                    };
                    const isPositive = row.quantity_delta > 0;
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(row.created_at).toLocaleString()}
                        </td>
                        {!fixedProductId && (
                          <td className="py-2.5 px-4 font-semibold text-slate-900 max-w-[200px] truncate">
                            {row.products?.name || row.product_id}
                          </td>
                        )}
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={`rounded-[4px] font-mono text-[9px] font-bold uppercase ${meta.style}`}
                          >
                            {meta.label}
                          </Badge>
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono font-bold whitespace-nowrap ${
                            isPositive ? "text-emerald-600" : "text-[#E10600]"
                          }`}
                        >
                          {isPositive ? `+${row.quantity_delta}` : row.quantity_delta}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-700 whitespace-nowrap">
                          {row.stock_before} &rarr; <span className="font-bold">{row.stock_after}</span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 max-w-[260px]">
                          <p className="truncate" title={row.reason}>
                            {row.reason}
                          </p>
                          {row.reference_id && (
                            <p className="font-mono text-[10px] text-slate-400 truncate">
                              REF: {row.reference_id}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {row.users?.name || row.users?.email || "SYSTEM"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
