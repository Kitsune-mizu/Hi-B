import { requireLinkedAdminPageAccess } from "@/lib/account/admin-account-mode";
import { AnalyticsDashboard } from "@/components/admin/analytics-dashboard";

export default async function AdminAnalyticsPage() {
  await requireLinkedAdminPageAccess();
  return <AnalyticsDashboard />;
}