export const ORDER_STATUSES = [
  "pending",
  "processing",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "canceled_request",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const ADMIN_ASSIGNABLE_STATUSES: ReadonlySet<string> = new Set([
  "pending",
  "processing",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
]);

const CANCELLATION_RESTORE_STATUSES: ReadonlySet<string> = new Set([
  "pending",
  "processing",
  "confirmed",
  "preparing",
  "shipped",
]);

export function isAdminAssignableOrderStatus(
  value: unknown,
): value is Exclude<OrderStatus, "canceled_request"> {
  return typeof value === "string" && ADMIN_ASSIGNABLE_STATUSES.has(value);
}

export function isCancellationRestoreStatus(
  value: unknown,
): value is "pending" | "processing" | "confirmed" | "preparing" | "shipped" {
  return typeof value === "string" && CANCELLATION_RESTORE_STATUSES.has(value);
}
