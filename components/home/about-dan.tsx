import Image from "next/image";

export function AboutDan() {
  return (
    <section className="bg-white border-t border-slate-100 overflow-hidden">
      {/* About Hikaru Content Section */}
      <div className="container mx-auto px-6 py-24 max-w-4xl">
        <div className="flex flex-col items-center text-center gap-6">
          
          {/* Label Minimalis */}
          <span className="text-[11px] tracking-[0.3em] uppercase text-slate-400 font-bold">
            道 — The Maker
          </span>

          {/* Heading in Japanese */}
          <div className="space-y-1">
            <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              ヒカルについて
            </h2>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">About Hikaru</p>
          </div>

          {/* Divider Grafis Halus */}
          <div className="flex items-center gap-3 py-2">
            <div className="h-px w-16 bg-slate-200" />
            <div className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
            <div className="h-px w-16 bg-slate-200" />
          </div>

          {/* Body Paragraphs */}
          <div className="space-y-6 max-w-2xl">
            <p className="text-slate-600 leading-relaxed text-base antialiased">
              光る冒険（ヒカル・ボウケン）は、山、トレイル、東南アジアをはじめとする世界中の自然を探検してきた情熱的なアウトドア愛好家によって設立されました。
              品質の高い職人技と探検の精神への愛情に駆り立てられ —{" "}
              <span className="text-slate-900 font-bold border-b border-red-500/40 pb-0.5">光る冒険</span> —
              このプラットフォームは、真に優れたパフォーマンスを発揮するギアと冒険家をつなぎ合わせるために作られました。
            </p>
            <p className="text-slate-600 leading-relaxed text-base antialiased">
              光る冒険カタログのすべての製品は、耐久性、快適さ、パフォーマンスについて個別に評価されています。
              テクニカルなハイキングシューズから遠征グレードのバックパックまで、各アイテムは旅への献身を反映しています
              — <span className="italic text-slate-400 font-medium">旅 (tabi)</span>。
            </p>
          </div>

          {/* Quote Section Premium */}
          <blockquote className="mt-6 border-l-4 border-red-600 pl-6 text-left max-w-xl bg-slate-50/80 pr-4 py-4 rounded-r-xl border border-y-slate-100 border-r-slate-100 shadow-sm">
            <p className="text-slate-800 italic text-lg leading-relaxed font-medium">
              「山はあなたがどれだけ準備しているかを気にしません — しかし私は気にします。」
            </p>
            <p className="text-slate-400 italic text-xs mt-1.5 font-medium tracking-wide">
              &quot;The mountain does not care how prepared you are — but I do.&quot;
            </p>
            <footer className="mt-3 text-[10px] text-slate-400 font-bold tracking-widest uppercase flex items-center gap-2">
              <span className="h-px w-4 bg-slate-300" /> HiB Founder
            </footer>
          </blockquote>
        </div>
      </div>

      {/* Brand Logo & Calligraphy Footer Section */}
      <div className="flex flex-col items-center pb-24 px-6 gap-4">
        <div className="relative w-64 h-64 md:w-80 md:h-80 transition-transform duration-300 hover:scale-[1.02]">
          <Image
            src="/images/hikaru-logo-calligraphy.png"
            alt="Hikaru Bouken calligraphy logo — 光る冒険"
            fill
            className="object-contain"
            sizes="(max-width: 768px) 256px, 320px"
            priority
          />
        </div>
        
        {/* Text Area below the image */}
        <div className="flex flex-col items-center gap-1 mt-2">
          <span className="text-2xl font-black text-slate-900 tracking-tight">
            光る冒険
          </span>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
            Hikaru Adventure
          </span>
        </div>
      </div>
    </section>
  );
}