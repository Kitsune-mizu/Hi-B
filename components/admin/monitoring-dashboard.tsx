"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { audiowide } from "@/lib/fonts";
import {
  Activity,
  BarChart2,
  Cpu,
  Database,
  ExternalLink,
  GitBranch,
  Layers,
  Radio,
  RefreshCw,
  ShieldAlert,
  Terminal,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CyberHudLines } from "@/components/ui/neo-tokyo-accents";
import { cn } from "@/lib/utils";
import { ResilienceReconciliationPanel } from "@/components/admin/resilience-reconciliation-panel";

interface IntegrationMetric {
  label: string;
  value: string;
}

interface IntegrationItem {
  id: string;
  name: string;
  japanese: string;
  role: string;
  status: "connected" | "active-exporter" | "standby";
  endpointPreview: string;
  dashboardUrl: string | null;
  envHint: string;
  metrics: IntegrationMetric[];
}

interface MonitoringPayload {
  timestamp: string;
  runtime: {
    nodeVersion: string;
    platform: string;
    uptimeSec: number;
    heapUsedMb: number;
    heapTotalMb: number;
    rssMb: number;
    heapRatioPct: number;
    apiLatencyMs: number;
    dbLatencyMs: number;
    dbHealthy: boolean;
  };
  counters: {
    activeProductsCount: number;
    recentOrdersCount: number;
    recentErrorCount: number;
  };
  integrations: IntegrationItem[];
}

interface TelemetrySample {
  time: string;
  dbMs: number;
  apiMs: number;
  heapMb: number;
}

interface Point2D {
  x: number;
  y: number;
}

const POLL_INTERVAL_MS = 5_000;
const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

const DEFAULT_CHART_W = 1040;
const CHART_H = 196;
const PAD_L = 36;
const PAD_R = 14;
const PAD_T = 16;
const PAD_B = 26;
const PLOT_H = CHART_H - PAD_T - PAD_B;

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

