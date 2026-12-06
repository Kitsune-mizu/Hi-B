import {
  ORDER_STATUSES,
  type OrderStatus,
} from "@/lib/constants";

export type { OrderStatus } from "@/lib/constants";

const ADMIN_ASSIGNABLE_STATUSES: ReadonlySet<string> = new Set(
  Object.values(ORDER_STATUSES).filter(
    (status) => status !== ORDER_STATUSES.CANCELED_REQUEST,
  ),
);

const CANCELLATION_RESTORE_STATUSES: ReadonlySet<string> = new Set([
  ORDER_STATUSES.PENDING,
  ORDER_STATUSES.PROCESSING,
  ORDER_STATUSES.CONFIRMED,
  ORDER_STATUSES.PREPARING,
  ORDER_STATUSES.SHIPPED,
]);

export function isAdminAssignableOrderStatus(
  value: unknown,
): value is Exclude<OrderStatus, typeof ORDER_STATUSES.CANCELED_REQUEST> {
  return typeof value === "string" && ADMIN_ASSIGNABLE_STATUSES.has(value);
}

export function isCancellationRestoreStatus(
  value: unknown,
): value is
  | typeof ORDER_STATUSES.PENDING
  | typeof ORDER_STATUSES.PROCESSING
  | typeof ORDER_STATUSES.CONFIRMED
  | typeof ORDER_STATUSES.PREPARING
  | typeof ORDER_STATUSES.SHIPPED {
  return typeof value === "string" && CANCELLATION_RESTORE_STATUSES.has(value);
}
