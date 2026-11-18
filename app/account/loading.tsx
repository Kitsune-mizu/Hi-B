import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/10 backdrop-blur-[2px]">
      <div className="flex items-center gap-4 rounded-full border border-red-500/40 bg-zinc-900/95 px-7 py-3.5 shadow-[0_0_30px_-10px_rgba(220,38,38,0.4)] select-none">
        
        <Loader2 className="h-6 w-6 animate-spin text-red-500" />

        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-bold text-zinc-100 tracking-widest uppercase">
              LOADING
            </span>
            <span className="text-[9px] font-bold text-red-500 bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/20">
              ロード中
            </span>
          </div>

          <span className="text-[9px] text-zinc-500 font-mono tracking-widest mt-0.5">
            SYS.FETCHING_DATA
          </span>
        </div>
      </div>
    </div>
  );
}