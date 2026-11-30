"use client";

import Image from "next/image";
import Link from "next/link";
import { m, AnimatePresence, useMotionTemplate, useMotionValue } from "motion/react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CartItem, Product } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { useCartActions } from "@/hooks/use-cart-actions";

interface CartItemWithProduct extends CartItem {
  product?: Product;
}

interface CartItemsProps {
  items: CartItemWithProduct[];
}

interface CartItemRowProps {
  item: CartItemWithProduct;
  index: number;
  isLoading: boolean;
  onUpdateQuantity: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
}

function CartItemRow({
  item,
  index,
  isLoading,
  onUpdateQuantity,
  onRemove,
}: CartItemRowProps) {
  const mouseX = useMotionValue(-240);
  const mouseY = useMotionValue(-240);
  const spotlightBg = useMotionTemplate`radial-gradient(240px circle at ${mouseX}px ${mouseY}px, rgba(255, 230, 0, 0.12), rgba(220, 38, 38, 0.03) 50%, transparent 80%)`;

  if (!item.product) return null;
  const product = item.product;
  const hasDiscount = product.discount_price && product.discount_price < product.price;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <m.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16 }}
      transition={{
        duration: 0.35,
        delay: Math.min(index * 0.04, 0.24),
        ease: [0.22, 1, 0.36, 1],
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        mouseX.set(-240);
        mouseY.set(-240);
      }}
      className="group relative overflow-hidden flex gap-4 p-4 bg-white/95 rounded-2xl border border-slate-200/75 shadow-sm transition-all duration-300 hover:border-slate-300 hover:shadow-md"
    >
      {/* Cursor-Tracking Radial Spotlight */}
      <m.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: spotlightBg }}
      />

      {/* Subtle Left Red Accent Bar */}
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute left-0 top-4 bottom-4 w-[2px] bg-red-600/70 rounded-full opacity-75 group-hover:opacity-100 transition-opacity z-10"
      />
      {/* Subtle Bottom-Right Corner Bracket */}
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px] border-slate-300/75 transition-colors duration-300 group-hover:border-red-500/70 z-10"
      />

      {/* Product Image */}
      <div className="relative z-10 h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="96px"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-300 text-xs font-bold select-none">
            光
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="relative z-10 flex flex-1 flex-col justify-between">
        <div className="flex justify-between items-start gap-2">
          <div className="space-y-0.5">
            <Link
              href={`/products/${product.slug}`}
              className="font-semibold text-sm text-slate-800 hover:text-red-600 transition-colors line-clamp-1 leading-snug"
            >
              {product.name}
            </Link>
            <div>
              {hasDiscount ? (
                <div className="flex items-baseline gap-2">
                  <p className="text-sm font-black text-red-600 tracking-tight">
                    {formatPrice(product.discount_price!)}
                  </p>
                  <p className="text-[11px] font-medium text-slate-400 line-through">
                    {formatPrice(product.price)}
                  </p>
                </div>
              ) : (
                <p className="text-sm font-black text-slate-900 tracking-tight">
                  {formatPrice(product.price)}
                </p>
              )}
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors shrink-0"
            onClick={() => onRemove(item.id)}
            disabled={isLoading}
            aria-label="Remove item from cart"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        {/* Quantity Controls & Row Total */}
        <div className="flex items-center justify-between mt-3 pt-2 border-t border-dashed border-slate-100">
          <div className="flex items-center border border-slate-200 bg-white rounded-xl overflow-hidden h-9 shadow-sm">
            <Button
              variant="ghost"
              size="icon"
              className="h-full w-9 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-none border-r border-slate-100 transition-colors"
              onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
              disabled={item.quantity <= 1 || isLoading}
              aria-label="Decrease quantity"
            >
              <Minus className="h-3 w-3" />
            </Button>
            <span className="w-10 text-center text-sm font-bold text-slate-900 select-none">
              {item.quantity}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-full w-9 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-none border-l border-slate-100 transition-colors"
              onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
              disabled={isLoading || item.quantity >= product.stock}
              aria-label="Increase quantity"
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>

          <div className="text-right">
            <p className="text-sm font-black text-slate-900 tracking-tight">
              {formatPrice((hasDiscount ? product.discount_price! : product.price) * item.quantity)}
            </p>
          </div>
        </div>

        {/* Stock Warning */}
        {item.quantity >= product.stock && product.stock > 0 && (
          <p className="text-[10px] font-bold text-red-500 mt-1.5 bg-red-50/50 border border-red-100/60 rounded-lg px-2 py-0.5 w-fit">
            Only {product.stock} items available in stock
          </p>
        )}
      </div>
    </m.div>
  );
}

export function CartItems({ items }: CartItemsProps) {
  const { updateQuantity, removeFromCart, loadingId } = useCartActions();

  return (
    <div className="space-y-4">
      <AnimatePresence initial={false}>
        {items.map((item, index) => (
          <CartItemRow
            key={item.id}
            item={item}
            index={index}
            isLoading={loadingId === item.id}
            onUpdateQuantity={updateQuantity}
            onRemove={removeFromCart}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}