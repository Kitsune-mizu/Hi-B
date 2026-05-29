import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatDate, formatPrice } from "@/lib/format";
import { ArrowLeft, MapPin, CreditCard, Truck } from "lucide-react";
import { CancelOrderButton } from "@/components/account/cancel-order-button";
import { InvoiceDisplay } from "@/components/account/invoice-display";

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

const statusColors: Record<string, string> = {
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  preparing: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  shipped: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  delivered: "bg-green-500/10 text-green-600 border-green-500/20",
  cancelled: "bg-red-500/10 text-red-600 border-red-500/20",
  canceled_request: "bg-slate-500/10 text-slate-700 border-slate-500/20",
};

const statusSteps = [
  "pending",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
];

const statusLabels: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  canceled_request: "Cancellation Requested",
};

export default async function OrderDetailPage({
  params,
}: OrderDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  const { data: order } = await supabase
    .from("orders")
    .select(
      `
      id,
      order_number,
      total_price,
      status,
      created_at,
      updated_at,
      payment_method,
      shipping_method,
      shipping_address,
      invoice_url,
      user_id,
      order_items (
        id,
        quantity,
        price,
        products (id, name, slug, image_url)
      )
    `,
    )
    .eq("id", id)
    .eq("user_id", authUser!.id)
    .single();

  if (!order) {
    notFound();
  }

  const currentStepIndex = statusSteps.indexOf(order.status);
  const canCancel = ["pending", "confirmed"].includes(order.status);

  return (
    <div>
      <Link
        href="/account/orders"
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-900 mb-6 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Orders
      </Link>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-xl font-mono font-black text-slate-900 tracking-tight">Order #{order.order_number || order.id.slice(0, 8).toUpperCase()}</h1>
          <p className="text-xs font-medium text-slate-400 mt-0.5">
            {formatDate(order.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide shadow-none ${statusColors[order.status] || ""}`}
          >
            {statusLabels[order.status] || order.status}
          </Badge>
        </div>
      </div>

      {/* Order Progress */}
      {order.status !== "cancelled" && (
        <Card className="mb-6 border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between relative px-2">
              {/* Progress Line */}
              <div className="absolute top-4 left-4 right-4 h-0.5 bg-slate-100" />
              <div
                className="absolute top-4 left-4 h-0.5 bg-slate-900 transition-all rounded-full"
                style={{
                  width: `${Math.max(0, (currentStepIndex / (statusSteps.length - 1)) * 95)}%`,
                }}
              />

              {/* Steps */}
              {statusSteps.map((step, index) => (
                <div
                  key={step}
                  className="relative z-10 flex flex-col items-center"
                >
                  <div
                    className={`h-8 w-8 rounded-xl flex items-center justify-center text-xs font-bold border transition-all ${
                      index <= currentStepIndex
                        ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                        : "bg-white text-slate-400 border-slate-200"
                    }`}
                  >
                    {index + 1}
                  </div>
                  <span className={`mt-2 text-[10px] font-bold uppercase tracking-wider hidden sm:block ${index <= currentStepIndex ? "text-slate-800" : "text-slate-400"}`}>
                    {step}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        {/* Order Items */}
        <div className="md:col-span-2">
          <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
            <CardHeader className="pb-4">
              {/* Format Judul Modifikasi */}
              <CardTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
                ORDER ITEMS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">注文商品</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.order_items.map(
                  (item: {
                    id: string;
                    quantity: number;
                    price: number;
                    products: {
                      id: string;
                      name: string;
                      slug: string;
                      image_url: string | null;
                    }[];
                  }) => {
                    const product = item.products?.[0];
                    if (!product) return null;

                    return (
                      <div key={item.id} className="flex gap-4 items-center">
                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-50 border border-slate-100">
                          {product.image_url ? (
                            <Image
                              src={product.image_url}
                              alt={product.name}
                              fill
                              className="object-cover"
                              sizes="64px"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-slate-300 text-xs font-bold select-none">
                              光
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/products/${product.slug}`}
                            className="font-semibold text-sm text-slate-800 hover:text-slate-600 transition-colors line-clamp-1 leading-snug"
                          >
                            {product.name}
                          </Link>
                          <p className="text-xs font-medium text-slate-400 mt-0.5">
                            Qty: {item.quantity} x {formatPrice(item.price)}
                          </p>
                        </div>
                        <p className="text-sm font-bold text-slate-900 shrink-0">
                          {formatPrice(item.price * item.quantity)}
                        </p>
                      </div>
                    );
                  },
                )}
              </div>

              <Separator className="my-4 bg-slate-100" />

              <div className="flex justify-between items-baseline pt-1">
                <span className="font-black text-xs text-slate-900 uppercase tracking-wider">TOTAL</span>
                <span className="text-lg font-black text-red-600 tracking-tight">
                  {formatPrice(order.total_price)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Order Details Sidebar */}
        <div className="space-y-4">
          {/* Shipping Address */}
          <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
            <CardHeader className="pb-2">
              {/* Format Judul Modifikasi */}
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                <MapPin className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
                SHIPPING ADDRESS <span className="text-red-600 mx-1 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">お届け先住所</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs font-medium text-slate-600 whitespace-pre-line leading-relaxed">
                {order.shipping_address || "Not provided"}
              </p>
            </CardContent>
          </Card>

          {/* Payment Method */}
          <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
            <CardHeader className="pb-2">
              {/* Format Judul Modifikasi */}
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                <CreditCard className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
                PAYMENT METHOD <span className="text-red-600 mx-1 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">支払い方法</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs font-bold text-slate-700 capitalize">
                {order.payment_method === "cod"
                  ? "Cash on Delivery"
                  : order.payment_method || "Not specified"}
              </p>
            </CardContent>
          </Card>

          {/* Shipping Method */}
          <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
            <CardHeader className="pb-2">
              {/* Format Judul Modifikasi */}
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                <Truck className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
                SHIPPING METHOD <span className="text-red-600 mx-1 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">配送方法</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs font-bold text-slate-700 capitalize">
                {order.shipping_method || "Standard"} Shipping
              </p>
            </CardContent>
          </Card>

          {/* Invoice Display */}
          <InvoiceDisplay orderId={order.id} orderNumber={order.order_number} />

          {/* Actions */}
          {canCancel && (
            <CancelOrderButton orderId={order.id} orderStatus={order.status} />
          )}
        </div>
      </div>
    </div>
  );
}