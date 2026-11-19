import { calculateShipping } from "@/lib/helpers/tax-helpers";
import type { ShippingMethod } from "@/lib/constants/shipping";

export const DEFAULT_CHECKOUT_TAX_RATE = 0.08;
export const FREE_SHIPPING_THRESHOLD = 100;

export function getCheckoutUnitPrice(
  price: number,
  discountPrice: number | null,
): number {
  if (!Number.isFinite(price) || price < 0) {
    throw new Error("Invalid product price");
  }

  if (
    discountPrice !== null &&
    (!Number.isFinite(discountPrice) || discountPrice < 0)
  ) {
    throw new Error("Invalid product discount");
  }

  return discountPrice && discountPrice < price ? discountPrice : price;
}

export function calculateCheckoutQuote(
  subtotal: number,
  shippingMethod: ShippingMethod,
) {
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    throw new Error("Invalid checkout subtotal");
  }

  const taxAmount = Number(
    (subtotal * DEFAULT_CHECKOUT_TAX_RATE).toFixed(2),
  );
  const shippingCost =
    subtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : calculateShipping(shippingMethod);

  return {
    subtotal,
    taxAmount,
    shippingCost,
    totalPrice: subtotal + taxAmount + shippingCost,
  };
}
