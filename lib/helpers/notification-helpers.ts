"use server";

import { createAdminClient } from "@/lib/supabase/server";

export interface NotificationData {
  userId: string;
  type:
    | "new_order"
    | "low_stock"
    | "product_update"
    | "order_confirmed"
    | "order_preparing"
    | "order_shipped"
    | "order_delivered"
    | "order_cancelled";
  message: string;
  link?: string | null;
}

type NotificationCategory = "order" | "inventory" | "general";
type NotificationPriority = "low" | "normal" | "high";

function getNotificationCategory(
  type: NotificationData["type"],
): NotificationCategory {
  switch (type) {
    case "new_order":
    case "order_confirmed":
    case "order_preparing":
    case "order_shipped":
    case "order_delivered":
    case "order_cancelled":
      return "order";

    case "low_stock":
      return "inventory";

    default:
      return "general";
  }
}

function getNotificationPriority(
  type: NotificationData["type"],
): NotificationPriority {
  switch (type) {
    case "new_order":
    case "order_cancelled":
    case "low_stock":
      return "high";

    default:
      return "normal";
  }
}

/**
 * Create a notification for a user
 */
export async function createNotification(
  data: NotificationData,
) {
  const supabase = createAdminClient();

  try {
    const payload = {
      user_id: data.userId,
      type: data.type,
      message: data.message.trim(),
      link: data.link ?? null,
      read_status: false,
      category: getNotificationCategory(data.type),
      priority: getNotificationPriority(data.type),
    };

    const { error } = await supabase
      .from("notifications")
      .insert(payload);

    if (error) {
      console.error(
        "[notifications] Error creating notification:",
        error,
      );

      return {
        success: false,
        error: error.message,
      };
    }

    console.log(
      "[notifications] Notification created successfully for user:",
      data.userId,
    );

    return {
      success: true,
    };
  } catch (error) {
    console.error(
      "[notifications] Error in createNotification:",
      error,
    );

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create notification",
    };
  }
}

/**
 * Create notification for new order (for admin)
 */
export async function createNewOrderNotification(
  adminId: string,
  orderId: string,
  customerName: string,
  totalAmount: number,
) {
  return createNotification({
    userId: adminId,
    type: "new_order",
    message: `新規注文: ${customerName} - $${totalAmount.toFixed(
      2,
    )}`,
    link: `/admin/orders?search=${orderId}`,
  });
}

/**
 * Create notification for order cancelled (for admin)
 */
export async function createOrderCancelledAdminNotification(
  adminId: string,
  orderId: string,
  customerName: string,
) {
  return createNotification({
    userId: adminId,
    type: "order_cancelled",
    message: `注文キャンセル: ${customerName} has cancelled an order`,
    link: `/admin/orders?search=${orderId}`,
  });
}

/**
 * Create notification for low stock (for admin)
 */
export async function createLowStockNotification(
  adminId: string,
  productId: string,
  productName: string,
  stock: number,
) {
  return createNotification({
    userId: adminId,
    type: "low_stock",
    message: `${productName} - Low stock: ${stock} remaining`,
    link: `/admin/products/${productId}/edit`,
  });
}

/**
 * Create notification for order confirmed (for customer)
 */
export async function createOrderConfirmedNotification(
  customerId: string,
  orderId: string,
  totalAmount: number,
) {
  return createNotification({
    userId: customerId,
    type: "order_confirmed",
    message: `ご注文ありがとうございます! Your order has been confirmed - $${totalAmount.toFixed(
      2,
    )}`,
    link: `/account/orders/${orderId}`,
  });
}

/**
 * Create notification for order preparing (for customer)
 */
export async function createOrderPreparingNotification(
  customerId: string,
  orderId: string,
) {
  return createNotification({
    userId: customerId,
    type: "order_preparing",
    message:
      "お待たせしております: Your order is being prepared and will ship soon",
    link: `/account/orders/${orderId}`,
  });
}

/**
 * Create notification for order shipped (for customer)
 */
export async function createOrderShippedNotification(
  customerId: string,
  orderId: string,
  trackingNumber?: string,
) {
  return createNotification({
    userId: customerId,
    type: "order_shipped",
    message: `発送済み: Your order has shipped! ${
      trackingNumber
        ? `Tracking: ${trackingNumber}`
        : ""
    }`.trim(),
    link: `/account/orders/${orderId}`,
  });
}

/**
 * Create notification for order delivered (for customer)
 */
export async function createOrderDeliveredNotification(
  customerId: string,
  orderId: string,
) {
  return createNotification({
    userId: customerId,
    type: "order_delivered",
    message:
      "配達完了: Your order has been delivered! Thank you for your purchase",
    link: `/account/orders/${orderId}`,
  });
}

export async function parseCancelReason(value: string | null) {
  if (!value) {
    return { originalStatus: null, reason: "" };
  }

  try {
    const parsed = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.reason === "string"
    ) {
      return {
        originalStatus:
          typeof parsed.from === "string" ? parsed.from : null,
        reason: parsed.reason,
      };
    }
  } catch {
    // ignore invalid JSON
  }

  return { originalStatus: null, reason: value };
}

export async function createOrderCancelRequestAdminNotification(
  adminId: string,
  orderId: string,
  customerName: string,
  reason: string,
) {
  return createNotification({
    userId: adminId,
    type: "order_cancelled",
    message: `Cancel request from ${customerName}: ${reason}`,
    link: `/admin/orders?search=${orderId}`,
  });
}

