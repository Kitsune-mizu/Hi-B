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

  const { data: order, error } = await supabase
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
      notes,
      order_items (
        id,
        quantity,
        price,
        product_id
      )
    `,
    )
    .eq("id", id)
    .eq("user_id", authUser!.id)
    .single();

  if (error || !order) {
    console.error("Order fetch error:", error);
    notFound();
  }

  // Fetch product details separately for each order item
  const orderItemsWithProducts = await Promise.all(
    (order.order_items || []).map(async (item: any) => {
      if (!item.product_id) return item;
      
      const { data: product } = await supabase
        .from("products")
        .select("id, name, slug, image_url, description, brand, category")
        .eq("id", item.product_id)
        .single();
      
      return {
        ...item,
        products: product ? [product] : []
      };
    })
  );

  const orderWithItems = {
    ...order,
    order_items: orderItemsWithProducts
  };

  console.log("Order with items:", JSON.stringify(orderWithItems, null, 2));

  const currentStepIndex = statusSteps.indexOf(orderWithItems.status);
  const canCancel = ["pending", "confirmed"].includes(orderWithItems.status);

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
          <h1 className="text-xl font-mono font-black text-slate-900 tracking-tight">Order #{orderWithItems.order_number || orderWithItems.id.slice(0, 8).toUpperCase()}</h1>
          <p className="text-xs font-medium text-slate-400 mt-0.5">
            {formatDate(orderWithItems.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide shadow-none ${statusColors[orderWithItems.status] || ""}`}
          >
            {statusLabels[orderWithItems.status] || orderWithItems.status}
          </Badge>
        </div>
      </div>

      {/* Order Progress */}
      {orderWithItems.status !== "cancelled" && (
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
              {!orderWithItems.order_items || orderWithItems.order_items.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm font-medium text-slate-400">No order items found</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orderWithItems.order_items.map(
                    (item: any) => {
                      const product = item.products?.[0];
                      if (!product) {
                        return (
                          <div key={item.id} className="flex gap-4 p-4 bg-slate-50/40 rounded-xl border border-slate-100">
                            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white border border-slate-200">
                              <div className="flex h-full items-center justify-center text-slate-300 text-xs font-bold select-none">
                                光
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm text-slate-800 line-clamp-1 leading-snug">
                                Product not found
                              </p>
                              <p className="text-xs font-medium text-slate-500 mt-2">
                                Qty: {item.quantity} x {formatPrice(item.price)}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-slate-900">
                                {formatPrice(item.price * item.quantity)}
                              </p>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={item.id} className="flex gap-4 p-4 bg-slate-50/40 rounded-xl border border-slate-100">
                          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white border border-slate-200">
                            {product.image_url ? (
                              <Image
                                src={product.image_url}
                                alt={product.name}
                                fill
                                className="object-cover"
                                sizes="80px"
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
                            <div className="flex items-center gap-2 mt-1">
                              {product.brand && (
                                <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                                  {product.brand}
                                </span>
                              )}
                              {product.category && (
                                <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                                  {product.category}
                                </span>
                              )}
                            </div>
                            {product.description && (
                              <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                                {product.description}
                              </p>
                            )}
                            <p className="text-xs font-medium text-slate-500 mt-2">
                              Qty: {item.quantity} x {formatPrice(item.price)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-bold text-slate-900">
                              {formatPrice(item.price * item.quantity)}
                            </p>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              )}

              <Separator className="my-4 bg-slate-100" />

              <div className="flex justify-between items-baseline pt-1">
                <span className="font-black text-xs text-slate-900 uppercase tracking-wider">TOTAL</span>
                <span className="text-lg font-black text-red-600 tracking-tight">
                  {formatPrice(orderWithItems.total_price)}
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
                {orderWithItems.shipping_address || "Not provided"}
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
                {orderWithItems.payment_method === "cod"
                  ? "Cash on Delivery"
                  : orderWithItems.payment_method || "Not specified"}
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
                {orderWithItems.shipping_method || "Standard"} Shipping
              </p>
            </CardContent>
          </Card>

          {/* Order Notes */}
          {orderWithItems.notes && (
            <Card className="border-amber-200/60 shadow-sm rounded-2xl bg-amber-50/30 overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-black text-amber-800 tracking-tight flex items-center uppercase">
                  <span className="w-2 h-2 bg-amber-500 rounded-full mr-1.5 shrink-0" />
                  ORDER NOTES <span className="text-amber-600 mx-1 font-bold normal-case">/</span> <span className="normal-case font-bold text-amber-600">備考</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs font-medium text-slate-700 whitespace-pre-line leading-relaxed">
                  {orderWithItems.notes}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Invoice Display */}
          <InvoiceDisplay orderId={orderWithItems.id} orderNumber={orderWithItems.order_number} />

          {/* Actions */}
          {canCancel && (
            <CancelOrderButton orderId={orderWithItems.id} orderStatus={orderWithItems.status} />
          )}
        </div>
      </div>
    </div>
  );
}