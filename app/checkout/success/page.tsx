import { Suspense } from "react";
import OrderSuccessContent from "./order-success-content";
import { CyberGridBackdrop } from "@/components/ui/neo-tokyo-accents";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen relative overflow-hidden bg-slate-50/35 flex items-center justify-center p-12">
          <CyberGridBackdrop />
          <div className="relative z-10 h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-red-600" />
        </div>
      }
    >
      <OrderSuccessContent />
    </Suspense>
  );
}