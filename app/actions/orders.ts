"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { generateOrderId } from "@/lib/order-id";

import {
  notifyAdminsNewOrder,
  notifyAdminsOrderCancelled,
} from "@/lib/helpers/notification-helpers";

import { sendOrderConfirmationEmail } from "@/lib/helpers/email-helpers";

import {
  isValidShippingMethod,
  isValidCarrier,
  isValidCarrierForMethod,
  type ShippingMethod,
  type Carrier,
} from "@/lib/constants/shipping";

import {
  validateEmail,
  validatePhone,
} from "@/lib/helpers/address-helpers";

interface OrderItem {
  product_id: string;
  quantity: number;
  price: number;
}

interface CreateOrderParams {
  totalPrice: number;
  paymentMethod: "card" | "cod";
  shippingMethod: ShippingMethod;
  carrier: Carrier;
  shippingAddress: string;
  items: OrderItem[];
  notes?: string;
}

export async function createOrderAction(
  params: CreateOrderParams
) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "Not authenticated",
    };
  }

  // =========================
  // VALIDATION
  // =========================

  if (!params.items || params.items.length === 0) {
    return {
      error: "No items provided",
    };
  }

  if (
    !["card", "cod"].includes(params.paymentMethod)
  ) {
    return {
      error: "Invalid payment method",
    };
  }

  // Validate shipping address for fake/invalid data
  const addressLines = params.shippingAddress.split('\n');
  if (addressLines.length < 2) {
    return {
      error: "Invalid shipping address format",
    };
  }

  // Check for suspicious patterns in address
  const addressText = params.shippingAddress.toLowerCase();
  const suspiciousPatterns = [
    'test', 'fake', 'dummy', 'sample', 'example',
    '123456', 'abcdef', 'xxxxx', 'yyyyy', 'zzzzz',
    'null', 'undefined', 'na', 'n/a'
  ];

  for (const pattern of suspiciousPatterns) {
    if (addressText.includes(pattern)) {
      return {
        error: "Invalid shipping address information",
      };
    }
  }

  // Validate total price is reasonable
  if (params.totalPrice <= 0 || params.totalPrice > 1000000) {
    return {
      error: "Invalid total price",
    };
  }

  // Check for suspicious order patterns (potential bot/scam)
  const totalQuantity = params.items.reduce((sum, item) => sum + item.quantity, 0);
  if (totalQuantity > 100) {
    return {
      error: "Order quantity exceeds maximum limit",
    };
  }

  // Check for same product with excessive quantity
  for (const item of params.items) {
    if (item.quantity > 50) {
      return {
        error: "Individual item quantity exceeds maximum limit",
      };
    }
  }

  // Check for rapid orders from same user (potential bot)
  const { data: recentOrders } = await supabase
    .from("orders")
    .select("id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(5);

  if (recentOrders && recentOrders.length > 0) {
    const lastOrder = recentOrders[0];
    const timeSinceLastOrder = Date.now() - new Date(lastOrder.created_at).getTime();
    const fiveMinutes = 5 * 60 * 1000;

    if (timeSinceLastOrder < fiveMinutes) {
      return {
        error: "Please wait before placing another order",
      };
    }
  }

  // Validate shipping method
  if (
    !isValidShippingMethod(
      params.shippingMethod
    )
  ) {
    return {
      error: `Invalid shipping method: ${params.shippingMethod}`,
    };
  }

  // Validate carrier
  if (!isValidCarrier(params.carrier)) {
    return {
      error: `Invalid carrier: ${params.carrier}`,
    };
  }

  // Validate carrier belongs to shipping method
  if (
    !isValidCarrierForMethod(
      params.carrier,
      params.shippingMethod
    )
  ) {
    return {
      error: `Carrier ${params.carrier} is not available for ${params.shippingMethod} shipping`,
    };
  }

  const orderStatus =
    "pending" as const;

  const orderNumber =
    generateOrderId();

  // =========================
  // CREATE ORDER
  // =========================

  const {
    data: order,
    error: orderError,
  } = await supabase
    .from("orders")
    .insert({
      user_id: user.id,

      total_price:
        params.totalPrice,

      payment_method:
        params.paymentMethod,

      shipping_method:
        params.shippingMethod,

      carrier: params.carrier,

      shipping_address:
        params.shippingAddress,

      status: orderStatus,

      order_number: orderNumber,

      notes: params.notes || null,
    })
    .select("id")
    .single();

  if (orderError || !order) {
    console.error(
      "Create order error:",
      orderError
    );

    return {
      error:
        orderError?.message ||
        "Failed to create order",
    };
  }

  // =========================
  // CREATE ORDER ITEMS
  // =========================

  const orderItems =
    params.items.map((item) => ({
      order_id: order.id,
      product_id: item.product_id,
      quantity: item.quantity,
      price: item.price,
    }));

  const {
    error: itemsError,
  } = await supabase
    .from("order_items")
    .insert(orderItems);

  if (itemsError) {
    // rollback order
    await supabase
      .from("orders")
      .delete()
      .eq("id", order.id);

    return {
      error: itemsError.message,
    };
  }

  // =========================
  // UPDATE STOCK
  // =========================

  for (const item of params.items) {
    const { data: product } =
      await supabase
        .from("products")
        .select("stock")
        .eq("id", item.product_id)
        .single();

    if (product) {
      const newStock = Math.max(
        0,
        product.stock - item.quantity
      );

      const {
        error: stockError,
      } = await supabase
        .from("products")
        .update({
          stock: newStock,
        })
        .eq("id", item.product_id);

      if (stockError) {
        console.error(
          "Stock update failed:",
          stockError.message
        );
      }
    }
  }

  // =========================
  // CLEAR CART
  // =========================

  await supabase
    .from("cart")
    .delete()
    .eq("user_id", user.id);

  // =========================
  // ADMIN NOTIFICATION
  // =========================

  try {
    const {
      data: customerProfile,
    } = await supabase
      .from("users")
      .select("name")
      .eq("id", user.id)
      .single();

    await notifyAdminsNewOrder(
      order.id,
      customerProfile?.name ||
        "Customer",
      params.totalPrice
    );
  } catch (error) {
    console.error(
      "Failed to notify admins:",
      error
    );
  }

  // =========================
  // EMAIL ITEMS
  // =========================

  let emailItems: {
    name: string;
    quantity: number;
    price: number;
  }[] = [];

  try {
    const productIds =
      params.items.map(
        (item) => item.product_id
      );

    const { data: products } =
      await supabase
        .from("products")
        .select("id, name")
        .in("id", productIds);

    emailItems = params.items.map(
      (item) => {
        const product =
          products?.find(
            (p) =>
              p.id === item.product_id
          );

        return {
          name:
            product?.name ||
            "Product",
          quantity: item.quantity,
          price: item.price,
        };
      }
    );
  } catch (error) {
    console.error(
      "Failed mapping email items:",
      error
    );
  }

  // =========================
  // SEND EMAIL
  // =========================

  try {
    const {
      data: userProfile,
    } = await supabase
      .from("users")
      .select("name, email")
      .eq("id", user.id)
      .single();

    if (userProfile?.email) {
      await sendOrderConfirmationEmail(
        userProfile.email,
        {
          orderNumber,

          customerName:
            userProfile.name ||
            "Customer",

          totalPrice:
            params.totalPrice,

          items: emailItems,

          orderId: order.id,
        }
      );
    }
  } catch (error) {
    console.error(
      "Failed to send email:",
      error
    );
  }

  // =========================
  // USER NOTIFICATION
  // =========================

  await supabase
    .from("notifications")
    .insert({
      user_id: user.id,

      message: `Your order #${orderNumber} has been placed successfully!`,

      link: `/account/orders/${order.id}`,

      type: "order",
    });

  // =========================
  // REVALIDATE
  // =========================

  revalidatePath("/", "layout");

  return {
    success: true,
    orderId: order.id,
  };
}