function buildSmoothWavePath(points: Point2D[]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = ((curr.x + next.x) / 2).toFixed(1);
    d += ` C ${midX} ${curr.y.toFixed(1)}, ${midX} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }
  return d;
}

function buildAreaFillPath(points: Point2D[], baselineY: number): string {
  if (points.length === 0) return "";
  const line = buildSmoothWavePath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

export function MonitoringDashboard() {
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<MonitoringPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [chartStyle, setChartStyle] = useState<"wave" | "bars">("wave");
  const [history, setHistory] = useState<TelemetrySample[]>([]);
  const [chartWidth, setChartWidth] = useState<number>(DEFAULT_CHART_W);

  const chartBoxRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef<boolean>(false);

  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextWidth = Math.max(320, Math.round(entry.contentRect.width));
      setChartWidth((prev) => (prev !== nextWidth ? nextWidth : prev));
    });

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [chartStyle]);

  const fetchMetrics = useCallback(async (manual = false) => {
    if (inFlightRef.current) return;
    if (!manual && typeof document !== "undefined" && document.visibilityState !== "visible") {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightRef.current = true;
    if (manual) setRefreshing(true);

    try {
      const res = await fetch("/api/admin/monitoring", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && json?.data) {
        const next: MonitoringPayload = json.data;
        setData(next);
        const label = new Date(next.timestamp).toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        });
        setHistory((prev) => [
          ...prev.slice(-11),
          {
            time: label,
            dbMs: next.runtime.dbLatencyMs,
            apiMs: next.runtime.apiLatencyMs,
            heapMb: next.runtime.heapUsedMb,
          },
        ]);
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        // Abaikan gangguan jaringan sementara
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchMetrics(false);
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchMetrics(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    const interval = window.setInterval(() => {
      void fetchMetrics(false);
    }, POLL_INTERVAL_MS);

    return () => {
      abortRef.current?.abort();
      inFlightRef.current = false;
      document.removeEventListener("visibilitychange", handleVisibility);
      window.clearInterval(interval);
    };
  }, [fetchMetrics]);

  const getStackIcon = (id: string) => {
    switch (id) {
      case "sentry":
        return <ShieldAlert className="h-4 w-4 text-[#E10600]" />;
      case "opentelemetry":
        return <Radio className="h-4 w-4 text-slate-800" />;
      case "jaeger":
        return <GitBranch className="h-4 w-4 text-sky-600" />;
      case "prometheus":
        return <Activity className="h-4 w-4 text-amber-600" />;
      default:
        return <Layers className="h-4 w-4 text-emerald-600" />;
    }
  };

  const samples: TelemetrySample[] = useMemo(() => {
    if (history.length >= 12) return history;
    const padCount = 12 - history.length;
    const emptyPad = Array.from({ length: padCount }, () => ({
      time: "--:--:--",
      dbMs: 0,
      apiMs: 0,
      heapMb: 0,
    }));
    return [...emptyPad, ...history];
  }, [history]);

  const activeIndex = hoveredIdx !== null ? hoveredIdx : samples.length - 1;
  const activeSample = samples[activeIndex] ?? samples[samples.length - 1];

  const chartGeometry = useMemo(() => {
    const plotW = Math.max(240, chartWidth - PAD_L - PAD_R);
    const peak = samples.reduce(
      (max, item) => Math.max(max, item.dbMs, item.apiMs),
      120,
    );
    const maxMs = Math.ceil(peak / 50) * 50;
    const baselineY = PAD_T + PLOT_H;
    const stepX = plotW / Math.max(1, samples.length - 1);

    const dbPoints: Point2D[] = samples.map((s, idx) => ({
      x: PAD_L + idx * stepX,
      y: baselineY - (Math.min(maxMs, Math.max(0, s.dbMs)) / maxMs) * PLOT_H,
    }));

    const apiPoints: Point2D[] = samples.map((s, idx) => ({
      x: PAD_L + idx * stepX,
      y: baselineY - (Math.min(maxMs, Math.max(0, s.apiMs)) / maxMs) * PLOT_H,
    }));

    const target100Y =
      baselineY - (Math.min(maxMs, 100) / maxMs) * PLOT_H;
    const midY = PAD_T + PLOT_H / 2;

    return {
      plotW,
      maxMs,
      baselineY,
      target100Y,
      midY,
      dbPoints,
      apiPoints,
      dbLinePath: buildSmoothWavePath(dbPoints),
      dbAreaPath: buildAreaFillPath(dbPoints, baselineY),
      apiLinePath: buildSmoothWavePath(apiPoints),
      apiAreaPath: buildAreaFillPath(apiPoints, baselineY),
    };
  }, [samples, chartWidth]);

  const kpiSparklinePath = useMemo(() => {
    const recent = samples.slice(-8);
    const maxVal = recent.reduce((mVal, s) => Math.max(mVal, s.dbMs), 80);
    const pts: Point2D[] = recent.map((s, i) => ({
      x: 4 + (i / Math.max(1, recent.length - 1)) * 88,
      y: 24 - (Math.min(maxVal, Math.max(0, s.dbMs)) / maxVal) * 20,
    }));
    return buildSmoothWavePath(pts);
  }, [samples]);

  const heapRatioPct = Math.min(100, Math.max(0, data?.runtime.heapRatioPct ?? 0));
  const heapRatio = heapRatioPct / 100;
  const ringRadius = 21;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - heapRatio);

  const heapUsedMb = data?.runtime.heapUsedMb ?? 0;
  const heapTotalMb = Math.max(heapUsedMb, data?.runtime.heapTotalMb ?? 1);
  const rssMb = Math.max(heapTotalMb, data?.runtime.rssMb ?? 1);
  const heapFreeMb = Math.max(0, Math.round((heapTotalMb - heapUsedMb) * 10) / 10);
  const externalRssMb = Math.max(0, Math.round((rssMb - heapTotalMb) * 10) / 10);

  const heapUsedShare = Math.min(100, Math.round((heapUsedMb / rssMb) * 100));
  const heapFreeShare = Math.min(100 - heapUsedShare, Math.round((heapFreeMb / rssMb) * 100));
  const externalShare = Math.max(0, 100 - heapUsedShare - heapFreeShare);

  return (
    <div className="space-y-6">
      {/* Top Runtime KPI Cards dengan Mini Visual */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: DB Span + Sparkline */}
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.02, ease: EASE_OUT_EXPO }}
          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
          className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
        >
          <span className="absolute top-0 left-0 h-[2px] w-10 bg-[#E10600]" />
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              SUPABASE DB SPAN
            </span>
            <Database className="h-4 w-4 text-[#E10600]" />
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2">
                <span className={`${audiowide.className} text-2xl text-slate-950`}>
                  {loading ? "--" : `${data?.runtime.dbLatencyMs ?? 0} ms`}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase",
                    data?.runtime.dbHealthy
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-red-50 text-[#E10600] border border-red-200",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      data?.runtime.dbHealthy ? "bg-emerald-600" : "bg-[#E10600]",
                    )}
                  />
                  {data?.runtime.dbHealthy ? "UP" : "CHK"}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-mono text-slate-500">
                API: {data?.runtime.apiLatencyMs ?? 0} ms
              </p>
            </div>

            <svg
              viewBox="0 0 96 28"
              className="h-8 w-24 shrink-0 overflow-visible"
              aria-hidden="true"
            >
              <path
                d={kpiSparklinePath}
                fill="none"
                stroke="#E10600"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </m.div>

        {/* KPI 2: Node Heap + Radial Ring Gauge */}
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.06, ease: EASE_OUT_EXPO }}
          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
          className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
        >
          <span className="absolute top-0 left-0 h-[2px] w-10 bg-slate-900" />
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              NODE HEAP / RSS
            </span>
            <Cpu className="h-4 w-4 text-slate-700" />
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className={`${audiowide.className} text-2xl text-slate-950`}>
                  {loading ? "--" : `${heapUsedMb} MB`}
                </span>
              </div>
              <p className="mt-1 text-[11px] font-mono text-slate-500">
                Total: {data?.runtime.heapTotalMb ?? 0} MB
              </p>
            </div>

            <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 52 52" className="h-12 w-12 -rotate-90">
                <circle
                  cx="26"
                  cy="26"
                  r={ringRadius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="4.5"
                />
                <m.circle
                  cx="26"
                  cy="26"
                  r={ringRadius}
                  fill="none"
                  stroke="#E10600"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
                />
              </svg>
              <span className="absolute font-mono text-[9px] font-black text-slate-900">
                {heapRatioPct}%
              </span>
            </div>
          </div>
        </m.div>

        {/* KPI 3: Uptime + Heartbeat Wave */}
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.1, ease: EASE_OUT_EXPO }}
          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
          className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
        >
          <span className="absolute top-0 left-0 h-[2px] w-10 bg-emerald-600" />
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              RUNTIME UPTIME
            </span>
            <Terminal className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div>
              <span className={`${audiowide.className} text-2xl text-slate-950`}>
                {loading ? "--" : formatUptime(data?.runtime.uptimeSec ?? 0)}
              </span>
              <p className="mt-1.5 text-[11px] font-mono text-slate-500">
                {data?.runtime.nodeVersion ?? "Node"} {"//"} {data?.runtime.platform ?? "win32"}
              </p>
            </div>

            <svg viewBox="0 0 76 28" className="h-7 w-20 shrink-0" aria-hidden="true">
              <m.path
                d="M 2 16 L 18 16 L 24 6 L 31 24 L 38 4 L 44 20 L 50 16 L 74 16"
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={prefersReducedMotion ? false : { pathLength: 0.3, opacity: 0.6 }}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { pathLength: [0.35, 1, 0.35], opacity: [0.65, 1, 0.65] }
                }
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
              />
            </svg>
          </div>
        </m.div>

        {/* KPI 4: Prometheus Scrape */}
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.14, ease: EASE_OUT_EXPO }}
          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
          className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
        >
          <span className="absolute top-0 left-0 h-[2px] w-10 bg-[#FFE600]" />
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              PROMETHEUS SCRAPE
            </span>
            <Activity className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void fetchMetrics(true)}
              disabled={refreshing}
              className="h-8 rounded-[6px] border-slate-300 text-xs font-bold active:scale-95 transition-transform"
            >
              <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5 shrink-0 origin-center", refreshing && "animate-spin")} />
              Sync Now
            </Button>
            <a
              href="/api/admin/monitoring?format=prometheus"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[6px] border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[10px] font-bold text-slate-700 transition-colors"
            >
              /metrics
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="mt-2 text-[11px] font-mono text-slate-500 flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Auto-poll 5s {"//"} Anti-Leak Guard</span>
          </p>
        </m.div>
      </div>

      {/* Main Interactive Line & Bar Telemetry Chart (Full Left-to-Right Justified) */}
      <m.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.16, ease: EASE_OUT_EXPO }}
        className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs"
      >
        <CyberHudLines code="OTEL // SPAN-STREAM" japaneseTag="リアルタイム計測" hideVerticalRail />

        {!prefersReducedMotion && refreshing && (
          <m.div
            initial={{ x: "-100%" }}
            animate={{ x: "200%" }}
            transition={{ duration: 0.9, ease: "easeInOut" }}
            className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/2 bg-gradient-to-r from-transparent via-[#E10600] to-transparent"
          />
        )}

        <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-[#E10600] uppercase">
                LIVE TELEMETRY WATERFALL
              </span>
              <span className="rounded-[4px] bg-slate-950 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFE600]">
                {activeSample.time}
              </span>
            </div>
            <h3 className="text-base font-black tracking-tight text-slate-950 uppercase mt-0.5">
              DB &amp; API Latency Samples
            </h3>
          </div>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-2 sm:gap-3 font-mono text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-slate-50 px-2.5 py-1">
              <span className="h-2 w-2 rounded-[2px] bg-[#E10600]" />
              DB: <strong className="text-slate-950">{activeSample.dbMs}ms</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-slate-50 px-2.5 py-1">
              <span className="h-2 w-2 rounded-[2px] bg-slate-800" />
              API: <strong className="text-slate-950">{activeSample.apiMs}ms</strong>
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-[6px] border border-slate-200 bg-slate-50 px-2.5 py-1">
              HEAP: <strong className="text-slate-950">{activeSample.heapMb}MB</strong>
            </span>

            <div className="inline-flex rounded-[7px] border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setChartStyle("wave")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-[10px] font-bold transition-colors",
                  chartStyle === "wave"
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-500 hover:text-slate-900",
                )}
              >
                <TrendingUp className="h-3 w-3 text-[#E10600]" />
                Wave
              </button>
              <button
                type="button"
                onClick={() => setChartStyle("bars")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-[10px] font-bold transition-colors",
                  chartStyle === "bars"
                    ? "bg-white text-slate-950 shadow-2xs"
                    : "text-slate-500 hover:text-slate-900",
                )}
              >
                <BarChart2 className="h-3 w-3 text-slate-700" />
                Bars
              </button>
            </div>
          </div>
        </div>

        <div ref={chartBoxRef} className="w-full">
          {chartStyle === "wave" ? (
            <svg
              viewBox={`0 0 ${chartWidth} ${CHART_H}`}
              className="block w-full h-48 sm:h-52 select-none"
              role="img"
              aria-label="DB and API latency line chart"
            >
              <defs>
                <linearGradient id="hibiDbAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E10600" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#E10600" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="hibiApiAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              <line
                x1={PAD_L}
                y1={PAD_T}
                x2={chartWidth - PAD_R}
                y2={PAD_T}
                stroke="#f1f5f9"
                strokeWidth="1"
              />
              <text
                x={PAD_L - 6}
                y={PAD_T + 3}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[9px]"
              >
                {chartGeometry.maxMs}m
              </text>

              <line
                x1={PAD_L}
                y1={chartGeometry.midY}
                x2={chartWidth - PAD_R}
                y2={chartGeometry.midY}
                stroke="#f1f5f9"
                strokeWidth="1"
              />
              <text
                x={PAD_L - 6}
                y={chartGeometry.midY + 3}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[9px]"
              >
                {Math.round(chartGeometry.maxMs / 2)}m
              </text>

              <line
                x1={PAD_L}
                y1={chartGeometry.target100Y}
                x2={chartWidth - PAD_R}
                y2={chartGeometry.target100Y}
                stroke="#fecaca"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={chartWidth - PAD_R}
                y={chartGeometry.target100Y - 4}
                textAnchor="end"
                className="fill-red-400 font-mono text-[8px] font-bold"
              >
                100MS LIMIT
              </text>

              <line
                x1={PAD_L}
                y1={chartGeometry.baselineY}
                x2={chartWidth - PAD_R}
                y2={chartGeometry.baselineY}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <text
                x={PAD_L - 6}
                y={chartGeometry.baselineY + 3}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[9px]"
              >
                0m
              </text>

              <path d={chartGeometry.apiAreaPath} fill="url(#hibiApiAreaGrad)" />
              <path d={chartGeometry.dbAreaPath} fill="url(#hibiDbAreaGrad)" />

              <path
                d={chartGeometry.apiLinePath}
                fill="none"
                stroke="#1e293b"
                strokeWidth="2"
                strokeLinecap="round"
              />

              <path
                d={chartGeometry.dbLinePath}
                fill="none"
                stroke="#E10600"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {chartGeometry.dbPoints[activeIndex] && (
                <line
                  x1={chartGeometry.dbPoints[activeIndex].x}
                  y1={PAD_T}
                  x2={chartGeometry.dbPoints[activeIndex].x}
                  y2={chartGeometry.baselineY}
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}

              {samples.map((sample, idx) => {
                const dbPt = chartGeometry.dbPoints[idx];
                const apiPt = chartGeometry.apiPoints[idx];
                const isSelected = idx === activeIndex;
                const colWidth = chartGeometry.plotW / samples.length;

                return (
                  <g key={`node-${idx}`}>
                    <circle
                      cx={apiPt.x}
                      cy={apiPt.y}
                      r={isSelected ? 4 : 2.5}
                      fill="#1e293b"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />

                    <circle
                      cx={dbPt.x}
                      cy={dbPt.y}
                      r={isSelected ? 5 : 3}
                      fill="#E10600"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />

                    <text
                      x={dbPt.x}
                      y={CHART_H - 6}
                      textAnchor="middle"
                      className={cn(
                        "font-mono text-[9px]",
                        isSelected ? "fill-slate-950 font-bold" : "fill-slate-400",
                      )}
                    >
                      {sample.dbMs > 0 ? `${sample.dbMs}m` : "--"}
                    </text>

                    <rect
                      x={dbPt.x - colWidth / 2}
                      y={PAD_T}
                      width={colWidth}
                      height={PLOT_H + PAD_B}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>
          ) : (
            <div className="w-full grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-48 pt-4 border-b border-slate-200/80 pb-2">
              {samples.map((sample, idx) => {
                const dbScale =
                  sample.dbMs > 0
                    ? Math.min(1, Math.max(0.08, sample.dbMs / chartGeometry.maxMs))
                    : 0.06;
                const apiScale =
                  sample.apiMs > 0
                    ? Math.min(1, Math.max(0.08, sample.apiMs / chartGeometry.maxMs))
                    : 0.06;
                const isSelected = idx === activeIndex;

                return (
                  <button
                    key={`bar-${idx}`}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 h-full justify-end rounded-[6px] px-1 pt-1 transition-colors outline-none",
                      isSelected ? "bg-slate-100/90" : "hover:bg-slate-50",
                    )}
                  >
                    <div className="w-full flex items-end justify-center gap-1 h-32">
                      <m.div
                        initial={prefersReducedMotion ? false : { scaleY: 0 }}
                        animate={{ scaleY: dbScale }}
                        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                        style={{ transformOrigin: "bottom" }}
                        className="w-2.5 h-full rounded-t-[2px] bg-[#E10600]"
                      />
                      <m.div
                        initial={prefersReducedMotion ? false : { scaleY: 0 }}
                        animate={{ scaleY: apiScale }}
                        transition={{ duration: 0.35, delay: 0.03, ease: EASE_OUT_EXPO }}
                        style={{ transformOrigin: "bottom" }}
                        className="w-2.5 h-full rounded-t-[2px] bg-slate-800"
                      />
                    </div>
                    <span
                      className={cn(
                        "font-mono text-[9px] truncate max-w-full",
                        isSelected ? "font-bold text-slate-950" : "text-slate-400",
                      )}
                    >
                      {sample.dbMs > 0 ? `${sample.dbMs}m` : "--"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </m.div>

      {/* Memory Allocation & System Resource Graphic Strip */}
      <m.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.2, ease: EASE_OUT_EXPO }}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              MEMORY ALLOCATION GRAPHIC
            </span>
            <h4 className="text-sm font-black uppercase tracking-wider text-slate-950 mt-0.5">
              V8 Heap &amp; Resident Set Breakdown ({data?.runtime.rssMb ?? 0} MB Total RSS)
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#E10600]" />
              Heap Used: <strong>{heapUsedMb} MB</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-slate-800" />
              Heap Free: <strong>{heapFreeMb} MB</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#FFE600] border border-slate-300" />
              Native/Buffers: <strong>{externalRssMb} MB</strong>
            </span>
          </div>
        </div>

        <div className="h-4 w-full rounded-[6px] bg-slate-100 overflow-hidden flex p-0.5 gap-0.5 border border-slate-200/80">
          <div
            style={{ width: `${Math.max(4, heapUsedShare)}%` }}
            className="h-full rounded-[4px] bg-[#E10600] transition-all duration-500"
            title={`Heap Used: ${heapUsedMb} MB`}
          />
          <div
            style={{ width: `${Math.max(4, heapFreeShare)}%` }}
            className="h-full rounded-[4px] bg-slate-800 transition-all duration-500"
            title={`Heap Free: ${heapFreeMb} MB`}
          />
          <div
            style={{ width: `${Math.max(4, externalShare)}%` }}
            className="h-full rounded-[4px] bg-[#FFE600] transition-all duration-500"
            title={`Native/Buffers: ${externalRssMb} MB`}
          />
        </div>
      </m.div>

      {/* Observability Stack Cards: Sentry, OpenTelemetry, Jaeger, Prometheus, Grafana */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {(data?.integrations ?? []).map((item, idx) => {
          const isOnline =
            item.status === "connected" || item.status === "active-exporter";

          return (
            <m.div
              key={item.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                delay: Math.min(0.22 + idx * 0.05, 0.45),
                ease: EASE_OUT_EXPO,
              }}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="h-9 w-9 shrink-0 rounded-[8px] border border-slate-200 bg-slate-50 flex items-center justify-center mt-0.5">
                      {getStackIcon(item.id)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`${audiowide.className} rounded-[4px] bg-[#FFE600] px-1.5 py-0.5 text-[9px] text-slate-950`}
                        >
                          0{idx + 1}
                        </span>
                        <h4 className="text-sm font-black uppercase tracking-wider text-slate-950">
                          {item.name}
                        </h4>
                      </div>
                      <div className="mt-1 leading-tight">
                        <p className="text-[11px] font-semibold text-slate-600">
                          {item.role}
                        </p>
                        <p className="font-mono text-[10px] font-medium text-slate-400 mt-0.5">
                          {item.japanese}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span className="w-1 h-1.5 rounded-[1px] bg-emerald-500" />
                      <span
                        className={cn(
                          "w-1 h-2 rounded-[1px]",
                          isOnline ? "bg-emerald-500" : "bg-amber-400",
                        )}
                      />
                      <span
                        className={cn(
                          "w-1 h-3 rounded-[1px]",
                          isOnline ? "bg-emerald-500" : "bg-slate-200",
                        )}
                      />
                    </div>
                    <span
                      className={cn(
                        "rounded-[4px] border px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider",
                        isOnline
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-700",
                      )}
                    >
                      {item.status === "connected"
                        ? "CONNECTED"
                        : item.status === "active-exporter"
                          ? "EXPORTER ON"
                          : "STANDBY"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 rounded-[8px] border border-slate-200/80 bg-slate-50/80 px-3 py-2 font-mono text-[10px] text-slate-600 truncate">
                  {item.endpointPreview}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  {item.metrics.map((mItem) => (
                    <div
                      key={mItem.label}
                      className="rounded-[8px] border border-slate-100 bg-slate-50/50 px-3 py-2"
                    >
                      <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        {mItem.label}
                      </p>
                      <p className={`${audiowide.className} text-xs text-slate-900 mt-0.5`}>
                        {mItem.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="font-mono text-[9px] text-slate-400 uppercase">
                  ENV: {item.envHint}
                </span>
                {item.dashboardUrl ? (
                  <a
                    href={item.dashboardUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#E10600] hover:underline"
                  >
                    OPEN CONSOLE
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="font-mono text-[9px] font-semibold text-slate-400">
                    INTERNAL HUD ACTIVE
                  </span>
                )}
              </div>
            </m.div>
          );
        })}
      </div>

      <ResilienceReconciliationPanel />
    </div>
  );
}