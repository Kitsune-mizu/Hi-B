"use client";

import { useState } from "react";
import { CheckoutForm, type CheckoutCartItem } from "@/components/checkout/checkout-form";
import { OrderSummary } from "@/components/checkout/order-summary";
import { calculateCheckoutQuote } from "@/lib/helpers/checkout-pricing";
import { SHIPPING_METHODS, type ShippingMethod } from "@/lib/constants/shipping";
import type { AddressRecord } from "@/lib/account/address-utils";
import type { User } from "@/lib/types";

interface CheckoutContentProps {
  user: User | null;
  addresses?: AddressRecord[];
  cartItems: CheckoutCartItem[];
  subtotal: number;
  taxAmount: number;
}

export function CheckoutContent({
  user,
  addresses = [],
  cartItems,
  subtotal,
  taxAmount,
}: CheckoutContentProps) {
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>(
    SHIPPING_METHODS.STANDARD,
  );
  const quote = calculateCheckoutQuote(subtotal, shippingMethod);

  return (
    <div className="grid gap-12 lg:grid-cols-3">
      <div className="space-y-8 lg:col-span-2">
        <CheckoutForm
          user={user}
          addresses={addresses}
          cartItems={cartItems}
          onShippingMethodChange={setShippingMethod}
        />
      </div>
      <div className="lg:col-span-1">
        <div className="sticky top-24">
          <OrderSummary
            items={cartItems}
            subtotal={subtotal}
            shipping={quote.shippingCost}
            tax={quote.taxAmount}
            total={quote.totalPrice}
          />
        </div>
      </div>
    </div>
  );
}