import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { MonitoringDashboard } from "@/components/admin/monitoring-dashboard";

export const dynamic = "force-dynamic";

export default function AdminMonitoringPage() {
  return (
    <div className="p-6 lg:p-10 space-y-8">
      <AdminPageHeader
        sectorNumber="07"
        code="SYS.07 // TELEMETRY"
        tag="OBSERVABILITY"
        title="System Monitoring"
        japaneseTitle="システム監視"
        description="Real-time runtime health, distributed span latency, and observability stack status across Sentry, OpenTelemetry, Jaeger, Prometheus, and Grafana."
        stampTop="監視"
        stampBottom="稼働"
      />
      <MonitoringDashboard />
    </div>
  );
}