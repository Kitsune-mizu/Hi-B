import { z } from "zod";
import { SHIPPING_METHODS } from "@/lib/constants/shipping";

export const checkoutFormSchema = z.object({
  paymentMethod: z.enum(["card", "cod"]),
  shippingMethod: z.enum([SHIPPING_METHODS.STANDARD, SHIPPING_METHODS.EXPRESS]),
  carrier: z.string().min(1, "Please select a courier"),
  notes: z.string().max(500, "Order notes cannot exceed 500 characters"),
});

export const createOrderPayloadSchema = z.object({
  paymentMethod: z.enum(["card", "cod"]),
  shippingMethod: z.string().min(1, "Shipping method is required"),
  carrier: z.string().min(1, "Carrier is required"),
  shippingAddress: z
    .string()
    .refine((val) => val.split("\n").length >= 2, "Invalid shipping address format"),
  idempotencyKey: z
    .string()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      "Invalid checkout request. Please try again."
    ),
  notes: z.string().max(500, "Order notes cannot exceed 500 characters").optional(),
});

export type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;
