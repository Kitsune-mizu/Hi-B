import { redirect } from "next/navigation";
import { AdminCornerTicks, AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSettingsContent } from "@/components/admin/admin-settings-content";
import { getAdminSettingsPageData } from "@/app/actions/admin-settings";
import { AdminLinkedDeviceSettings } from "@/components/admin/admin-linked-device-settings";

export const metadata = {
  title: "Admin Settings | Hikaru Bouken",
  description: "Administrator device security or operator session management",
};

export default async function AdminSettingsPage() {
  const settingsResult = await getAdminSettingsPageData();

  if (!settingsResult.success || !settingsResult.data) {
    redirect("/auth/login?redirect=/admin/settings");
  }

  return (
    <div className="space-y-7 p-6 lg:p-8 select-none relative">
      <AdminCornerTicks />

      <AdminPageHeader
        hudCode="SYS // SECTOR.07"
        hudJapaneseTag={"\u30b7\u30b9\u30c6\u30e0\u8a2d\u5b9a"}
        eyebrow="CONFIGURATION // SYSTEM PARAMETERS"
        sectorNumber="08"
        title="SETTINGS"
        japaneseTitle={"\u30b7\u30b9\u30c6\u30e0\u8a2d\u5b9a\u30bb\u30f3\u30bf\u30fc"}
        subtitle={
          settingsResult.data.mode === "linked"
            ? "LINKED DEVICE SECURITY // ADMIN ACCOUNT & LOGIN AUDIT"
            : "OPERATOR SESSION MANAGEMENT // DEVICE ACCESS"
        }
        statusLabel="SECURITY // ARMED"
        logLabel={"CONFIG.LOG // \u7ba1\u7406\u8a2d\u5b9a"}
        stampTopChar={"\u8a2d\u5b9a"}
        stampBottomChar={"\u7ba1\u7406"}
        stampSubLabel="SYS.08"
      />

      {settingsResult.data.mode === "linked" && (
        <AdminLinkedDeviceSettings initialBinding={settingsResult.data.deviceBinding} />
      )}
      <AdminSettingsContent
        initialData={settingsResult.data.telemetry}
        showSessionManagement={settingsResult.data.mode === "sessions"}
        showAdministratorDetails={settingsResult.data.mode === "linked"}
        scopeSelfOnly={settingsResult.data.mode === "sessions"}
      />
    </div>
  );
}