"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  ComposedChart,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminCornerTicks, AdminPageHeader } from "@/components/admin/admin-page-header";
import { HudDateRangePicker } from "@/components/admin/hud-date-range-picker";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingCart,
  Users,
  XCircle,
  Package,
  RefreshCw,
  CalendarRange,
  PieChart as PieChartIcon,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

const HUD_TOOLTIP_STYLE = {
  borderRadius: "8px",
  border: "1px solid #cbd5e1",
  borderTop: "3px solid #E10600",
  backgroundColor: "rgba(255, 255, 255, 0.98)",
  boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.12)",
  fontFamily: "monospace",
  fontSize: "11px",
  fontWeight: 700,
};

type TimePreset =
  | "today"
  | "last_7d"
  | "this_week"
  | "last_30d"
  | "this_month"
  | "last_90d"
  | "this_year"
  | "custom";

type ChartMode = "mixed" | "area" | "line" | "bar";

const QUICK_ROLLING_PRESETS: Array<{ value: TimePreset; label: string }> = [
  { value: "last_7d", label: "7D" },
  { value: "last_30d", label: "30D" },
  { value: "last_90d", label: "90D" },
];

const PRESET_OPTIONS: Array<{ value: TimePreset; label: string; tag: string }> = [
  { value: "today", label: "Hari Ini (24 Jam)", tag: "DAY" },
  { value: "last_7d", label: "7 Hari Terakhir", tag: "7D" },
  { value: "this_week", label: "Minggu Ini", tag: "WTD" },
  { value: "last_30d", label: "30 Hari Terakhir", tag: "30D" },
  { value: "this_month", label: "Bulan Ini", tag: "MTD" },
  { value: "last_90d", label: "90 Hari Terakhir", tag: "90D" },
  { value: "this_year", label: "Tahun Ini", tag: "YTD" },
  { value: "custom", label: "Custom Tanggal", tag: "CST" },
];

const CHART_MODES: Array<{ value: ChartMode; label: string }> = [
  { value: "mixed", label: "MIXED" },
  { value: "area", label: "AREA" },
  { value: "line", label: "LINE" },
  { value: "bar", label: "BAR" },
];

const BAR_PALETTE = ["#E10600", "#f59e0b", "#475569", "#64748b", "#94a3b8", "#cbd5e1"];

interface TimelinePoint {
  bucketKey: string;
  label: string;
  fullLabel: string;
  orders: number;
  revenue: number;
  cancelled: number;
  customers: number;
}

interface AnalyticsData {
  preset: TimePreset;
  granularity: "hour" | "day" | "month";
  rangeLabel: string;
  timeline: TimelinePoint[];
  topProductsData: Array<{ name: string; sales: number; revenue?: number }>;
  statusBreakdown?: Record<string, number>;
  totalOrders: number;
  deliveredOrdersCount: number;
  totalRevenue: number;
  totalCustomers: number;
  totalCancelledOrders: number;
  deltas?: {
    orders: number | null;
    revenue: number | null;
    customers: number | null;
    cancelled: number | null;
  };
}

function toInputDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function DeltaBadge({
  value,
  inverse = false,
}: {
  value?: number | null;
  inverse?: boolean;
}) {
  if (value === null || value === undefined) return null;
  const isPositive = value > 0;
  const isNeutral = value === 0;
  const isGood = inverse ? !isPositive : isPositive;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase shrink-0",
        isNeutral
          ? "border-slate-200 bg-slate-100 text-slate-600"
          : isGood
            ? "border-emerald-200 bg-emerald-50/90 text-emerald-700"
            : "border-red-200 bg-red-50/90 text-[#E10600]",
      )}
    >
      {!isNeutral &&
        (isPositive ? (
          <TrendingUp className="h-3 w-3" />
        ) : (
          <TrendingDown className="h-3 w-3" />
        ))}
      <span>{isPositive ? `+${value}%` : `${value}%`}</span>
    </span>
  );
}