export async function cancelOrderAction(
  id: string
) {
  const supabase =
    await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "Not authenticated",
    };
  }

  const { data: order } =
    await supabase
      .from("orders")
      .select("id, status")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

  if (!order) {
    return {
      error: "Order not found",
    };
  }

  if (
    ![
      "pending",
      "confirmed",
    ].includes(order.status)
  ) {
    return {
      error:
        "Order cannot be cancelled at this stage",
    };
  }

  const { error } =
    await supabase
      .from("orders")
      .update({
        status: "cancelled",
      })
      .eq("id", id);

  if (error) {
    return {
      error: error.message,
    };
  }

  // =========================
  // ADMIN NOTIFICATION
  // =========================

  try {
    const {
      data: customerProfile,
    } = await supabase
      .from("users")
      .select("name")
      .eq("id", user.id)
      .single();

    await notifyAdminsOrderCancelled(
      id,
      customerProfile?.name ||
        "Customer"
    );
  } catch (error) {
    console.error(
      "Failed to notify admins of cancellation:",
      error
    );
  }

  // =========================
  // USER NOTIFICATION
  // =========================

  await supabase
    .from("notifications")
    .insert({
      user_id: user.id,

      message: `Your order #${id.slice(
        0,
        8
      )} has been cancelled.`,

      link: `/account/orders/${id}`,

      type: "order",
    });

  revalidatePath("/", "layout");

  return {
    success: true,
  };
}