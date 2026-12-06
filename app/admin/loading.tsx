import { DelayedKanjiBounceLoader } from "@/components/loaders/delayed-route-loaders";

export default function AdminLoading() {
  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center">
      <DelayedKanjiBounceLoader />
    </div>
  );
}