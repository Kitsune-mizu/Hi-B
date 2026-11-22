

const SHIPPING_COSTS: Record<string, number> = {
  standard: 10.99,
  express: 24.99,
  overnight: 49.99,
};

/**
 * Calculate shipping cost
 */
export function calculateShipping(
  method: "standard" | "express" | "overnight",
): number {
  return SHIPPING_COSTS[method] || SHIPPING_COSTS.standard;
}
