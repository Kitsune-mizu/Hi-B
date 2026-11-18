/**
 * Shipping Constants
 * Shared constants for frontend + backend
 */

export const SHIPPING_METHODS = {
  STANDARD: "standard",
  EXPRESS: "express",
} as const;

export const CARRIERS = {
  DHL: "dhl",
  JNE: "jne",
  JNT: "jnt",
  FEDEX: "fedex",
} as const;

export type ShippingMethod =
  (typeof SHIPPING_METHODS)[keyof typeof SHIPPING_METHODS];

export type Carrier =
  (typeof CARRIERS)[keyof typeof CARRIERS];

export const SHIPPING_OPTIONS: Record<
  ShippingMethod,
  {
    label: string;
    value: Carrier;
  }[]
> = {
  standard: [
    {
      label: "J&T Regular",
      value: CARRIERS.JNT,
    },
    {
      label: "JNE Regular",
      value: CARRIERS.JNE,
    },
    {
      label: "DHL Economy",
      value: CARRIERS.DHL,
    },
  ],

  express: [
    {
      label: "DHL Express",
      value: CARRIERS.DHL,
    },
    {
      label: "FedEx Priority",
      value: CARRIERS.FEDEX,
    },
  ],
};

export function isValidShippingMethod(
  value: string,
): value is ShippingMethod {
  return Object.values(
    SHIPPING_METHODS,
  ).includes(value as ShippingMethod);
}

export function isValidCarrier(
  value: string,
): value is Carrier {
  return Object.values(
    CARRIERS,
  ).includes(value as Carrier);
}

export function isValidCarrierForMethod(
  carrier: Carrier,
  shippingMethod: ShippingMethod,
): boolean {
  return SHIPPING_OPTIONS[
    shippingMethod
  ].some(
    (option) => option.value === carrier,
  );
}

export function getDefaultCarrier(
  shippingMethod: ShippingMethod,
): Carrier {
  return SHIPPING_OPTIONS[
    shippingMethod
  ][0].value;
}