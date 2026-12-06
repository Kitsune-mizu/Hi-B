"use client";

import { ShoppingCart } from "lucide-react";

interface FloatingCartItemProps {
  onComplete: () => void;
}

export function FloatingCartItem({ onComplete }: FloatingCartItemProps) {
  return (
    <div
      className="fixed pointer-events-none"
      style={{
        animation: `floatToCart 1s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards`,
        left: "50%",
        top: "50%",
        transform: "translate(-50%, -50%)",
        zIndex: 9999,
      }}
      onAnimationEnd={onComplete}
    >
      {/* Tampilan dibuat simpel: Putih, aksen merah, membulat, dan rapi */}
      <div className="bg-white text-slate-800 border border-slate-200/80 p-3 px-4 rounded-xl flex items-center gap-2.5 shadow-lg select-none">
        <div className="bg-red-50 text-red-600 p-1.5 rounded-lg shrink-0">
          <ShoppingCart className="h-4 w-4" />
        </div>
        <span className="text-xs font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
          <span>Added to cart!</span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/20" />
        </span>
      </div>
    </div>
  );
}