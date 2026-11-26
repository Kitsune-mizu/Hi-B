"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/format";
import { Truck, ShieldCheck } from "lucide-react";

interface CartSummaryProps {
  subtotal: number;
  shipping: number;
  total: number;
  itemCount: number;
}

export function CartSummary({
  subtotal,
  shipping,
  total,
  itemCount,
}: CartSummaryProps) {
  const freeShippingThreshold = 100;
  const amountToFreeShipping = freeShippingThreshold - subtotal;

  return (
    <Card className="sticky top-24 border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
      {/* Top Red Accent Line & Bottom-Right Corner Bracket */}
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-14 bg-red-600"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px] border-slate-300/80"
      />

      <CardHeader className="pb-4 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-red-600 rounded-full shrink-0" />
          <span className="font-mono text-[9px] font-bold tracking-[0.25em] text-slate-400 uppercase">
            SUMMARY // CHECKOUT
          </span>
        </div>
        <CardTitle className="text-base xl:text-lg font-black text-slate-900 tracking-tight flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
          <span className="whitespace-nowrap">ORDER SUMMARY</span>
          <span className="text-red-600 font-bold select-none">/</span>
          <span className="font-bold text-slate-600 text-sm xl:text-base whitespace-nowrap">
            注文概要
          </span>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Summary Items */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center gap-3 text-sm font-medium">
            <span className="text-slate-400">
              Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
            <span className="text-slate-800 font-bold whitespace-nowrap">
              {formatPrice(subtotal)}
            </span>
          </div>
          <div className="flex justify-between items-center gap-3 text-sm font-medium">
            <span className="text-slate-400">Shipping</span>
            <span
              className={
                shipping === 0
                  ? "text-emerald-600 font-bold whitespace-nowrap"
                  : "text-slate-800 font-bold whitespace-nowrap"
              }
            >
              {shipping === 0 ? "Free" : formatPrice(shipping)}
            </span>
          </div>
        </div>

        <Separator className="bg-slate-100" />

        {/* Total */}
        <div className="flex justify-between items-baseline gap-3 font-black text-lg text-slate-900 tracking-tight">
          <span>TOTAL</span>
          <span className="text-xl text-red-600 font-black whitespace-nowrap">
            {formatPrice(total)}
          </span>
        </div>

        {/* Free Shipping Progress */}
        {amountToFreeShipping > 0 && (
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 shadow-none">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 mb-2 leading-snug">
              <Truck className="h-4 w-4 text-red-600 shrink-0" />
              <span>
                ADD <span className="text-red-600">{formatPrice(amountToFreeShipping)}</span> FOR FREE SHIPPING
              </span>
            </div>
            <div className="h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
              <div
                className="h-full bg-red-600 transition-all rounded-full"
                style={{
                  width: `${Math.min((subtotal / freeShippingThreshold) * 100, 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {shipping === 0 && (
          <div className="flex items-center gap-2.5 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3.5 shadow-none">
            <Truck className="h-4 w-4 shrink-0" />
            <span>YOU QUALIFY FOR FREE SHIPPING!</span>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-col gap-2.5 pt-2">
        <Button
          asChild
          className="w-full bg-slate-900 text-white hover:bg-slate-800 h-11 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
          size="lg"
        >
          <Link href="/checkout">PROCEED TO CHECKOUT</Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="w-full border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-11 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
        >
          <Link href="/products">CONTINUE SHOPPING</Link>
        </Button>

        {/* Trust Badges */}
        <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>SECURE CHECKOUT</span>
        </div>
      </CardFooter>
    </Card>
  );
}