export async function createOrderCancelledByAdminNotification(
  customerId: string,
  orderId: string,
  reason: string,
) {
  return createNotification({
    userId: customerId,
    type: "order_cancelled",
    message: `Your order has been cancelled by admin. Reason: ${reason}`,
    link: `/account/orders/${orderId}`,
  });
}

export async function createOrderCancelRejectedNotification(
  customerId: string,
  orderId: string,
  reason: string,
) {
  return createNotification({
    userId: customerId,
    type: "order_cancelled",
    message: `Your cancellation request was rejected. Reason: ${reason}`,
    link: `/account/orders/${orderId}`,
  });
}

export async function notifyAdminsOrderCancelRequest(
  orderId: string,
  customerName: string,
  reason: string,
) {
  const admins = await getAllAdmins();

  if (admins.length === 0) {
    console.warn(
      "[notifications] No admin users found to notify",
    );

    return {
      success: false,
      error: "No admin users found",
    };
  }

  try {
    const results = await Promise.allSettled(
      admins.map((adminId) =>
        createOrderCancelRequestAdminNotification(
          adminId,
          orderId,
          customerName,
          reason,
        ),
      ),
    );

    const rejected = results.filter(
      (result) => result.status === "rejected",
    );

    const failed = results.filter(
      (result) =>
        result.status === "fulfilled" &&
        result.value?.success === false,
    );

    if (rejected.length > 0 || failed.length > 0) {
      console.error(
        "[notifications] Failed to notify some admins of cancel request",
        {
          rejected,
          failed,
        },
      );

      return {
        success: false,
        notifiedAdmins: admins.length,
        failedCount: rejected.length + failed.length,
      };
    }

    return {
      success: true,
      notifiedAdmins: admins.length,
      failedCount: 0,
    };
  } catch (error) {
    console.error(
      "[notifications] Error notifying admins of cancel request:",
      error,
    );

    return {
      success: false,
      error: "Failed to notify admins",
    };
  }
}

/**
 * Get all admins for notifications
 */
export async function getAllAdmins() {
  const supabase = createAdminClient();

  try {
    const { data, error } = await supabase
      .from("users")
      .select("id, role");

    if (error) {
      console.error(
        "[notifications] Error fetching admins:",
        error,
      );

      return [];
    }

    const admins = (data || []).filter((user) => {
      return user.role === "admin";
    });

    return admins.map((admin) => admin.id);
  } catch (error) {
    console.error(
      "[notifications] Error in getAllAdmins:",
      error,
    );

    return [];
  }
}

/**
 * Notify all admins about a new order
 */
export async function notifyAdminsNewOrder(
  orderId: string,
  customerName: string,
  totalAmount: number,
) {
  console.log(
    "[notifications] notifyAdminsNewOrder called for order:",
    orderId,
  );

  const admins = await getAllAdmins();

  console.log(
    "[notifications] Found admins:",
    admins.length,
    admins,
  );

  if (admins.length === 0) {
    console.warn(
      "[notifications] No admin users found to notify",
    );

    return {
      success: false,
      error: "No admin users found",
    };
  }

  try {
    const results = await Promise.allSettled(
      admins.map((adminId) =>
        createNewOrderNotification(
          adminId,
          orderId,
          customerName,
          totalAmount,
        ),
      ),
    );

    const rejected = results.filter(
      (result) => result.status === "rejected",
    );

    const failed = results.filter(
      (result) =>
        result.status === "fulfilled" &&
        result.value?.success === false,
    );

    if (rejected.length > 0 || failed.length > 0) {
      console.error(
        "[notifications] Failed to notify some admins",
        {
          rejected,
          failed,
        },
      );

      return {
        success: false,
        notifiedAdmins: admins.length,
        failedCount: rejected.length + failed.length,
      };
    }

    return {
      success: true,
      notifiedAdmins: admins.length,
      failedCount: 0,
    };
  } catch (error) {
    console.error(
      "[notifications] Error notifying admins:",
      error,
    );

    return {
      success: false,
      error: "Failed to notify admins",
    };
  }
}

/**
 * Notify all admins about a cancelled order
 */
export async function notifyAdminsOrderCancelled(
  orderId: string,
  customerName: string,
) {
  const admins = await getAllAdmins();

  if (admins.length === 0) {
    console.warn(
      "[notifications] No admin users found to notify",
    );

    return {
      success: false,
      error: "No admin users found",
    };
  }

  try {
    const results = await Promise.allSettled(
      admins.map((adminId) =>
        createOrderCancelledAdminNotification(
          adminId,
          orderId,
          customerName,
        ),
      ),
    );

    const rejected = results.filter(
      (result) => result.status === "rejected",
    );

    const failed = results.filter(
      (result) =>
        result.status === "fulfilled" &&
        result.value?.success === false,
    );

    if (rejected.length > 0 || failed.length > 0) {
      console.error(
        "[notifications] Failed to notify some admins about cancellation",
        {
          rejected,
          failed,
        },
      );

      return {
        success: false,
        notifiedAdmins: admins.length,
        failedCount: rejected.length + failed.length,
      };
    }

    return {
      success: true,
      notifiedAdmins: admins.length,
      failedCount: 0,
    };
  } catch (error) {
    console.error(
      "[notifications] Error notifying admins of cancellation:",
      error,
    );

    return {
      success: false,
      error: "Failed to notify admins",
    };
  }
}