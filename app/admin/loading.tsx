import { KanjiBounceLoader } from "@/components/loaders/kanji-bounce-loader";

export default function AdminLoading() {
  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center">
      <KanjiBounceLoader />
    </div>
  );
}