export function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [preset, setPreset] = useState<TimePreset>("last_30d");
  const [chartMode, setChartMode] = useState<ChartMode>("mixed");

  const [customFrom, setCustomFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return toInputDate(d);
  });
  const [customTo, setCustomTo] = useState<string>(() => toInputDate(new Date()));
  const [appliedCustom, setAppliedCustom] = useState<{ from: string; to: string }>({
    from: customFrom,
    to: customTo,
  });
  const [exportType, setExportType] = useState<
    "transactions" | "products" | "customers" | "inventory"
  >("transactions");
  const [exportingFormat, setExportingFormat] = useState<"csv" | "xlsx" | "pdf" | null>(
    null,
  );

  const handleExportReport = useCallback(
    async (format: "csv" | "xlsx" | "pdf") => {
      setExportingFormat(format);
      try {
        const params = new URLSearchParams({
          type: exportType,
          format,
          preset,
        });
        if (preset === "custom") {
          params.set("from", appliedCustom.from);
          params.set("to", appliedCustom.to);
        }

        const res = await fetch(`/api/admin/analytics/export?${params.toString()}`);
        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          throw new Error(errJson?.error || "Failed to generate report");
        }

        const blob = await res.blob();
        const disposition = res.headers.get("Content-Disposition") || "";
        const filenameMatch = disposition.match(/filename="([^"]+)"/);
        const filename = filenameMatch?.[1] || `hibi-${exportType}.${format}`;

        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);

        toast.success(`Exported ${exportType} report as ${format.toUpperCase()}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Report export failed");
      } finally {
        setExportingFormat(null);
      }
    },
    [exportType, preset, appliedCustom],
  );

  const fetchAnalytics = useCallback(
    async (manual = false) => {
      try {
        if (manual) setIsRefreshing(true);
        else setIsLoading(true);
        setError(null);

        const params = new URLSearchParams({ preset });
        if (preset === "custom") {
          params.set("from", appliedCustom.from);
          params.set("to", appliedCustom.to);
        }

        const response = await fetch(`/api/admin/analytics?${params.toString()}`);
        if (!response.ok) throw new Error("Failed to fetch analytics");
        const data = await response.json();
        setAnalytics(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [preset, appliedCustom],
  );

  useEffect(() => {
    queueMicrotask(() => {
      void fetchAnalytics(false);
    });
  }, [fetchAnalytics]);

  const timeline = useMemo(() => analytics?.timeline ?? [], [analytics?.timeline]);

  const enrichedTimeline = useMemo(
    () =>
      timeline.reduce<Array<(typeof timeline)[number] & { cumulativeCustomers: number }>>(
        (acc, pt) => [
          ...acc,
          {
            ...pt,
            cumulativeCustomers:
              (acc.length > 0 ? acc[acc.length - 1].cumulativeCustomers : 0) +
              pt.customers,
          },
        ],
        [],
      ),
    [timeline],
  );

  const labelByKey = useMemo(() => {
    const map = new Map<string, { label: string; fullLabel: string }>();
    timeline.forEach((pt) => {
      map.set(pt.bucketKey, { label: pt.label, fullLabel: pt.fullLabel });
    });
    return map;
  }, [timeline]);

  const stats = useMemo(() => {
    const peakRevenue = timeline.reduce((max, d) => Math.max(max, d.revenue), 0);
    const peakOrders = timeline.reduce((max, d) => Math.max(max, d.orders), 0);
    const peakCancelled = timeline.reduce((max, d) => Math.max(max, d.cancelled), 0);
    const deliveredCount = analytics?.deliveredOrdersCount || 0;
    const totalOrders = analytics?.totalOrders || 0;
    const avgOrderValue =
      deliveredCount > 0 ? Math.round((analytics?.totalRevenue || 0) / deliveredCount) : 0;
    const completionRate =
      totalOrders > 0 ? ((deliveredCount / totalOrders) * 100).toFixed(0) : "0";
    const cancelRate =
      totalOrders > 0
        ? (((analytics?.totalCancelledOrders || 0) / totalOrders) * 100).toFixed(1)
        : "0.0";

    return {
      peakRevenue,
      peakOrders,
      peakCancelled,
      avgOrderValue,
      completionRate,
      cancelRate,
    };
  }, [timeline, analytics]);

  const statusItems = useMemo(() => {
    const sb = analytics?.statusBreakdown || {};
    const processingCount = (sb.processing || 0) + (sb.confirmed || 0) + (sb.preparing || 0);
    return [
      { key: "pending", name: "PENDING", value: sb.pending || 0, hex: "#f59e0b", dot: "bg-amber-400", badge: "bg-amber-50 text-amber-800 border-amber-200" },
      { key: "processing", name: "PROCESSING", value: processingCount, hex: "#3b82f6", dot: "bg-blue-500", badge: "bg-blue-50 text-blue-700 border-blue-200" },
      { key: "shipped", name: "SHIPPED", value: sb.shipped || 0, hex: "#06b6d4", dot: "bg-cyan-500", badge: "bg-cyan-50 text-cyan-700 border-cyan-200" },
      { key: "delivered", name: "DELIVERED", value: sb.delivered || 0, hex: "#10b981", dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      { key: "cancelled", name: "CANCELLED", value: sb.cancelled || 0, hex: "#E10600", dot: "bg-[#E10600]", badge: "bg-red-50 text-[#E10600] border-red-200" },
    ];
  }, [analytics]);

  const activePieData = useMemo(
    () => statusItems.filter((item) => item.value > 0),
    [statusItems],
  );

  const maxProductSales = useMemo(() => {
    if (!analytics?.topProductsData?.length) return 1;
    return Math.max(...analytics.topProductsData.map((p) => p.sales), 1);
  }, [analytics]);

  const tickInterval = useMemo(() => {
    if (timeline.length <= 8) return 0;
    if (timeline.length <= 16) return 1;
    if (timeline.length <= 32) return 4;
    return Math.max(1, Math.floor(timeline.length / 8));
  }, [timeline.length]);

  const chartKeySuffix = `${preset}-${appliedCustom.from}-${appliedCustom.to}-${chartMode}`;
  const revenueChartType = chartMode === "mixed" ? "area" : chartMode;
  const ordersChartType = chartMode === "mixed" ? "line" : chartMode;
  const cancelledChartType = chartMode === "mixed" ? "bar" : chartMode;

  if (error) {
    return (
      <div className="p-6 lg:p-8">
        <div className="p-5 bg-red-50/90 text-[#E10600] rounded-[8px] border border-red-200 border-l-4 border-l-[#E10600] font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-between gap-4">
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
    <div className="space-y-7 p-6 lg:p-8 select-none relative">
      <AdminCornerTicks />

      <AdminPageHeader
        hudCode="MET // SECTOR.06"
        hudJapaneseTag={"\u30c7\u30fc\u30bf\u5206\u6790"}
        eyebrow="TELEMETRY // BUSINESS INTELLIGENCE"
        sectorNumber="06"
        title="ANALYTICS"
        japaneseTitle={"\u30c7\u30fc\u30bf\u5206\u6790\u30bb\u30f3\u30bf\u30fc"}
        subtitle={`STORE PERFORMANCE METRICS // ${analytics?.rangeLabel || "ACTIVE WINDOW"}`}
        statusLabel="MATRIX // ACTIVE"
        logLabel={"METRICS.LOG // \u7d71\u8a08\u89e3\u6790"}
        stampTopChar={"\u5206\u6790"}
        stampBottomChar={"\u7d71\u8a08"}
        stampSubLabel="MET.06"
      />

      {/* HUD Filter & Chart Mode Control Bar */}
      <m.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: CYBER_EASE }}
        className="flex flex-col gap-4 rounded-[8px] border border-slate-200/90 bg-white/95 px-5 py-4 shadow-2xs"
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          {/* Left: Quick 7D/30D/90D + Full Dropdown + Custom Date */}
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 px-2 py-0.5 text-[9px] tracking-wider text-slate-700`}
            >
              RANGE
            </span>
            <CalendarRange className="h-4 w-4 text-[#E10600] shrink-0" />

            {/* Quick 7D / 30D / 90D Buttons */}
            <div className="inline-flex items-center rounded-[6px] border border-slate-200 bg-slate-50 p-0.5">
              {QUICK_ROLLING_PRESETS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPreset(item.value)}
                  className={cn(
                    "rounded-[4px] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-all",
                    preset === item.value
                      ? "bg-slate-700 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Full Preset Dropdown */}
            <Select
              value={preset}
              onValueChange={(val) => setPreset(val as TimePreset)}
            >
              <SelectTrigger className="h-9 w-[210px] rounded-[6px] border-slate-200 bg-slate-50/70 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-800 shadow-none focus:ring-0 focus:border-[#E10600]">
                <SelectValue placeholder="Pilih Periode" />
              </SelectTrigger>
              <SelectContent className="rounded-[8px] border-slate-200 bg-white shadow-lg">
                {PRESET_OPTIONS.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    className="rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer py-2"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[8px] font-bold text-slate-600">
                        {opt.tag}
                      </span>
                      <span className="text-slate-800">{opt.label}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Custom HUD Date Range Picker */}
            {preset === "custom" && (
              <HudDateRangePicker
                from={appliedCustom.from}
                to={appliedCustom.to}
                defaultOpen={true}
                onApply={(range) => {
                  setCustomFrom(range.from);
                  setCustomTo(range.to);
                  setAppliedCustom(range);
                }}
              />
            )}
          </div>

          {/* Right: Chart Type Switcher + Active Label + Sync */}
          <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500 hidden sm:inline">
                TIPE CHART:
              </span>
              <div className="inline-flex items-center rounded-[6px] border border-slate-200 bg-slate-50 p-0.5">
                {CHART_MODES.map((mItem) => (
                  <button
                    key={mItem.value}
                    type="button"
                    onClick={() => setChartMode(mItem.value)}
                    className={cn(
                      "rounded-[4px] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-all",
                      chartMode === mItem.value
                        ? "bg-slate-700 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900",
                    )}
                  >
                    {mItem.label}
                  </button>
                ))}
              </div>
            </div>

            {!isLoading && analytics?.rangeLabel && (
              <span className="rounded-[6px] border border-slate-200 bg-slate-100/80 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                ACTIVE: <span className="text-slate-900 font-black">{analytics.rangeLabel}</span>
              </span>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchAnalytics(true)}
              disabled={isLoading || isRefreshing}
              className="h-9 rounded-[6px] border-slate-200 bg-white px-3.5 font-mono text-[10px] font-bold uppercase text-slate-700 hover:border-slate-400 hover:bg-slate-100 hover:text-slate-950 transition-all shadow-none inline-flex items-center justify-center"
            >
              <span className="inline-flex items-center justify-center gap-1.5 leading-none">
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 block origin-center",
                    isRefreshing && "animate-spin",
                  )}
                />
                <span className="leading-none tracking-wider -mr-[0.05em]">SYNC</span>
              </span>
            </Button>
          </div>
        </div>

        {/* Report Export Bar (CSV / XLSX / PDF) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`${audiowide.className} rounded-[4px] bg-slate-950 px-2 py-0.5 text-[9px] tracking-wider text-[#FFE600]`}
            >
              EXPORT
            </span>
            <Download className="h-3.5 w-3.5 text-[#E10600]" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
              DATASET:
            </span>
            <Select
              value={exportType}
              onValueChange={(val) =>
                setExportType(val as "transactions" | "products" | "customers" | "inventory")
              }
            >
              <SelectTrigger className="h-8 w-[180px] rounded-[6px] border-slate-200 bg-slate-50/70 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800 shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="transactions" className="font-mono text-xs uppercase">
                  Transactions
                </SelectItem>
                <SelectItem value="products" className="font-mono text-xs uppercase">
                  Products Sales
                </SelectItem>
                <SelectItem value="customers" className="font-mono text-xs uppercase">
                  Customers (Masked)
                </SelectItem>
                <SelectItem value="inventory" className="font-mono text-xs uppercase">
                  Inventory &amp; Stock
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["csv", "xlsx", "pdf"] as const).map((fmt) => (
              <Button
                key={fmt}
                type="button"
                variant="outline"
                size="sm"
                disabled={exportingFormat !== null}
                onClick={() => void handleExportReport(fmt)}
                className="h-8 rounded-[6px] border-slate-200 bg-white px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700 hover:border-[#E10600] hover:text-[#E10600]"
              >
                {exportingFormat === fmt ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5 shrink-0 origin-center" />
                ) : fmt === "xlsx" ? (
                  <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
                ) : fmt === "pdf" ? (
                  <FileText className="h-3.5 w-3.5 mr-1.5 text-[#E10600]" />
                ) : (
                  <Download className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
                )}
                {fmt.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>
      </m.div>

      {/* KPI Cards (4 Columns, Spacious Layout, Soft Slate Badges) */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.06, ease: CYBER_EASE }}
        className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4"
      >
        {/* Revenue */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-300 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#FFE600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 pt-4 px-6 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[8px] px-1.5 py-0.5`}>
                REV
              </span>
              <CardTitle className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">
                Revenue
              </CardTitle>
            </div>
            <div className="p-2 bg-emerald-50/90 border border-emerald-200/80 rounded-[6px]">
              <DollarSign className="h-3.5 w-3.5 text-emerald-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-5 px-6 pb-5 space-y-3">
            {isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-7 w-28 rounded-[6px]" />
                <Skeleton className="h-4 w-32 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xl 2xl:text-2xl font-black text-slate-900 font-mono tracking-tight">
                    {formatPrice(analytics?.totalRevenue || 0)}
                  </div>
                  <DeltaBadge value={analytics?.deltas?.revenue} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                  <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    DELIVERED // {"\u78ba\u5b9a\u58f2\u4e0a"}
                  </p>
                  <span className="rounded-[4px] bg-slate-100 border border-slate-200/80 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-700 uppercase">
                    AOV: {formatPrice(stats.avgOrderValue)}
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Total Orders */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-300 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 pt-4 px-6 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[8px] px-1.5 py-0.5`}>
                ORD
              </span>
              <CardTitle className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">
                Total Orders
              </CardTitle>
            </div>
            <div className="p-2 bg-blue-50/90 border border-blue-200/80 rounded-[6px]">
              <ShoppingCart className="h-3.5 w-3.5 text-blue-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-5 px-6 pb-5 space-y-3">
            {isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-7 w-16 rounded-[6px]" />
                <Skeleton className="h-4 w-32 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                    {String(analytics?.totalOrders || 0).padStart(2, "0")}
                  </div>
                  <DeltaBadge value={analytics?.deltas?.orders} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                  <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    ORDERS // {"\u7d2f\u8a08\u6ce8\u6587"}
                  </p>
                  <span className="rounded-[4px] bg-slate-100 border border-slate-200/80 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-700 uppercase">
                    DONE: {stats.completionRate}%
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* New Customers */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-300 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-slate-400 transition-all duration-300 group-hover:w-full group-hover:bg-[#E10600]" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 pt-4 px-6 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[8px] px-1.5 py-0.5`}>
                USR
              </span>
              <CardTitle className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">
                New Customers
              </CardTitle>
            </div>
            <div className="p-2 bg-indigo-50/90 border border-indigo-200/80 rounded-[6px]">
              <Users className="h-3.5 w-3.5 text-indigo-700" />
            </div>
          </CardHeader>
          <CardContent className="pt-5 px-6 pb-5 space-y-3">
            {isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-7 w-16 rounded-[6px]" />
                <Skeleton className="h-4 w-32 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                    {String(analytics?.totalCustomers || 0).padStart(2, "0")}
                  </div>
                  <DeltaBadge value={analytics?.deltas?.customers} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                  <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    SIGNUPS // {"\u65b0\u898f\u9867\u5ba2"}
                  </p>
                  <span className="rounded-[4px] bg-slate-100 border border-slate-200/80 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-600 uppercase">
                    ACTIVE COHORT
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Cancelled Orders */}
        <Card className="group relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 transition-all duration-300 hover:border-slate-300 hover:shadow-md">
          <span className="absolute top-0 left-0 h-[3px] w-14 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 pt-4 px-6 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[8px] px-1.5 py-0.5`}>
                CXL
              </span>
              <CardTitle className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">
                Cancelled
              </CardTitle>
            </div>
            <div className="p-2 bg-red-50/90 border border-red-200/80 rounded-[6px]">
              <XCircle className="h-3.5 w-3.5 text-[#E10600]" />
            </div>
          </CardHeader>
          <CardContent className="pt-5 px-6 pb-5 space-y-3">
            {isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-7 w-16 rounded-[6px]" />
                <Skeleton className="h-4 w-32 rounded-[6px]" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-2xl font-black text-[#E10600] font-mono tracking-tight">
                    {String(analytics?.totalCancelledOrders || 0).padStart(2, "0")}
                  </div>
                  <DeltaBadge value={analytics?.deltas?.cancelled} inverse />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                  <p className="font-mono text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    CANCELLED // {"\u53d6\u6d88\u4ef6\u6570"}
                  </p>
                  <span className="rounded-[4px] bg-slate-100 border border-slate-200/80 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-700 uppercase">
                    RATE: {stats.cancelRate}%
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* Row 1 Charts: Revenue Trend & Orders Volume */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.1, ease: CYBER_EASE }}
        className="grid gap-6 xl:grid-cols-2"
      >
        {/* 1. Revenue Trend (Area / Line / Bar) */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                {revenueChartType.toUpperCase()}
              </span>
              <DollarSign className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              REVENUE TREND <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u58f2\u4e0a\u63a8\u79fb"}
              </span>
            </CardTitle>
            {!isLoading && (
              <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 uppercase">
                PEAK: {formatPrice(stats.peakRevenue)}
              </span>
            )}
          </CardHeader>
          <CardContent className="pt-6 px-6 pb-6">
            {isLoading ? (
              <Skeleton className="h-[270px] w-full rounded-[6px]" />
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                {revenueChartType === "line" ? (
                  <LineChart key={`rev-line-${chartKeySuffix}`} data={timeline}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [formatPrice(Number(value ?? 0)), "REVENUE"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      name="REVENUE"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      dot={timeline.length <= 31 ? { r: 2.5, fill: "#10b981", strokeWidth: 0 } : false}
                      isAnimationActive={false}
                      activeDot={{ r: 5, fill: "#10b981", stroke: "#fff", strokeWidth: 2 }}
                    />
                  </LineChart>
                ) : revenueChartType === "bar" ? (
                  <BarChart key={`rev-bar-${chartKeySuffix}`} data={timeline}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      cursor={{ fill: "#f8fafc" }}
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [formatPrice(Number(value ?? 0)), "REVENUE"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="revenue"
                      name="REVENUE"
                      fill="#10b981"
                      fillOpacity={0.85}
                      radius={[4, 4, 0, 0]}
                      barSize={timeline.length > 40 ? 6 : 16}
                      isAnimationActive={false}
                    />
                  </BarChart>
                ) : (
                  <AreaChart key={`rev-area-${chartKeySuffix}`} data={timeline}>
                    <defs>
                      <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [formatPrice(Number(value ?? 0)), "REVENUE"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="REVENUE"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#revenueAreaGrad)"
                      isAnimationActive={false}
                      activeDot={{ r: 5, fill: "#10b981", stroke: "#fff", strokeWidth: 2 }}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* 2. Orders Volume (Line / Area / Bar) */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                {ordersChartType.toUpperCase()}
              </span>
              <TrendingUp className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ORDERS VOLUME <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u6ce8\u6587\u63a8\u79fb"}
              </span>
            </CardTitle>
            {!isLoading && (
              <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 uppercase">
                PEAK: {stats.peakOrders} ORD
              </span>
            )}
          </CardHeader>
          <CardContent className="pt-6 px-6 pb-6">
            {isLoading ? (
              <Skeleton className="h-[270px] w-full rounded-[6px]" />
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                {ordersChartType === "area" ? (
                  <AreaChart key={`ord-area-${chartKeySuffix}`} data={timeline}>
                    <defs>
                      <linearGradient id="ordersAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [Number(value ?? 0), "ORDERS"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Area
                      type="monotone"
                      dataKey="orders"
                      name="ORDERS"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#ordersAreaGrad)"
                      isAnimationActive={false}
                      activeDot={{ r: 5, fill: "#E10600", stroke: "#fff", strokeWidth: 2 }}
                    />
                  </AreaChart>
                ) : ordersChartType === "bar" ? (
                  <BarChart key={`ord-bar-${chartKeySuffix}`} data={timeline}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      cursor={{ fill: "#f8fafc" }}
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [Number(value ?? 0), "ORDERS"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="orders"
                      name="ORDERS"
                      fill="#2563eb"
                      fillOpacity={0.85}
                      radius={[4, 4, 0, 0]}
                      barSize={timeline.length > 40 ? 6 : 16}
                      isAnimationActive={false}
                    />
                  </BarChart>
                ) : (
                  <LineChart key={`ord-line-${chartKeySuffix}`} data={timeline}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [Number(value ?? 0), "ORDERS"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Line
                      type="monotone"
                      dataKey="orders"
                      name="ORDERS"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      dot={timeline.length <= 31 ? { r: 2.5, fill: "#2563eb", strokeWidth: 0 } : false}
                      isAnimationActive={false}
                      activeDot={{ r: 5, fill: "#E10600", stroke: "#fff", strokeWidth: 2 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* Row 2 Charts: Cancelled Orders & Customer Growth (Composed) */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.14, ease: CYBER_EASE }}
        className="grid gap-6 xl:grid-cols-2"
      >
        {/* 3. Cancelled Orders Trend */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                {cancelledChartType.toUpperCase()}
              </span>
              <XCircle className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              CANCELLED ORDERS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u6ce8\u6587\u53d6\u6d88\u5c65\u6b74"}
              </span>
            </CardTitle>
            {!isLoading && (
              <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 uppercase">
                MAX: {stats.peakCancelled} / BUCKET
              </span>
            )}
          </CardHeader>
          <CardContent className="pt-6 px-6 pb-6">
            {isLoading ? (
              <Skeleton className="h-[270px] w-full rounded-[6px]" />
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                {cancelledChartType === "line" ? (
                  <LineChart key={`cxl-line-${chartKeySuffix}`} data={timeline}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [Number(value ?? 0), "CANCELLED"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Line
                      type="monotone"
                      dataKey="cancelled"
                      name="CANCELLED"
                      stroke="#E10600"
                      strokeWidth={2.5}
                      dot={timeline.length <= 31 ? { r: 2.5, fill: "#E10600", strokeWidth: 0 } : false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                ) : cancelledChartType === "area" ? (
                  <AreaChart key={`cxl-area-${chartKeySuffix}`} data={timeline}>
                    <defs>
                      <linearGradient id="cxlAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#E10600" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#E10600" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [Number(value ?? 0), "CANCELLED"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Area
                      type="monotone"
                      dataKey="cancelled"
                      name="CANCELLED"
                      stroke="#E10600"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#cxlAreaGrad)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                ) : (
                  <BarChart key={`cxl-bar-${chartKeySuffix}`} data={timeline}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bucketKey"
                      tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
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
                      cursor={{ fill: "#f8fafc" }}
                      labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                      formatter={(value) => [Number(value ?? 0), "CANCELLED"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="cancelled"
                      name="CANCELLED"
                      fill="#E10600"
                      fillOpacity={0.85}
                      radius={[4, 4, 0, 0]}
                      barSize={timeline.length > 40 ? 6 : 16}
                      isAnimationActive={false}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* 4. ComposedChart: Customer Growth (New Signups Bar + Cumulative Line) */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-slate-400" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                COMBO
              </span>
              <Users className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              CUSTOMER GROWTH <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u65b0\u898f\u9867\u5ba2\u63a8\u79fb"}
              </span>
            </CardTitle>
            {!isLoading && (
              <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 uppercase">
                TOTAL: +{analytics?.totalCustomers || 0} USERS
              </span>
            )}
          </CardHeader>
          <CardContent className="pt-6 px-6 pb-6">
            {isLoading ? (
              <Skeleton className="h-[270px] w-full rounded-[6px]" />
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                <ComposedChart key={`usr-${chartKeySuffix}`} data={enrichedTimeline}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="bucketKey"
                    tickFormatter={(k) => labelByKey.get(String(k))?.label || String(k)}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    interval={tickInterval}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    width={34}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                    axisLine={false}
                    tickLine={false}
                    width={34}
                  />
                  <Tooltip
                    labelFormatter={(k) => labelByKey.get(String(k))?.fullLabel || String(k)}
                    contentStyle={HUD_TOOLTIP_STYLE}
                  />
                  <Legend
                    wrapperStyle={{
                      paddingTop: "8px",
                      fontSize: "10px",
                      fontWeight: 700,
                      fontFamily: "monospace",
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="customers"
                    name="NEW SIGNUPS"
                    fill="#6366f1"
                    fillOpacity={0.85}
                    radius={[4, 4, 0, 0]}
                    barSize={timeline.length > 40 ? 6 : 14}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeCustomers"
                    name="CUMULATIVE"
                    stroke="#475569"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </m.div>

      {/* Row 3: Donut / Pie Chart (Order Status) + Horizontal BarChart & Product Leaderboard */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.18, ease: CYBER_EASE }}
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* 5. Donut / PieChart: Order Status Distribution (5 Cols) */}
        <Card className="lg:col-span-5 relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95 flex flex-col">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-slate-400" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                DONUT
              </span>
              <PieChartIcon className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ORDER STATUS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u6ce8\u6587\u72b6\u6cc1"}
              </span>
            </CardTitle>
            <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600 uppercase">
              {analytics?.totalOrders || 0} TOTAL
            </span>
          </CardHeader>
          <CardContent className="p-6 flex-1 flex flex-col justify-between gap-5">
            {isLoading ? (
              <Skeleton className="h-[260px] w-full rounded-[6px]" />
            ) : activePieData.length > 0 ? (
              <>
                <div className="relative h-[220px] w-full">
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart key={`pie-${chartKeySuffix}`}>
                      <Pie
                        data={activePieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={3}
                        isAnimationActive={false}
                      >
                        {activePieData.map((entry) => (
                          <Cell key={`pie-cell-${entry.key}`} fill={entry.hex} stroke="#ffffff" strokeWidth={2} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [`${Number(value ?? 0)} ORDERS`, String(name)]}
                        contentStyle={HUD_TOOLTIP_STYLE}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-slate-400">
                      ORDERS
                    </span>
                    <span className="font-mono text-xl font-black text-slate-800">
                      {String(analytics?.totalOrders || 0).padStart(2, "0")}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  {statusItems.map((st) => (
                    <div
                      key={st.key}
                      className={cn(
                        "flex items-center justify-between gap-1.5 rounded-[6px] border px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase",
                        st.badge,
                      )}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span className={cn("h-2 w-2 rounded-full shrink-0", st.dot)} />
                        <span className="truncate">{st.name}</span>
                      </span>
                      <span className="font-black">{st.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[260px] items-center justify-center rounded-[6px] border border-dashed border-slate-200 bg-slate-50/50">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  NO ORDERS IN WINDOW // {"\u30c7\u30fc\u30bf\u306a\u3057"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 6. Horizontal BarChart + Spacious Product Breakdown (7 Cols) */}
        <Card className="lg:col-span-7 relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#FFE600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 py-4 px-6 flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} rounded-[4px] bg-slate-100 border border-slate-200 text-slate-700 text-[9px] px-2 py-0.5 mr-2.5`}
              >
                H-BAR
              </span>
              <Package className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              TOP SELLING PRODUCTS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                {"\u58f2\u4e0a\u4e0a\u4f4d\u5546\u54c1"}
              </span>
            </CardTitle>
            <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 uppercase">
              UNITS SOLD &amp; REVENUE
            </span>
          </CardHeader>
          <CardContent className="p-6">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-[6px]" />
                ))}
              </div>
            ) : analytics?.topProductsData && analytics.topProductsData.length > 0 ? (
              <div className="space-y-5">
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart
                    key={`top-prod-${chartKeySuffix}`}
                    data={analytics.topProductsData}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: "#64748b", fontWeight: 700, fontFamily: "monospace" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={140}
                      tick={{ fontSize: 11, fill: "#334155", fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(val) =>
                        String(val).length > 17 ? `${String(val).substring(0, 17)}...` : String(val)
                      }
                    />
                    <Tooltip
                      cursor={{ fill: "#f8fafc" }}
                      formatter={(value) => [`${Number(value ?? 0)} PCS`, "SOLD"]}
                      contentStyle={HUD_TOOLTIP_STYLE}
                    />
                    <Bar
                      dataKey="sales"
                      name="UNITS SOLD"
                      radius={[0, 4, 4, 0]}
                      barSize={18}
                      isAnimationActive={false}
                    >
                      {analytics.topProductsData.map((entry, idx) => (
                        <Cell
                          key={`cell-${entry.name}-${idx}`}
                          fill={BAR_PALETTE[idx % BAR_PALETTE.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>

                <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-slate-100">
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
                                `${audiowide.className} rounded-[4px] border px-1.5 py-0.5 text-[9px] shrink-0`,
                                index === 0
                                  ? "bg-red-50 border-red-200 text-[#E10600]"
                                  : index === 1
                                    ? "bg-amber-50 border-amber-200 text-amber-800"
                                    : "bg-slate-100 border-slate-200 text-slate-700",
                              )}
                            >
                              #{String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="text-xs font-bold text-slate-800 truncate">
                              {product.name}
                            </span>
                          </div>
                          <span className="rounded-[4px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 shrink-0">
                            {product.sales} PCS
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
                                  : "bg-slate-500",
                            )}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex h-[260px] items-center justify-center rounded-[6px] border border-dashed border-slate-200 bg-slate-50/50">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  NO PRODUCT SALES IN WINDOW // {"\u30c7\u30fc\u30bf\u306a\u3057"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </m.div>
    </div>
  );
}