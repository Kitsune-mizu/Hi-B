"use client";

import { useState } from "react";
import { PaymentMethodsList } from "@/components/account/payment-methods-list";
import type { SavedPaymentMethod } from "@/lib/types";

interface ProfilePaymentMethodsProps {
  initialPaymentMethods: SavedPaymentMethod[];
}

export function ProfilePaymentMethods({
  initialPaymentMethods,
}: ProfilePaymentMethodsProps) {
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>(
    initialPaymentMethods,
  );

  const handlePaymentMethodAdded = async () => {
    const response = await fetch("/api/payment-methods");
    if (response.ok) {
      const methods = await response.json();
      setPaymentMethods(methods);
    }
  };

  return (
    <PaymentMethodsList
      methods={paymentMethods}
      onMethodAdded={handlePaymentMethodAdded}
    />
  );
}