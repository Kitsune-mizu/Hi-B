import { z } from "zod";

export const paymentMethodFormSchema = z.object({
  card_number: z
    .string()
    .trim()
    .min(1, "Card number is required")
    .refine(
      (val) => /^[0-9]{12,19}$/.test(val.replace(/\s+/g, "")),
      "Card number must contain 12 to 19 digits"
    ),
  card_holder: z
    .string()
    .trim()
    .min(2, "Card holder name is required")
    .max(100, "Card holder name cannot exceed 100 characters"),
  card_brand: z.string().trim().min(1, "Card brand is required"),
  expiry_date: z
    .string()
    .trim()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Expiry date must be in MM/YY format"),
});

export type PaymentMethodFormValues = z.infer<typeof paymentMethodFormSchema>;
