import { redirect } from "next/navigation";
import { AdminCornerTicks, AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSettingsContent } from "@/components/admin/admin-settings-content";
import { getAdminSettingsTelemetry } from "@/app/actions/admin-settings";

export const metadata = {
  title: "Admin Settings | Hikaru Bouken",
  description: "Administrator credentials, active device sessions, and security audit logs",
};

export default async function AdminSettingsPage() {
  const telemetryResult = await getAdminSettingsTelemetry();

  if (!telemetryResult.success || !telemetryResult.data) {
    redirect("/auth/login?redirect=/admin/settings");
  }

  return (
    <div className="space-y-7 p-6 lg:p-8 select-none relative">
      <AdminCornerTicks />

      <AdminPageHeader
        hudCode="SYS // SECTOR.07"
        hudJapaneseTag={"\u30b7\u30b9\u30c6\u30e0\u8a2d\u5b9a"}
        eyebrow="CONFIGURATION // SYSTEM PARAMETERS"
        sectorNumber="07"
        title="SETTINGS"
        japaneseTitle={"\u30b7\u30b9\u30c6\u30e0\u8a2d\u5b9a\u30bb\u30f3\u30bf\u30fc"}
        subtitle="ADMINISTRATOR CREDENTIALS & ACTIVE SESSION TELEMETRY // ACCESS CONTROL"
        statusLabel="SECURITY // ARMED"
        logLabel={"CONFIG.LOG // \u7ba1\u7406\u8a2d\u5b9a"}
        stampTopChar={"\u8a2d\u5b9a"}
        stampBottomChar={"\u7ba1\u7406"}
        stampSubLabel="SYS.07"
      />

      <AdminSettingsContent initialData={telemetryResult.data} />
    </div>
  );
}