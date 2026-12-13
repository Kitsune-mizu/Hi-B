import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAdminDeviceLinkRequired } from "@/lib/account/admin-account-mode";
import { RealtimeOrdersTable } from "@/components/admin/realtime-orders-table";
import { AdminCornerTicks, AdminPageHeader } from "@/components/admin/admin-page-header";
import { Loader2 } from "lucide-react";

export default async function AdminOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const canDeleteArchivedOrders = user
    ? await getAdminDeviceLinkRequired(supabase, user.id).catch(() => false)
    : false;

  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
      <AdminCornerTicks />

      <AdminPageHeader
        hudCode="DSP // SECTOR.03"
        hudJapaneseTag="注文管理"
        eyebrow="DISPATCH // ORDER TELEMETRY"
        sectorNumber="03"
        title="ORDERS"
        japaneseTitle="注文管理中心"
        subtitle="REAL-TIME DISPATCH // SYNCHRONIZED LIVE ORDER STREAM"
        statusLabel="STREAM // SYNC"
        logLabel="DISPATCH.LOG // 配送記録"
        stampTopChar="注文"
        stampBottomChar="管理"
        stampSubLabel="ORD.03"
      />

      {/* Real-time Orders Table */}
      <Suspense
        fallback={
          <div className="flex flex-col items-center justify-center p-16 bg-white border border-slate-200/80 min-h-[260px] relative">
            <span className="absolute top-0 left-0 h-[2px] w-14 bg-[#E10600]" />
            <Loader2 className="h-6 w-6 animate-spin text-[#E10600] mb-3 shrink-0 origin-center" />
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">
              CONNECTING DISPATCH FEED...
            </p>
          </div>
        }
      >
        <RealtimeOrdersTable canDeleteArchivedOrders={canDeleteArchivedOrders} />
      </Suspense>
    </div>
  );
}
