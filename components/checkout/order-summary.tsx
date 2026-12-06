import Image from "next/image";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { ShieldCheck, Lock, Truck, CreditCard, Banknote } from "lucide-react";
import { getCheckoutUnitPrice } from "@/lib/helpers/checkout-pricing";

interface OrderItem {
  id: string;
  quantity: number;
  products: {
    id: string;
    name: string;
    slug: string;
    price: number;
    discount_price: number | null;
    image_url: string | null;
    payment_methods?: string[] | null;
  } | null;
}

interface OrderSummaryProps {
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  tax?: number;
  total: number;
}

export function OrderSummary({
  items,
  subtotal,
  shipping,
  tax = 0,
  total,
}: OrderSummaryProps) {
  return (
    <Card className="relative overflow-hidden border border-slate-200/75 shadow-sm bg-white/95 rounded-2xl">
      {/* Top Red Accent Line & Bottom-Right Corner Bracket */}
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-14 bg-red-600"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px] border-slate-300/80"
      />

      <CardHeader className="pb-4 border-b border-slate-100 bg-slate-50/40">
        <div className="flex items-center gap-1.5 mb-1">
          <span className="h-0.5 w-4 bg-red-600 rounded-full" />
          <span className="font-mono text-[9px] font-bold tracking-[0.25em] text-slate-400 uppercase">
            SUMMARY // LEDGER
          </span>
        </div>
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl font-heading font-bold uppercase tracking-tight flex items-center">
            Summary <span className="text-red-600 mx-1.5">/</span>{" "}
            <span className="normal-case text-lg text-slate-600">概要</span>
          </CardTitle>
          <Badge variant="outline" className="font-mono text-[10px] bg-white border-slate-200">
            {items.length} ITEMS
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-5">
        {/* Items */}
        <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin">
          {items.map((item) => {
            if (!item.products) return null;
            const product = item.products;
            const unitPrice = getCheckoutUnitPrice(
              product.price,
              product.discount_price,
            );

            return (
              <div key={item.id} className="flex gap-4 group">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-50 border border-slate-100 shadow-sm">
                  {product.image_url ? (
                    <Image
                      src={product.image_url}
                      alt={product.name}
                      fill
                      className="object-cover transition-transform group-hover:scale-110"
                      sizes="80px"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-neutral-300 font-heading text-xl">
                      光
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  <Link
                    href={`/products/${product.slug}`}
                    className="text-sm font-medium hover:text-red-600 transition-colors line-clamp-1"
                  >
                    {product.name}
                  </Link>
                  <div className="flex items-center justify-between mt-1.5 gap-2">
                    <div className="space-y-1">
                      <p className="text-xs text-neutral-500">
                        Qty: {item.quantity}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {((Array.isArray(product.payment_methods) && product.payment_methods.length > 0
                          ? product.payment_methods
                          : ["card", "cod"]
                        ).map((m) => m.toLowerCase())).includes("card") && (
                          <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            <CreditCard className="h-2.5 w-2.5" /> Card
                          </span>
                        )}
                        {((Array.isArray(product.payment_methods) && product.payment_methods.length > 0
                          ? product.payment_methods
                          : ["card", "cod"]
                        ).map((m) => m.toLowerCase())).includes("cod") && (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                            <Banknote className="h-2.5 w-2.5" /> COD
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {unitPrice < product.price ? (
                        <div className="flex flex-col items-end">
                          <p className="text-sm font-bold text-neutral-900">
                            {formatPrice(unitPrice * item.quantity)}
                          </p>
                          <p className="text-xs text-neutral-400 line-through">
                            {formatPrice(product.price * item.quantity)}
                          </p>
                        </div>
                      ) : (
                        <p className="text-sm font-bold text-neutral-900">
                          {formatPrice(product.price * item.quantity)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-4 pt-2">
          <Separator className="bg-slate-100" />

          {/* Totals */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Subtotal</span>
              <span className="font-medium">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">Shipping</span>
              <span className="font-medium text-green-600">
                {shipping === 0 ? (
                  <span className="flex items-center gap-1.5 uppercase text-[10px] font-bold tracking-wider">
                    <Truck className="h-3 w-3" /> FREE
                  </span>
                ) : (
                  formatPrice(shipping)
                )}
              </span>
            </div>
            {tax > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-neutral-500">Estimated Tax</span>
                <span className="font-medium">{formatPrice(tax)}</span>
              </div>
            )}
          </div>

          <Separator className="bg-slate-100" />

          <div className="flex justify-between items-end pt-2">
            <div>
              <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest leading-none mb-1">
                Total Amount
              </p>
              <p className="text-xs text-neutral-400 font-heading">
                合計金額
              </p>
            </div>
            <span className="text-3xl font-heading font-bold text-red-600 tracking-tighter">
              {formatPrice(total)}
            </span>
          </div>
        </div>

        {/* Trust Badges */}
        <div className="pt-4 grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-50/70 border border-slate-200/60 text-center gap-2">
            <ShieldCheck className="h-5 w-5 text-red-600" />
            <span className="text-[10px] font-bold uppercase tracking-tight text-slate-600">
              Secure Checkout
            </span>
          </div>
          <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-50/70 border border-slate-200/60 text-center gap-2">
            <Lock className="h-5 w-5 text-red-600" />
            <span className="text-[10px] font-bold uppercase tracking-tight text-slate-600">
              Data Protected
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}