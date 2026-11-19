import Image from "next/image";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import { ShieldCheck, Lock, Truck } from "lucide-react";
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
    /* Hanya menambahkan class rounded-2xl pada Card utama */
    <Card className="border-none shadow-sm bg-neutral-50/50 rounded-2xl">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl font-heading font-bold uppercase tracking-tight">
            Summary <span className="text-red-600">/</span> 概要
          </CardTitle>
          <Badge variant="outline" className="font-mono text-[10px]">
            {items.length} ITEMS
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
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
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white border border-neutral-100 shadow-sm">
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
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-xs text-neutral-500">
                      Qty: {item.quantity}
                    </p>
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
          <Separator className="bg-neutral-200/60" />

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

          <Separator className="bg-neutral-200/60" />

          <div className="flex justify-between items-end pt-2">
            <div>
              <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest leading-none mb-1">
                Total Amount
              </p>
              <p className="text-xs text-neutral-400 font-heading">
                合計金額
              </p>
            </div>
            <span className="text-3xl font-heading font-bold text-neutral-900 tracking-tighter">
              {formatPrice(total)}
            </span>
          </div>
        </div>

        {/* Trust Badges */}
        <div className="pt-6 grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-white border border-neutral-100 text-center gap-2">
            <ShieldCheck className="h-5 w-5 text-red-600" />
            <span className="text-[10px] font-bold uppercase tracking-tight text-neutral-500">
              Secure Checkout
            </span>
          </div>
          <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-white border border-neutral-100 text-center gap-2">
            <Lock className="h-5 w-5 text-red-600" />
            <span className="text-[10px] font-bold uppercase tracking-tight text-neutral-500">
              Data Protected
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}