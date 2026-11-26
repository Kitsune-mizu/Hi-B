"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { m } from "motion/react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { CyberGridBackdrop, CyberHudLines } from "@/components/home/neo-tokyo-accents";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

const categories = [
  {
    name: "Sandals",
    japanese: "サンダル",
    href: "/products?category=Sandals",
    image: "/products/hikaru-summer-sandal.jpg",
  },
  {
    name: "Hiking Shoes",
    japanese: "登山靴",
    href: "/products?category=Backpacks",
    image: "/products/salomon-quest-4d-gtx.jpg",
  },
  {
    name: "Jackets",
    japanese: "ジャケット",
    href: "/products?category=Jackets",
    image: "/products/patagonia-nano-puff.jpg",
  },
  {
    name: "Equipment",
    japanese: "装備",
    href: "/products?category=Equipment",
    image: "/products/big-agnes-copper-spur.jpg",
  },
];

function CategoryCardImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [imgSrc, setImgSrc] = useState(src);

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      className="object-cover"
      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
      onError={() => {
        if (imgSrc !== "/placeholder.jpg") {
          setImgSrc("/placeholder.jpg");
        }
      }}
    />
  );
}

export function CategoryGrid() {
  return (
        <section className="py-20 md:py-24 bg-slate-50/50 border-y border-slate-100 relative overflow-hidden">
      <CyberGridBackdrop />
      <CyberHudLines code="MATRIX // CAT-04" japaneseTag="分類装備" />

      {/* Decorative Background Kanji & Hanko Stamp */}
      <div
        className="absolute right-6 top-8 text-[210px] font-black text-slate-200/45 leading-none pointer-events-none select-none z-0"
        aria-hidden="true"
      >
        道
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
                SHOP BY CATEGORY{" "}
                <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>{" "}
                <span className="normal-case text-xl md:text-2xl font-bold text-slate-700">
                  カテゴリーから探す
                </span>
              </h2>
            </div>
          </div>
        </m.div>

        {/* Categories Grid Area */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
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
                className="group relative block w-full aspect-[4/5] overflow-hidden rounded-tl-[2.75rem] rounded-br-[2.75rem] rounded-tr-md rounded-bl-md bg-slate-900 border border-slate-200/80 shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-slate-900/15 hover:border-red-600/50"
              >
                <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105">
                  <CategoryCardImage
                    src={category.image}
                    alt={`${category.name} Category - ${category.japanese}`}
                  />
                </div>

                {/* Lapisan Gradasi Overlay Elegan */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-slate-950/10 transition-opacity duration-300 group-hover:from-slate-950/95" />

                {/* Top Corner Index & Quick Arrow Badge */}
                <div className="absolute inset-x-4 top-4 flex items-center justify-between z-10">
                  <span className="inline-flex items-center gap-1 rounded-tl-2xl rounded-br-xl bg-slate-950/45 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[10px] font-black tracking-widest text-white/90">
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <span className="text-red-500">/</span>
                  </span>

                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white transition-all duration-300 group-hover:bg-red-600 group-hover:border-red-600 group-hover:rotate-45">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>

                {/* Content Label Container */}
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex flex-col justify-end z-10">
                  <div className="h-0.5 w-6 bg-red-600 rounded-full mb-2.5 transition-all duration-300 group-hover:w-11" />

                  <h3 className="font-black text-white text-base sm:text-lg tracking-tight uppercase leading-snug">
                    {category.name}
                  </h3>

                  <p className="text-[11px] font-semibold text-white/75 tracking-wide mt-0.5 flex items-center gap-1.5">
                    <span className="text-red-500 font-bold">/</span>
                    <span>{category.japanese}</span>
                  </p>

                  {/* Interactive Call to Action Indicator */}
                  <div className="mt-3.5 pt-2.5 border-t border-white/15 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/75 group-hover:text-white transition-colors duration-300">
                    <span>Shop Now</span>
                    <ArrowRight className="h-3.5 w-3.5 text-red-500 transition-transform duration-300 group-hover:translate-x-1" />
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