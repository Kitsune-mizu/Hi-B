import { z } from "zod";
import type { createAdminClient } from "@/lib/supabase/server";

export type StockAlertSeverity = "healthy" | "low" | "critical" | "out_of_stock";

export interface InventoryAlertThresholds {
  lowStockThreshold: number;
  criticalStockThreshold: number;
  notifyOutOfStock: boolean;
}

export const DEFAULT_INVENTORY_THRESHOLDS: InventoryAlertThresholds = {
  lowStockThreshold: 10,
  criticalStockThreshold: 3,
  notifyOutOfStock: true,
};

export const inventoryMovementTypes = [
  "checkout_deduction",
  "cancellation_restore",
  "manual_adjustment",
  "initial_stock",
  "restock",
] as const;

export type InventoryMovementType = (typeof inventoryMovementTypes)[number];

export const manualStockAdjustmentSchema = z.object({
  productId: z.string().uuid("Invalid product ID"),
  newStock: z
    .number()
    .int("Stock must be an integer")
    .min(0, "Stock cannot be negative")
    .max(1_000_000, "Stock exceeds maximum limit"),
  movementType: z.enum(["manual_adjustment", "restock", "initial_stock"]),
  reason: z
    .string()
    .trim()
    .min(2, "Adjustment reason is required")
    .max(300, "Reason cannot exceed 300 characters"),
});

export const inventoryAlertSettingsSchema = z
  .object({
    lowStockThreshold: z
      .number()
      .int("Low stock threshold must be an integer")
      .min(1, "Low stock threshold must be at least 1")
      .max(10_000, "Low stock threshold cannot exceed 10,000"),
    criticalStockThreshold: z
      .number()
      .int("Critical stock threshold must be an integer")
      .min(0, "Critical stock threshold cannot be negative")
      .max(10_000, "Critical stock threshold cannot exceed 10,000"),
    notifyOutOfStock: z.boolean(),
  })
  .refine((v) => v.criticalStockThreshold <= v.lowStockThreshold, {
    message: "Critical stock threshold must be less than or equal to low stock threshold",
    path: ["criticalStockThreshold"],
  });

export function classifyStockSeverity(
  stock: number,
  thresholds: InventoryAlertThresholds = DEFAULT_INVENTORY_THRESHOLDS,
): StockAlertSeverity {
  if (stock <= 0) return "out_of_stock";
  if (stock <= thresholds.criticalStockThreshold) return "critical";
  if (stock < thresholds.lowStockThreshold) return "low";
  return "healthy";
}

export function isMissingRelationError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown };
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "PGRST202" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the")
  );
}

export async function getGlobalInventoryThresholds(
  adminSupabase: ReturnType<typeof createAdminClient>,
): Promise<InventoryAlertThresholds> {
  try {
    const { data, error } = await adminSupabase
      .from("inventory_alert_settings")
      .select("low_stock_threshold, critical_stock_threshold, notify_out_of_stock")
      .is("product_id", null)
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_INVENTORY_THRESHOLDS;
    }

    return {
      lowStockThreshold: data.low_stock_threshold,
      criticalStockThreshold: data.critical_stock_threshold,
      notifyOutOfStock: data.notify_out_of_stock,
    };
  } catch {
    return DEFAULT_INVENTORY_THRESHOLDS;
  }
}

export async function recordInventoryMovementSafely(
  adminSupabase: ReturnType<typeof createAdminClient>,
  input: {
    productId: string;
    stockBefore: number;
    stockAfter: number;
    movementType: InventoryMovementType;
    reason: string;
    referenceId?: string | null;
    actorId?: string | null;
  },
): Promise<void> {
  const delta = input.stockAfter - input.stockBefore;
  if (delta === 0) return;

  try {
    const { error } = await adminSupabase.from("inventory_movements").insert({
      product_id: input.productId,
      quantity_delta: delta,
      stock_before: input.stockBefore,
      stock_after: input.stockAfter,
      movement_type: input.movementType,
      reason: input.reason.trim() || "Inventory update",
      reference_id: input.referenceId ?? null,
      actor_id: input.actorId ?? null,
    });

    if (error && !isMissingRelationError(error)) {
      console.error("[InventoryLedger] Failed to record movement:", error);
    }
  } catch (err) {
    if (!isMissingRelationError(err)) {
      console.error("[InventoryLedger] Unexpected movement error:", err);
    }
  }
}
