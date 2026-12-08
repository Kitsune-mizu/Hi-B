"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { audiowide } from "@/lib/fonts";
import {
  Activity,
  Cpu,
  Database,
  ExternalLink,
  GitBranch,
  Layers,
  Radio,
  RefreshCw,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CyberHudLines } from "@/components/ui/neo-tokyo-accents";
import { cn } from "@/lib/utils";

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

const POLL_INTERVAL_MS = 5_000;

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

export function MonitoringDashboard() {
  const [data, setData] = useState<MonitoringPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [history, setHistory] = useState<Array<{ time: string; dbMs: number; apiMs: number; heapMb: number }>>([]);
  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef<boolean>(false);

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
        // Ignore transient network interruption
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
        queueMicrotask(() => {
      void fetchMetrics(false);
    });
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    const interval = window.setInterval(() => {
      queueMicrotask(() => {
      void fetchMetrics(false);
    });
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

  return (
    <div className="space-y-6">
      {/* Top Runtime KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              SUPABASE DB SPAN
            </span>
            <Database className="h-4 w-4 text-[#E10600]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className={`${audiowide.className} text-2xl text-slate-950`}>
              {loading ? "--" : `${data?.runtime.dbLatencyMs ?? 0} ms`}
            </span>
            <span
              className={cn(
                "rounded-[4px] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase",
                data?.runtime.dbHealthy
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-[#E10600] border border-red-200",
              )}
            >
              {data?.runtime.dbHealthy ? "HEALTHY" : "CHECK"}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] font-mono text-slate-500">
            API Roundtrip: {data?.runtime.apiLatencyMs ?? 0} ms
          </p>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              NODE HEAP / RSS
            </span>
            <Cpu className="h-4 w-4 text-slate-700" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className={`${audiowide.className} text-2xl text-slate-950`}>
              {loading ? "--" : `${data?.runtime.heapUsedMb ?? 0} MB`}
            </span>
            <span className="font-mono text-[10px] font-bold text-slate-500">
              / {data?.runtime.heapTotalMb ?? 0} MB
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#E10600] transition-all duration-500"
              style={{ width: `${data?.runtime.heapRatioPct ?? 0}%` }}
            />
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-400 uppercase">
              RUNTIME UPTIME
            </span>
            <Terminal className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className={`${audiowide.className} text-2xl text-slate-950`}>
              {loading ? "--" : formatUptime(data?.runtime.uptimeSec ?? 0)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] font-mono text-slate-500">
            {data?.runtime.nodeVersion ?? "Node"} {"//"} {data?.runtime.platform ?? "win32"}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-2xs">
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
              className="h-8 rounded-[6px] border-slate-300 text-xs font-bold"
            >
              <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", refreshing && "animate-spin")} />
              Sync Now
            </Button>
            <a
              href="/api/admin/monitoring?format=prometheus"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[6px] border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[10px] font-bold text-slate-700"
            >
              /metrics
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <p className="mt-2 text-[11px] font-mono text-slate-500">
            Auto-poll 5s {"//"} Anti-Leak Abort Guard
          </p>
        </div>
      </div>

      {/* Live Span & Heap Telemetry Strip */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs">
        <CyberHudLines code="OTEL // SPAN-STREAM" japaneseTag="リアルタイム計測" hideVerticalRail />
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-[#E10600] uppercase">
              LIVE TELEMETRY WATERFALL
            </span>
            <h3 className="text-base font-black tracking-tight text-slate-950 uppercase mt-0.5">
              DB &amp; API Latency Samples (Last 12 Ticks)
            </h3>
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-[#E10600]" />
              DB Latency (ms)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-slate-800" />
              API Latency (ms)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end h-28 pt-4 border-b border-slate-200/80 pb-2">
          {(history.length > 0
            ? history
            : Array.from({ length: 12 }, (_, i) => ({
                time: `--:--`,
                dbMs: 0,
                apiMs: 0,
                heapMb: 0,
                idx: i,
              }))
          ).map((sample, idx) => {
            const dbHeight = Math.min(100, Math.max(8, Math.round((sample.dbMs / 250) * 100)));
            const apiHeight = Math.min(100, Math.max(8, Math.round((sample.apiMs / 250) * 100)));
            return (
              <div key={`${sample.time}-${idx}`} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="w-full flex items-end justify-center gap-1 h-20">
                  <div
                    title={`DB: ${sample.dbMs}ms`}
                    className="w-2 rounded-t-[2px] bg-[#E10600] transition-all duration-300"
                    style={{ height: `${sample.dbMs > 0 ? dbHeight : 10}%` }}
                  />
                  <div
                    title={`API: ${sample.apiMs}ms`}
                    className="w-2 rounded-t-[2px] bg-slate-800 transition-all duration-300"
                    style={{ height: `${sample.apiMs > 0 ? apiHeight : 10}%` }}
                  />
                </div>
                <span className="font-mono text-[9px] text-slate-400 truncate max-w-full">
                  {sample.dbMs > 0 ? `${sample.dbMs}m` : "--"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Observability Stack Cards: Sentry, OpenTelemetry, Jaeger, Prometheus, Grafana */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {(data?.integrations ?? []).map((item, idx) => (
          <div
            key={item.id}
            className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-[8px] border border-slate-200 bg-slate-50 flex items-center justify-center">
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
                    <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                      {item.role} {"//"} {item.japanese}
                    </p>
                  </div>
                </div>

                <span
                  className={cn(
                    "rounded-[4px] border px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider shrink-0",
                    item.status === "connected" || item.status === "active-exporter"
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
          </div>
        ))}
      </div>
    </div>
  );
}