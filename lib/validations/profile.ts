import { z } from "zod";
import { validatePhoneForCountry } from "@/lib/helpers/phone-formatter";

export const profileFormSchema = z.object({
  name: z.string().trim().max(100, "Name cannot exceed 100 characters"),
  phone: z
    .string()
    .trim()
    .max(25, "Phone number is too long")
    .refine(
      (val) => !val || validatePhoneForCountry(val, "ID"),
      "Please enter a valid phone number format"
    ),
  country: z.string().trim().max(100),
  province: z.string().trim().max(100),
  city: z.string().trim().max(100),
  district: z.string().trim().max(100),
  subdistrict: z.string().trim().max(100),
  postalCode: z.string().trim().max(20),
  street: z.string().trim().max(300),
});

export const updateProfilePayloadSchema = z.object({
  name: z.string().trim().max(100).optional().default(""),
  phone: z.string().trim().max(25).optional().default(""),
  address: z.string().trim().max(1000).optional().default(""),
  country: z.string().trim().max(100).optional().default(""),
  province: z.string().trim().max(100).optional().default(""),
  city: z.string().trim().max(100).optional().default(""),
  district: z.string().trim().max(100).optional().default(""),
  subdistrict: z.string().trim().max(100).optional().default(""),
  postalCode: z.string().trim().max(20).optional().default(""),
  street: z.string().trim().max(300).optional().default(""),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
