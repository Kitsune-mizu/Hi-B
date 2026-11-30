import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatDate, formatPrice } from "@/lib/format";
import { ArrowLeft } from "lucide-react";
import { OrderDetailSidebar } from "@/components/account/order-detail-sidebar";

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

const statusColors: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  processing: "bg-orange-50 text-orange-700 border-orange-200",
  confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  preparing: "bg-purple-50 text-purple-700 border-purple-200",
  shipped: "bg-cyan-50 text-cyan-700 border-cyan-200",
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
  canceled_request: "bg-slate-100 text-slate-700 border-slate-200",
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
  processing: "Processing",
  confirmed: "Confirmed",
  preparing: "Preparing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  canceled_request: "Cancellation Requested",
};

const statusJapanese: Record<string, string> = {
  pending: "保留中",
  processing: "処理中",
  confirmed: "確認済",
  preparing: "ご準備中",
  shipped: "発送済み",
  delivered: "配達完了",
  cancelled: "キャンセル",
  canceled_request: "キャンセル要求",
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
        products: product ? [product] : [],
      };
    }),
  );

  const orderWithItems = {
    ...order,
    order_items: orderItemsWithProducts,
  };

  const currentStepIndex = statusSteps.indexOf(orderWithItems.status);
  const canCancel = ["pending", "confirmed"].includes(orderWithItems.status);

  return (
    <div>
      <Link
        href="/account/orders"
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-900 mb-5 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Orders
      </Link>

      {/* Order Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="h-0.5 w-5 bg-red-600 rounded-full" />
            <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
              ORDER-LOG // DETAIL
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-wider text-slate-950 uppercase shadow-xs">
              RECEIPT
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-mono font-black text-slate-900 tracking-tight">
            Order #{orderWithItems.order_number || orderWithItems.id.slice(0, 8).toUpperCase()}
          </h1>
          <p className="text-xs font-medium text-slate-400 mt-0.5">
            {formatDate(orderWithItems.created_at)}
          </p>
        </div>

        <Badge
          variant="outline"
          className={`rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wide shadow-2xs ${
            statusColors[orderWithItems.status] || "bg-white text-slate-700 border-slate-200"
          }`}
        >
          <span>{statusLabels[orderWithItems.status] || orderWithItems.status}</span>
          {statusJapanese[orderWithItems.status] && (
            <>
              <span className="mx-1.5 font-normal opacity-50">/</span>
              <span className="normal-case font-bold">
                {statusJapanese[orderWithItems.status]}
              </span>
            </>
          )}
        </Badge>
      </div>

      {/* Order Progress */}
      {orderWithItems.status !== "cancelled" && (
        <Card className="mb-6 border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
          <CardContent className="pt-6 pb-5">
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute top-4 left-4 right-4 h-0.5 bg-slate-100" />
              <div
                className="absolute top-4 left-4 h-0.5 bg-slate-900 transition-all rounded-full"
                style={{
                  width: `${Math.max(0, (currentStepIndex / (statusSteps.length - 1)) * 95)}%`,
                }}
              />

              {statusSteps.map((step, index) => (
                <div
                  key={step}
                  className="relative z-10 flex flex-col items-center"
                >
                  <div
                    className={`h-8 w-8 rounded-xl flex items-center justify-center text-xs font-bold border transition-all ${
                      index === currentStepIndex
                        ? "bg-slate-950 text-[#FFE600] border-slate-950 ring-2 ring-[#FFE600]/60 shadow-sm"
                        : index < currentStepIndex
                          ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                          : "bg-white text-slate-400 border-slate-200"
                    }`}
                  >
                    {index + 1}
                  </div>
                  <span
                    className={`mt-2 text-[10px] font-bold uppercase tracking-wider hidden sm:block ${
                      index <= currentStepIndex ? "text-slate-800" : "text-slate-400"
                    }`}
                  >
                    {step}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Grid: items-start mencegah card kiri memanjang kosong saat single item */}
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {/* Order Items */}
        <div className="lg:col-span-2">
          <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-14 bg-red-600"
            />
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
                ORDER ITEMS{" "}
                <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>{" "}
                <span className="normal-case font-bold text-slate-500">
                  注文商品
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!orderWithItems.order_items || orderWithItems.order_items.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm font-medium text-slate-400">No order items found</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orderWithItems.order_items.map((item: any) => {
                    const product = item.products?.[0];
                    if (!product) {
                      return (
                        <div
                          key={item.id}
                          className="flex gap-4 p-4 bg-slate-50/70 rounded-xl border border-slate-100"
                        >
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
                      <div
                        key={item.id}
                        className="flex gap-4 p-4 bg-slate-50/70 rounded-xl border border-slate-100"
                      >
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
                            className="font-semibold text-sm text-slate-800 hover:text-red-600 transition-colors line-clamp-1 leading-snug"
                          >
                            {product.name}
                          </Link>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {product.brand && (
                              <span className="text-[10px] font-medium text-slate-600 bg-white border border-slate-200/70 px-2 py-0.5 rounded-full">
                                {product.brand}
                              </span>
                            )}
                            {product.category && (
                              <span className="text-[10px] font-medium text-slate-600 bg-white border border-slate-200/70 px-2 py-0.5 rounded-full">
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
                  })}
                </div>
              )}

              <Separator className="my-4 bg-slate-100" />

              <div className="flex justify-between items-baseline pt-1">
                <span className="font-black text-xs text-slate-900 uppercase tracking-wider">
                  TOTAL
                </span>
                <span className="text-lg font-black text-red-600 tracking-tight">
                  {formatPrice(orderWithItems.total_price)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Collapsible Dropdown Sidebar */}
        <div className="lg:col-span-1">
          <OrderDetailSidebar
            orderId={orderWithItems.id}
            orderNumber={orderWithItems.order_number}
            orderStatus={orderWithItems.status}
            shippingAddress={orderWithItems.shipping_address}
            paymentMethod={orderWithItems.payment_method}
            shippingMethod={orderWithItems.shipping_method}
            notes={orderWithItems.notes}
            canCancel={canCancel}
          />
        </div>
      </div>
    </div>
  );
}