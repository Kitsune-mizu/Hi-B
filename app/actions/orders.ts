"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { generateOrderId } from "@/lib/order-id";
import {
  notifyAdminsNewOrder,
  notifyAdminsOrderCancelRequest,
} from "@/lib/helpers/notification-helpers";
import { sendOrderConfirmationEmail } from "@/lib/helpers/email-helpers";
import type { Json } from "@/lib/database-types";
import {
  isValidShippingMethod,
  isValidCarrier,
  isValidCarrierForMethod,
  type ShippingMethod,
  type Carrier,
} from "@/lib/constants/shipping";

interface CreateOrderParams {
  paymentMethod: "card" | "cod";
  shippingMethod: ShippingMethod;
  carrier: Carrier;
  shippingAddress: string;
  idempotencyKey: string;
  notes?: string;
}

interface CreatedOrderItem {
  name: string;
  quantity: number;
  price: number;
}

interface CreatedOrder {
  id: string;
  orderNumber: string;
  totalPrice: number;
  items: CreatedOrderItem[];
  created: boolean;
}

function isJsonObject(
  value: Json | null,
): value is { [key: string]: Json | undefined } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCreatedOrder(value: Json | null): CreatedOrder | null {
  if (!isJsonObject(value)) return null;

  const {
    order_id: id,
    order_number: orderNumber,
    total_price: totalPrice,
    items,
    created,
  } = value;
  if (
    typeof id !== "string" ||
    typeof orderNumber !== "string" ||
    typeof totalPrice !== "number" ||
    !Array.isArray(items) ||
    typeof created !== "boolean"
  ) {
    return null;
  }

  const parsedItems: CreatedOrderItem[] = [];
  for (const item of items) {
    if (!isJsonObject(item)) return null;
    const { product_name: name, quantity, unit_price: price } = item;
    if (
      typeof name !== "string" ||
      typeof quantity !== "number" ||
      typeof price !== "number"
    ) {
      return null;
    }
    parsedItems.push({ name, quantity, price });
  }

  return { id, orderNumber, totalPrice, items: parsedItems, created };
}

export async function createOrderAction(params: CreateOrderParams) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      params.idempotencyKey,
    )
  ) {
    return { error: "Invalid checkout request. Please try again." };
  }

  if (params.paymentMethod !== "card" && params.paymentMethod !== "cod") {
    return { error: "Invalid payment method" };
  }

  if (
    typeof params.shippingAddress !== "string" ||
    params.shippingAddress.split("\n").length < 2
  ) {
    return { error: "Invalid shipping address format" };
  }

  if (typeof params.notes !== "undefined" && params.notes.length > 500) {
    return { error: "Order notes cannot exceed 500 characters" };
  }

  if (!isValidShippingMethod(params.shippingMethod)) {
    return { error: `Invalid shipping method: ${params.shippingMethod}` };
  }

  if (!isValidCarrier(params.carrier)) {
    return { error: `Invalid carrier: ${params.carrier}` };
  }

  if (!isValidCarrierForMethod(params.carrier, params.shippingMethod)) {
    return {
      error: `Carrier ${params.carrier} is not available for ${params.shippingMethod} shipping`,
    };
  }

  const orderNumber = generateOrderId();
  const { data, error: orderError } = await supabase.rpc(
    "create_order_from_cart",
    {
      p_order_number: orderNumber,
      p_payment_method: params.paymentMethod,
      p_shipping_method: params.shippingMethod,
      p_carrier: params.carrier,
      p_shipping_address: params.shippingAddress,
      p_notes: params.notes || null,
      p_idempotency_key: params.idempotencyKey,
    },
  );

  if (orderError) {
    console.error("Create order transaction failed:", orderError.message);
    return { error: orderError.message || "Failed to create order" };
  }

  const order = parseCreatedOrder(data);
  if (!order) {
    console.error("Create order transaction returned an invalid result");
    return {
      error:
        "The order may have been placed. Check your order history before trying again.",
    };
  }

  if (!order.created) {
    revalidatePath("/", "layout");
    return {
      success: true,
      orderId: order.id,
    };
  }

  const { data: customerProfile, error: profileError } = await supabase
    .from("users")
    .select("name, email")
    .eq("id", user.id)
    .single();

  if (profileError) {
    console.error("Failed to load order customer profile:", profileError.message);
  }

  try {
    await notifyAdminsNewOrder(
      order.id,
      customerProfile?.name || "Customer",
      order.totalPrice,
    );
  } catch (error) {
    console.error("Failed to notify admins:", error);
  }

  try {
    if (customerProfile?.email) {
      await sendOrderConfirmationEmail(customerProfile.email, {
        orderNumber: order.orderNumber,
        customerName: customerProfile.name || "Customer",
        totalPrice: order.totalPrice,
        items: order.items,
        orderId: order.id,
      });
    }
  } catch (error) {
    console.error("Failed to send email:", error);
  }

  const { error: notificationError } = await supabase.from("notifications").insert({
    user_id: user.id,
    message: `Your order #${order.orderNumber} has been placed successfully!`,
    link: `/account/orders/${order.id}`,
    type: "order",
  });

  if (notificationError) {
    console.error("Failed to create order notification:", notificationError.message);
  }

  revalidatePath("/", "layout");

  return {
    success: true,
    orderId: order.id,
  };
}

export async function cancelOrderAction(id: string) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const reason = "Customer requested order cancellation.";
  const { error } = await supabase.rpc("request_order_cancellation", {
    p_order_id: id,
    p_reason: reason,
  });

  if (error) {
    return { error: error.message };
  }

  const { data: customerProfile, error: profileError } = await supabase
    .from("users")
    .select("name")
    .eq("id", user.id)
    .single();

  if (profileError) {
    console.error("Failed to load cancellation customer profile:", profileError.message);
  }

  try {
    await notifyAdminsOrderCancelRequest(
      id,
      customerProfile?.name || "Customer",
      reason,
    );
  } catch (notifyError) {
    console.error("Failed to notify admins of cancellation:", notifyError);
  }

  const { error: notificationError } = await supabase.from("notifications").insert({
    user_id: user.id,
    message: `Your cancellation request was sent. Reason: ${reason}`,
    link: `/account/orders/${id}`,
    type: "order_cancelled",
  });
  if (notificationError) {
    console.error("Failed to create cancellation notification:", notificationError.message);
  }

  revalidatePath("/", "layout");

  return { success: true };
}