import Link from "next/link";
import { Mail, Phone, MapPin, ArrowUpRight } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-200 border-t border-slate-900 relative overflow-hidden">
      {/* Subtle Neo-Tokyo Dark Grid & Top Red/Yellow Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-0 opacity-25"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(148, 163, 184, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.12) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-red-600/70 to-transparent z-10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-8 h-[2px] w-16 bg-red-600 z-10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-[104px] h-[2px] w-4 bg-[#FFE600] z-10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-4 right-4 h-3 w-3 border-b-[1.5px] border-r-[1.5px] border-slate-800 z-10"
      />

      {/* Decorative Japanese Kanji Watermarks */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
      >
        <span className="absolute -top-4 right-6 text-[180px] font-black text-white/[0.025] leading-none tracking-tighter">
          旅
        </span>
        <span className="absolute -bottom-8 left-6 text-[150px] font-black text-white/[0.02] leading-none tracking-tighter">
          冒険
        </span>
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10 py-16 relative z-10">
        {/* Subtle Top Telemetry Line */}
        <div className="flex items-center justify-between text-[10px] font-mono font-bold tracking-[0.22em] text-slate-600 uppercase mb-10 pb-3 border-b border-slate-900/90">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
            <span>HIKARU-SYSTEM // BASE-CAMP</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-2 text-slate-700">
            <span>TOKYO-SECTOR &middot; 光る冒険</span>
            <span className="rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-bold text-black tracking-widest leading-none">
              HIB-BC
            </span>
          </span>
        </div>

        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand Info */}
          <div className="space-y-5">
            <Link href="/" className="inline-block group">
              <div className="flex items-center gap-3">
                <div className="relative flex h-9 w-9 items-center justify-center bg-white rounded-lg shadow-sm transition-transform group-hover:scale-105">
                  <span className="text-lg font-black text-slate-950">光</span>
                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-red-600 rounded-b-lg" />
                </div>
                <div className="flex flex-col leading-none">
                  <span className="text-sm font-black tracking-wider text-white">
                    HIKARU BOUKEN
                  </span>
                  <span className="text-[10px] text-slate-500 font-bold tracking-widest mt-1">
                    光る冒険
                  </span>
                </div>
              </div>
            </Link>

            <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
              Premium outdoor equipment for the modern explorer. Crafted precisely
              for hiking, camping, and mountain adventures.
            </p>

            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <span className="text-red-500">冒険を始めよう</span>
              <span className="text-slate-800">&mdash;</span>
              <span className="text-[10px]">Start your adventure</span>
            </div>
          </div>

          {/* Column 2: Quick Links / Shop */}
          <div className="space-y-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-white flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-red-600" />
              <span>Shop Catalog</span>
            </h3>
            <nav className="flex flex-col gap-2.5">
              <Link
                href="/products"
                className="text-sm text-slate-400 hover:text-white hover:translate-x-0.5 transition-all inline-flex items-center gap-1 group"
              >
                All Products
                <ArrowUpRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </Link>
              {categories.map((cat) => (
                <Link
                  key={cat.name}
                  href={cat.href}
                  className="text-sm text-slate-400 hover:text-white hover:translate-x-0.5 transition-all inline-flex items-center justify-between group"
                >
                  <span>{cat.name}</span>
                  <span className="text-[10px] text-slate-600 group-hover:text-slate-400 font-light transition-colors">
                    {cat.japanese}
                  </span>
                </Link>
              ))}
            </nav>
          </div>

          {/* Column 3: Account Navigator */}
          <div className="space-y-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-white flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-red-600" />
              <span>Account</span>
            </h3>
            <nav className="flex flex-col gap-2.5">
              <Link
                href="/auth/login"
                className="text-sm text-slate-400 hover:text-white hover:translate-x-0.5 transition-all"
              >
                Sign In
              </Link>
              <Link
                href="/auth/sign-up"
                className="text-sm text-slate-400 hover:text-white hover:translate-x-0.5 transition-all"
              >
                Create Account
              </Link>
              <Link
                href="/account/orders"
                className="text-sm text-slate-400 hover:text-white hover:translate-x-0.5 transition-all"
              >
                Order History
              </Link>
              <Link
                href="/account/wishlist"
                className="text-sm text-slate-400 hover:text-white hover:translate-x-0.5 transition-all"
              >
                Wishlist
              </Link>
              <Link
                href="/cart"
                className="text-sm text-slate-400 hover:text-white hover:translate-x-0.5 transition-all"
              >
                Shopping Cart
              </Link>
            </nav>
          </div>

          {/* Column 4: Office Contact */}
          <div className="space-y-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-white flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-red-600" />
              <span>Contact Us</span>
            </h3>
            <div className="flex flex-col gap-3.5 text-sm text-slate-400">
              <div className="flex items-center gap-3 group">
                <div className="p-2 bg-slate-900/90 border border-slate-800 rounded-lg shrink-0 group-hover:border-red-600/40 transition-colors">
                  <Mail className="h-4 w-4 text-slate-400 group-hover:text-white transition-colors" />
                </div>
                <span className="truncate hover:text-white transition-colors cursor-pointer">
                  support@hikarubouken.com
                </span>
              </div>

              <div className="flex items-center gap-3 group">
                <div className="p-2 bg-slate-900/90 border border-slate-800 rounded-lg shrink-0 group-hover:border-red-600/40 transition-colors">
                  <Phone className="h-4 w-4 text-slate-400 group-hover:text-white transition-colors" />
                </div>
                <span className="hover:text-white transition-colors cursor-pointer">
                  +1 (555) 123-4567
                </span>
              </div>

              <div className="flex items-start gap-3 group">
                <div className="p-2 bg-slate-900/90 border border-slate-800 rounded-lg shrink-0 mt-0.5 group-hover:border-red-600/40 transition-colors">
                  <MapPin className="h-4 w-4 text-slate-400 group-hover:text-white transition-colors" />
                </div>
                <span className="leading-relaxed">
                  123 Adventure Way
                  <br />
                  <span className="text-xs text-slate-500">
                    Mountain View, CA 94043
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-16 pt-8 border-t border-slate-900">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-xs font-medium text-slate-500">
              &copy; {new Date().getFullYear()} Hikaru Bouken. All rights reserved.
            </p>
            <div className="flex items-center gap-6">
              <Link
                href="/privacy-policy"
                className="text-xs font-semibold text-slate-500 hover:text-white transition-colors"
              >
                Privacy Policy
              </Link>

              <Link
                href="/terms-of-service"
                className="text-xs font-semibold text-slate-500 hover:text-white transition-colors"
              >
                Terms of Service
              </Link>
              <span
                className="text-slate-700 font-bold text-sm select-none"
                aria-hidden="true"
              >
                銘
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

const categories = [
  { name: "Sandals", href: "/products?category=Sandals", japanese: "サンダル" },
  { name: "Hiking Shoes", href: "/products?category=Hiking+Shoes", japanese: "登山靴" },
  { name: "Jackets", href: "/products?category=Jackets", japanese: "ジャケット" },
];