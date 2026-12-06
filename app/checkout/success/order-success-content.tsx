"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Package, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { CyberGridBackdrop, CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";

interface OrderDetails {
  id: string;
  order_number: string;
  total_price: number;
  created_at: string;
  items_count: number;
  estimated_delivery: string;
}

export default function OrderSuccessPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    if (!orderId) {
      router.push("/");
      return;
    }

    const fetchOrder = async () => {
      try {
        if (!supabase) {
          router.push("/");
          return;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.push("/auth/login");
          return;
        }

        const { data, error } = await supabase
          .from("orders")
          .select(
            `
            id,
            order_number,
            total_price,
            created_at,
            updated_at,
            payment_method,
            shipping_method,
            shipping_address,
            invoice_url,
            user_id,
            status,
            order_items (count)
          `,
          )
          .eq("id", orderId)
          .eq("user_id", user.id)
          .single();

        if (error || !data) {
          toast.error("Order not found");
          router.push("/account/orders");
          return;
        }

        const deliveryDate = new Date();
        deliveryDate.setDate(deliveryDate.getDate() + 6);

        setTimeout(() => {
          setOrder({
            id: data.id,
            order_number: data.order_number,
            total_price: data.total_price,
            created_at: data.created_at,
            items_count: data.order_items?.[0]?.count || 0,
            estimated_delivery: deliveryDate.toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            }),
          });
          setIsLoading(false);
        }, 1200);
      } catch (error) {
        console.error("[v0] Error fetching order:", error);
        toast.error("Failed to load order details");
        setIsLoading(false);
      }
    };

    fetchOrder();
  }, [orderId, router, supabase]);

  if (isLoading) {
    return (
      <div className="min-h-screen relative overflow-hidden bg-slate-50/35 flex items-center justify-center px-4 select-none">
        <CyberGridBackdrop />
        <Card className="relative z-10 w-full max-w-sm border-slate-200/60 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
          <CardContent className="p-6 space-y-5">
            <div className="flex items-center justify-between text-[10px] font-black tracking-[0.2em] text-slate-400">
              <span>UPDATING SYSTEM</span>
              <span className="text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-100 font-mono">
                処理中
              </span>
            </div>

            <div className="h-[3px] w-full bg-slate-100 rounded-full overflow-hidden relative">
              <div className="h-full bg-red-600 rounded-full w-1/3 absolute left-0 top-0 animate-[loadingBar_1.5s_infinite_ease-in-out]" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-black text-slate-900 tracking-tight">
                Preparing Your Summary
              </p>
              <p className="text-[11px] font-medium text-slate-400 leading-normal">
                Securing connection to verify your adventure items...
              </p>
            </div>
          </CardContent>
        </Card>

        <style jsx global>{`
          @keyframes loadingBar {
            0% { left: -33%; width: 33%; }
            50% { width: 45%; }
            100% { left: 100%; width: 33%; }
          }
        `}</style>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="relative overflow-hidden flex flex-col items-center justify-center min-h-screen gap-3 bg-slate-50/35">
        <CyberGridBackdrop />
        <Package className="relative z-10 w-10 h-10 text-slate-300" />
        <p className="relative z-10 text-xs font-bold text-slate-400 uppercase tracking-wider">
          Order not found / 注文が見つかりません
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-slate-50/35 flex items-center justify-center pt-4 pb-12">
      <CyberGridBackdrop />
      <CyberHudLines code="AUTH // ORDER-SEALED" japaneseTag="ご注文確定" />

      {/* Background Kanji Watermarks */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
      >
        <span className="absolute -right-6 top-8 text-[200px] font-black text-slate-200/45 leading-none tracking-tighter">
          確定
        </span>
        <span className="absolute -left-10 bottom-10 text-[190px] font-black text-slate-200/35 leading-none tracking-tighter">
          完了
        </span>
      </div>

      <div className="container mx-auto px-4 max-w-xl relative z-10">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="relative">
              <div className="absolute inset-0 bg-red-500/10 rounded-full blur-xl" />
              <CheckCircle2 className="h-14 w-14 text-red-600 relative" />
            </div>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight uppercase whitespace-nowrap">
            ORDER CONFIRMED <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>{" "}
            <span className="normal-case font-bold text-slate-700">ご注文確定</span>
          </h1>
          <p className="text-slate-400 text-xs font-medium mt-2 max-w-sm mx-auto leading-relaxed">
            Your package has been successfully authorized. Thank you for shopping with us.
          </p>
        </div>

        {/* Order Info Metrics Card */}
        <Card className="mb-8 border-slate-200/60 shadow-sm rounded-2xl bg-white/95 overflow-hidden divide-y divide-slate-100">
          <div className="p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                Order Number / 注文番号
              </p>
              <p className="text-sm font-black text-slate-900 tracking-tight font-mono">
                #{order.order_number}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                Total Amount / 合計金額
              </p>
              <p className="text-sm font-black text-red-600 tracking-tight">
                ${order.total_price.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                Estimated Delivery / 配達予定日
              </p>
              <p className="text-xs font-bold text-slate-700">{order.estimated_delivery}</p>
            </div>

            <HankoStamp
              topChar="光"
              bottomChar="冒"
              subLabel="HIKARU"
              className="-rotate-6 scale-90 origin-right shrink-0 bg-white/90"
            />
          </div>
        </Card>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
          <Link href="/account/orders" className="flex-1">
            <Button
              variant="outline"
              className="w-full border-slate-200 bg-white/90 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-10 rounded-full text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
            >
              Order History
            </Button>
          </Link>
          <Link href="/products" className="flex-1">
            <Button className="w-full bg-slate-900 text-white hover:bg-slate-800 h-10 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm transition-colors">
              Continue Shopping
              <ArrowRight className="h-3.5 w-3.5 ml-1.5 shrink-0" />
            </Button>
          </Link>
        </div>

        {/* Support Footer Note */}
        <div className="text-center mt-10 pt-4 border-t border-dashed border-slate-200/70">
          <p className="text-slate-400 text-[11px] font-medium leading-relaxed">
            Need assistance?{" "}
            <Link href="/support" className="text-red-600 hover:underline font-bold uppercase tracking-wider ml-1">
              Contact Support (お問い合わせ)
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}