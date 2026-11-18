import { Truck, Shield, RefreshCw, Headphones } from "lucide-react";

const features = [
  {
    icon: Truck,
    title: "Free Shipping",
    japanese: "無料配送",
    description: "On orders over $100. Fast delivery worldwide.",
  },
  {
    icon: Shield,
    title: "Quality Guarantee",
    japanese: "品質保証",
    description: "All products tested and certified for outdoor use.",
  },
  {
    icon: RefreshCw,
    title: "Easy Returns",
    japanese: "簡単返品",
    description: "30-day hassle-free return policy on all items.",
  },
  {
    icon: Headphones,
    title: "Expert Support",
    japanese: "専門サポート",
    description: "Our outdoor experts are here to help you gear up.",
  },
];

export function ValueProposition() {
  return (
    <section className="py-20 md:py-24 bg-white border-t border-slate-100">
      <div className="max-w-[1600px] mx-auto px-6 lg:px-10">
        
        {/* Features Grid Area */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
          {features.map((feature, index) => (
            <div key={feature.title} className="relative group">
              {/* Decorative Number (Opasitas diperhalus dengan warna slate) */}
              <span className="absolute -top-10 left-8 text-6xl font-black text-slate-100/70 select-none pointer-events-none z-0 tracking-tighter">
                0{index + 1}
              </span>

              <div className="relative z-10">
                {/* Premium Box Icon Container */}
                <div className="w-12 h-12 flex items-center justify-center bg-slate-950 rounded-xl mb-4 shadow-sm border border-slate-800 transition-transform duration-300 group-hover:-translate-y-1">
                  <feature.icon className="h-5 w-5 text-white" />
                </div>

                {/* Content Details */}
                <h3 className="font-bold text-slate-900 text-base tracking-tight mb-0.5">
                  {feature.title}
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  {feature.japanese}
                </p>
                <p className="text-sm text-slate-500 leading-relaxed max-w-[240px] antialiased">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Banner Newsletter Section */}
        <div className="mt-20 relative overflow-hidden bg-slate-950 text-white p-8 md:p-12 rounded-2xl shadow-sm border border-slate-900">
          {/* Decorative Background Kanji */}
          <span
            className="absolute right-6 top-1/2 -translate-y-1/2 text-[140px] font-bold text-white/[0.015] leading-none pointer-events-none select-none z-0"
            aria-hidden="true"
          >
            旅
          </span>

          <div className="relative z-10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6">
            <div>
              <p className="text-[11px] font-bold tracking-[0.25em] text-slate-500 uppercase mb-1.5">
                Join the Adventure
              </p>
              <h3 className="text-2xl md:text-3xl font-black tracking-tight text-white">
                Ready to Explore?
              </h3>
              <p className="text-sm text-slate-400 mt-1 max-w-xl antialiased">
                Subscribe to get exclusive product launches, gear offers, and premium adventure tips.
              </p>
            </div>
            
            {/* Input & Subscribe Action */}
            <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto shrink-0">
              <input
                type="email"
                placeholder="Enter your email"
                className="w-full sm:w-64 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-white/30 focus:bg-white/[0.08] transition-all"
              />
              <button className="px-6 py-3 bg-red-600 text-white text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-red-700 active:scale-[0.98] transition-all shadow-sm shrink-0">
                Subscribe
              </button>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}