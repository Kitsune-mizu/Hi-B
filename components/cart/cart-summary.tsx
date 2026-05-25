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
    <Card className="sticky top-24 border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
      <CardHeader className="pb-4">
        {/* Judul diubah menjadi UPPERCASE */}
        <CardTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center">
          ORDER SUMMARY <span className="text-red-600 mx-1.5 font-bold">/</span> 注文概要
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-5">
        {/* Summary Items */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center text-sm font-medium">
            <span className="text-slate-400">
              Subtotal ({itemCount} items)
            </span>
            <span className="text-slate-800 font-bold">{formatPrice(subtotal)}</span>
          </div>
          <div className="flex justify-between items-center text-sm font-medium">
            <span className="text-slate-400">Shipping</span>
            <span className={shipping === 0 ? "text-emerald-600 font-bold" : "text-slate-800 font-bold"}>
              {shipping === 0 ? "Free" : formatPrice(shipping)}
            </span>
          </div>
        </div>

        <Separator className="bg-slate-100" />

        {/* Total */}
        <div className="flex justify-between items-baseline font-black text-lg text-slate-900 tracking-tight">
          <span>TOTAL</span>
          <span className="text-xl text-red-600 font-black">{formatPrice(total)}</span>
        </div>

        {/* Free Shipping Progress */}
        {amountToFreeShipping > 0 && (
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 shadow-none">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 mb-2">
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
          <div className="flex items-center gap-2.5 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3.5 shadow-none animate-pulse">
            <Truck className="h-4 w-4 shrink-0" />
            <span>YOU QUALIFY FOR FREE SHIPPING!</span>
          </div>
        )}
      </CardContent>
      
      <CardFooter className="flex flex-col gap-3 pt-2">
        <Button asChild className="w-full bg-slate-900 text-white hover:bg-slate-800 h-11 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors" size="lg">
          <Link href="/checkout">PROCEED TO CHECKOUT</Link>
        </Button>
        <Button asChild variant="outline" className="w-full border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-11 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors">
          <Link href="/products">CONTINUE SHOPPING</Link>
        </Button>

        {/* Trust Badges */}
        <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>SECURE CHECKOUT</span>
        </div>
      </CardFooter>
    </Card>
  );
}