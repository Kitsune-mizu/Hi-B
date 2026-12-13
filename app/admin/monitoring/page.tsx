import { requireLinkedAdminPageAccess } from "@/lib/account/admin-account-mode";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { MonitoringDashboard } from "@/components/admin/monitoring-dashboard";

export const dynamic = "force-dynamic";

export default async function AdminMonitoringPage() {
  await requireLinkedAdminPageAccess();
  return (
    <div className="p-6 lg:p-10 space-y-8">
      <AdminPageHeader
        hudCode="MON // SECTOR.07"
        hudJapaneseTag="システム監視"
        eyebrow="OBSERVABILITY"
        sectorNumber="07"
        title="System Monitoring"
        japaneseTitle="システム監視"
        subtitle="Real-time runtime health, distributed span latency, and observability stack status across Sentry, OpenTelemetry, Jaeger, Prometheus, and Grafana."
        stampTopChar="監視"
        stampBottomChar="稼働"
        stampSubLabel="MON.07"
      />
      <MonitoringDashboard />
    </div>
  );
}