/**
 * Cart Items Component
 * Displays list of items in shopping cart with edit and remove options
 */

"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CartItem, Product } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { useCartActions } from "@/hooks/use-cart-actions";

/**
 * Extended cart item type with product data
 */
interface CartItemWithProduct extends CartItem {
  product?: Product;
}

/**
 * Cart items component props
 */
interface CartItemsProps {
  /** Array of cart items to display */
  items: CartItemWithProduct[];
}

/**
 * Cart Items Component
 * Displays each cart item with quantity controls and remove button
 */
export function CartItems({ items }: CartItemsProps) {
  const { updateQuantity, removeFromCart, loadingId } = useCartActions();

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center bg-slate-50/40 border border-dashed border-slate-200 rounded-2xl p-8">
        <div className="rounded-2xl bg-slate-100 border border-slate-200/60 p-4 mb-4 shadow-sm text-slate-500">
          <ShoppingBag className="h-8 w-8 text-slate-400" />
        </div>
        <h3 className="text-base font-bold text-slate-900 mb-1">Your cart is empty</h3>
        <p className="text-slate-400 text-sm font-medium mb-4">
          Looks like you haven&apos;t added any gears to your cart yet.
        </p>
        <Button asChild variant="outline" className="border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 font-bold rounded-xl text-xs h-10 shadow-sm px-6 uppercase tracking-wider transition-all">
          <Link href="/products">Continue Shopping</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item) => {
        if (!item.product) return null;
        const product = item.product;
        const isLoading = loadingId === item.id;
        const hasDiscount = product.discount_price && product.discount_price < product.price;

        return (
          <div
            key={item.id}
            className="flex gap-4 p-4 bg-white rounded-2xl border border-slate-200/60 shadow-sm transition-all hover:border-slate-200"
          >
            {/* Product Image */}
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
              {product.image_url ? (
                <Image
                  src={product.image_url}
                  alt={product.name}
                  fill
                  className="object-cover"
                  sizes="96px"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-slate-300 text-xs font-bold select-none">
                  光
                </div>
              )}
            </div>

            {/* Product Details */}
            <div className="flex flex-1 flex-col justify-between">
              <div className="flex justify-between items-start gap-2">
                <div className="space-y-0.5">
                  <Link
                    href={`/products/${product.slug}`}
                    className="font-semibold text-sm text-slate-800 hover:text-slate-600 transition-colors line-clamp-1 leading-snug"
                  >
                    {product.name}
                  </Link>
                  <div>
                    {hasDiscount ? (
                      <div className="flex items-baseline gap-2">
                        <p className="text-sm font-black text-red-600 tracking-tight">
                          {formatCurrency(product.discount_price!)}
                        </p>
                        <p className="text-[11px] font-medium text-slate-400 line-through">
                          {formatCurrency(product.price)}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm font-black text-slate-900 tracking-tight">
                        {formatCurrency(product.price)}
                      </p>
                    )}
                  </div>
                </div>
                
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors shrink-0"
                  onClick={() => removeFromCart(item.id)}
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
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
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
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    disabled={isLoading || item.quantity >= product.stock}
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                
                <div className="text-right">
                  <p className="text-sm font-black text-slate-900 tracking-tight">
                    {formatCurrency((hasDiscount ? product.discount_price! : product.price) * item.quantity)}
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
          </div>
        );
      })}
    </div>
  );
}