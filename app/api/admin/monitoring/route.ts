import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
import { verifyAdminDeviceBinding } from "@/lib/account/admin-device-binding";
import { getAdminDeviceLinkRequired } from "@/lib/account/admin-account-mode";
import { getIntegrationQueueSnapshot } from "@/lib/resilience/job-queue";
import { getAllCircuitBreakerSnapshots } from "@/lib/resilience/circuit-breaker";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function sanitizeExternalUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, "");
    }
  } catch {
    return null;
  }
  return null;
}

function maskSentryDsn(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    return `${parsed.protocol}//***@${parsed.host}${parsed.pathname}`;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const role = await getTrustedUserRole(supabase, user.id).catch(() => null);
  if (role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Forbidden" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let deviceLinkRequired: boolean;
  try {
    deviceLinkRequired = await getAdminDeviceLinkRequired(supabase, user.id);
  } catch {
    return NextResponse.json(
      { success: false, error: "Account mode verification unavailable" },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
  if (!deviceLinkRequired) {
    return NextResponse.json(
      { success: false, error: "Monitoring is available only to linked administrators." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }
  if (deviceLinkRequired) {
    const deviceAdmin = createAdminClient();
    if (!deviceAdmin) {
      return NextResponse.json(
        { success: false, error: "Security service unavailable" },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    const deviceBinding = await verifyAdminDeviceBinding(deviceAdmin, supabase, user.id, true).catch(() => ({ ok: false as const }));
    if (!deviceBinding.ok) {
      await supabase.auth.signOut({ scope: "local" });
      return NextResponse.json(
        { success: false, error: "Admin device is not linked" },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
  }

  const reqStart = performance.now();

  // Probe Supabase DB & Auth latency secara paralel
  let dbLatencyMs = 0;
  let dbHealthy = false;
  let recentErrorCount = 0;
  let recentOrdersCount = 0;
  let activeProductsCount = 0;
  let queueSnapshot = { available: false, pendingCount: 0, deadLetterCount: 0, unresolvedDlq: [] as unknown[] };

  try {
    const admin = createAdminClient();
    const dbStart = performance.now();
    const [productsRes, ordersRes, logsRes, queueRes] = await Promise.all([
      admin.from("products").select("id", { count: "exact", head: true }),
      admin.from("orders").select("id", { count: "exact", head: true }),
      admin
        .from("auth_logs")
        .select("id", { count: "exact", head: true })
        .ilike("activity_type", "%error%"),
      getIntegrationQueueSnapshot(admin),
    ]);
    dbLatencyMs = Math.max(1, Math.round(performance.now() - dbStart));
    dbHealthy = !productsRes.error;
    activeProductsCount = productsRes.count || 0;
    recentOrdersCount = ordersRes.count || 0;
    recentErrorCount = logsRes.count || 0;
    queueSnapshot = queueRes;
  } catch {
    dbHealthy = false;
  }

  const circuitBreakers = getAllCircuitBreakerSnapshots();

  const mem = process.memoryUsage();
  const heapUsedMb = Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10;
  const heapTotalMb = Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10;
  const rssMb = Math.round((mem.rss / 1024 / 1024) * 10) / 10;
  const uptimeSec = Math.floor(process.uptime());
  const apiLatencyMs = Math.max(1, Math.round(performance.now() - reqStart));

  // Cek konfigurasi observability stack dari environment
  const sentryDsn = maskSentryDsn(
    process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN,
  );
  const sentryDashboardUrl = sanitizeExternalUrl(process.env.SENTRY_DASHBOARD_URL);
  const otelEndpoint = sanitizeExternalUrl(
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
  );
  const jaegerUrl = sanitizeExternalUrl(
    process.env.JAEGER_URL || process.env.NEXT_PUBLIC_JAEGER_URL,
  );
  const prometheusUrl = sanitizeExternalUrl(
    process.env.PROMETHEUS_URL || process.env.NEXT_PUBLIC_PROMETHEUS_URL,
  );
  const grafanaUrl = sanitizeExternalUrl(
    process.env.GRAFANA_URL || process.env.NEXT_PUBLIC_GRAFANA_URL,
  );

  // Format scrape native Prometheus jika diminta (?format=prometheus)
  if (request.nextUrl.searchParams.get("format") === "prometheus") {
    const promLines = [
      "# HELP hibi_nodejs_heap_used_bytes Node.js heap used in bytes",
      "# TYPE hibi_nodejs_heap_used_bytes gauge",
      `hibi_nodejs_heap_used_bytes ${mem.heapUsed}`,
      "# HELP hibi_nodejs_rss_bytes Node.js resident set size in bytes",
      "# TYPE hibi_nodejs_rss_bytes gauge",
      `hibi_nodejs_rss_bytes ${mem.rss}`,
      "# HELP hibi_process_uptime_seconds Process uptime in seconds",
      "# TYPE hibi_process_uptime_seconds counter",
      `hibi_process_uptime_seconds ${uptimeSec}`,
      "# HELP hibi_supabase_db_latency_ms Supabase database probe latency in milliseconds",
      "# TYPE hibi_supabase_db_latency_ms gauge",
      `hibi_supabase_db_latency_ms ${dbLatencyMs}`,
      "# HELP hibi_supabase_db_up Supabase database health status (1=up, 0=down)",
      "# TYPE hibi_supabase_db_up gauge",
      `hibi_supabase_db_up ${dbHealthy ? 1 : 0}`,
      "# HELP hibi_catalog_products_total Total products in catalog",
      "# TYPE hibi_catalog_products_total gauge",
      `hibi_catalog_products_total ${activeProductsCount}`,
      "# HELP hibi_orders_total Total orders recorded",
      "# TYPE hibi_orders_total counter",
      `hibi_orders_total ${recentOrdersCount}`,
      "# HELP hibi_integration_jobs_pending Pending integration queue jobs",
      "# TYPE hibi_integration_jobs_pending gauge",
      `hibi_integration_jobs_pending ${queueSnapshot.pendingCount}`,
      "# HELP hibi_integration_dlq_unresolved Unresolved dead letter queue items",
      "# TYPE hibi_integration_dlq_unresolved gauge",
      `hibi_integration_dlq_unresolved ${queueSnapshot.deadLetterCount}`,
    ].join("\n");

    return new NextResponse(promLines + "\n", {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
      },
    });
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        runtime: {
          nodeVersion: process.version,
          platform: process.platform,
          uptimeSec,
          heapUsedMb,
          heapTotalMb,
          rssMb,
          heapRatioPct:
            heapTotalMb > 0 ? Math.min(100, Math.round((heapUsedMb / heapTotalMb) * 100)) : 0,
          apiLatencyMs,
          dbLatencyMs,
          dbHealthy,
        },
        counters: {
          activeProductsCount,
          recentOrdersCount,
          recentErrorCount,
          pendingJobsCount: queueSnapshot.pendingCount,
          deadLetterQueueCount: queueSnapshot.deadLetterCount,
        },
        resilience: {
          queueAvailable: queueSnapshot.available,
          pendingJobsCount: queueSnapshot.pendingCount,
          deadLetterQueueCount: queueSnapshot.deadLetterCount,
          circuitBreakers,
        },
        integrations: [
          {
            id: "sentry",
            name: "Sentry",
            japanese: "エラー監視",
            role: "Exception & Crash Tracking",
            status: sentryDsn ? "connected" : "standby",
            endpointPreview: sentryDsn || "NEXT_PUBLIC_SENTRY_DSN (Local Boundary Active)",
            dashboardUrl: sentryDashboardUrl,
            envHint: "NEXT_PUBLIC_SENTRY_DSN",
            metrics: [
              { label: "Error Boundary", value: "ARMED" },
              { label: "Logged Faults", value: String(recentErrorCount) },
            ],
          },
          {
            id: "opentelemetry",
            name: "OpenTelemetry",
            japanese: "計装パイプライン",
            role: "OTLP Traces, Metrics & Context",
            status: otelEndpoint ? "connected" : "standby",
            endpointPreview: otelEndpoint || "OTEL_EXPORTER_OTLP_ENDPOINT (In-App Telemetry)",
            dashboardUrl: null,
            envHint: "OTEL_EXPORTER_OTLP_ENDPOINT",
            metrics: [
              { label: "Trace Context", value: "W3C" },
              { label: "Probe Span", value: `${apiLatencyMs} ms` },
            ],
          },
          {
            id: "jaeger",
            name: "Jaeger",
            japanese: "分散トレース",
            role: "Distributed Request Tracing",
            status: jaegerUrl ? "connected" : "standby",
            endpointPreview: jaegerUrl || "JAEGER_URL (Span Waterfall Ready)",
            dashboardUrl: jaegerUrl,
            envHint: "JAEGER_URL",
            metrics: [
              { label: "DB Span", value: `${dbLatencyMs} ms` },
              { label: "API Span", value: `${apiLatencyMs} ms` },
            ],
          },
          {
            id: "prometheus",
            name: "Prometheus",
            japanese: "メトリクス収集",
            role: "Time-Series Scrape Exporter",
            status: prometheusUrl ? "connected" : "active-exporter",
            endpointPreview: prometheusUrl || "/api/admin/monitoring?format=prometheus",
            dashboardUrl: prometheusUrl,
            envHint: "PROMETHEUS_URL",
            metrics: [
              { label: "Heap Used", value: `${heapUsedMb} MB` },
              { label: "RSS Mem", value: `${rssMb} MB` },
            ],
          },
          {
            id: "grafana",
            name: "Grafana",
            japanese: "統合可視化",
            role: "Unified Observability Boards",
            status: grafanaUrl ? "connected" : "standby",
            endpointPreview: grafanaUrl || "GRAFANA_URL (HUD Mirror Active)",
            dashboardUrl: grafanaUrl,
            envHint: "GRAFANA_URL",
            metrics: [
              { label: "DB Health", value: dbHealthy ? "UP (100%)" : "DEGRADED" },
              { label: "Uptime", value: `${Math.floor(uptimeSec / 60)}m ${uptimeSec % 60}s` },
            ],
          },
        ],
      },
    },
    { headers: NO_STORE_HEADERS },
  );
}