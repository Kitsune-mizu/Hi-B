import { Suspense } from "react";
import OrderSuccessContent from "./order-success-content";

export default function Page() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-900" />
      </div>
    }>
      <OrderSuccessContent />
    </Suspense>
  );
}