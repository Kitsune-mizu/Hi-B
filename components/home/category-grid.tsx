"use client";

import Link from "next/link";
import Image from "next/image";
import { m } from "motion/react";
import { ArrowRight } from "lucide-react";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

const categories = [
  {
    name: "Sandals",
    japanese: "????",
    href: "/products?category=Sandals",
    image: "https://images.unsplash.com/photo-1603487742131-4160ec999306?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Hiking Shoes",
    japanese: "???",
    href: "/products?category=Backpacks",
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Jackets",
    japanese: "?????",
    href: "/products?category=Jackets",
    image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&auto=format&fit=crop&q=80",
  },
  {
    name: "Equipment",
    japanese: "??",
    href: "/products?category=Equipment",
    image: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600&auto=format&fit=crop&q=80",
  },
];

export function CategoryGrid() {
  return (
    <section className="py-20 md:py-24 bg-slate-50/50 border-y border-slate-100 relative overflow-hidden">
      {/* Decorative Background Kanji */}
      <div
        className="absolute right-4 top-10 text-[200px] font-bold text-slate-200/30 leading-none pointer-events-none select-none z-0"
        aria-hidden="true"
      >
        ?
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10 relative z-10">
        {/* Header Section */}
        <m.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="h-0.5 w-6 bg-red-600 rounded-full" />
            <span className="text-[11px] font-bold tracking-[0.25em] text-slate-400 uppercase">
              Categories
            </span>
          </div>

          <div className="flex items-end justify-between mb-10">
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight uppercase">
                SHOP BY CATEGORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>{" "}
                <span className="normal-case text-xl md:text-2xl font-bold text-slate-700">
                  ?????????
                </span>
              </h2>
            </div>
          </div>
        </m.div>

        {/* Categories Grid Area */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {categories.map((category, index) => (
            <m.div
              key={category.name}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.45,
                delay: index * 0.06,
                ease: EASE_OUT_EXPO,
              }}
            >
              <Link
                href={category.href}
                className="group relative block aspect-[4/5] overflow-hidden rounded-xl bg-slate-200 border border-slate-200/40 shadow-none transition-all duration-300 hover:shadow-md"
              >
                <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105">
                  <Image
                    src={category.image}
                    alt={`${category.name} Category ? ${category.japanese}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    priority
                  />
                </div>

                {/* Lapisan Gradasi Overlay Elegan */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent transition-opacity duration-300 group-hover:via-slate-950/40" />

                {/* Content Label Container */}
                <div className="absolute inset-x-0 bottom-0 p-5 flex flex-col justify-end">
                  <h3 className="font-bold text-white text-base tracking-tight">
                    {category.name}
                  </h3>
                  <p className="text-[10px] font-medium text-white/50 tracking-wide mt-0.5">
                    {category.japanese}
                  </p>

                  {/* Interactive Call to Action Indicator */}
                  <div className="flex items-center gap-1.5 mt-4 text-[11px] font-bold text-white/70 group-hover:text-white transition-colors duration-300">
                    <span>Shop Now</span>
                    <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            </m.div>
          ))}
        </div>
      </div>
    </section>
  );
}
