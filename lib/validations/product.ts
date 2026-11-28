import { z } from "zod";

export const productFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Product name must be at least 2 characters")
      .max(150, "Product name cannot exceed 150 characters"),
    slug: z
      .string()
      .trim()
      .min(2, "Slug is required")
      .max(160, "Slug cannot exceed 160 characters"),
    description: z
      .string()
      .trim()
      .min(1, "Description is required")
      .max(5000, "Description cannot exceed 5000 characters"),
    category: z.string().trim().min(1, "Category is required"),
    brand: z.string().trim().min(1, "Brand is required"),
    price: z
      .string()
      .min(1, "Regular price is required")
      .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, "Price must be 0 or greater"),
    discount_price: z
      .string()
      .refine(
        (v) => v.trim() === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
        "Discount price must be 0 or greater"
      ),
    stock: z
      .string()
      .min(1, "Stock quantity is required")
      .refine((v) => /^\d+$/.test(v.trim()), "Stock must be a whole number 0 or greater"),
    image_urls: z.array(z.string()),
    tags: z.string(),
    tax_rate: z
      .string()
      .refine(
        (v) =>
          v.trim() === "" ||
          (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100),
        "Tax rate must be between 0 and 100"
      ),
    payment_methods: z
      .array(z.enum(["card", "cod"]))
      .min(1, "Please select at least one payment method."),
  })
  .refine(
    (data) => {
      if (!data.discount_price.trim()) return true;
      const regular = Number(data.price);
      const sale = Number(data.discount_price);
      if (Number.isNaN(regular) || Number.isNaN(sale) || sale === 0) return true;
      return sale < regular;
    },
    {
      message: "Discount price must be lower than regular price",
      path: ["discount_price"],
    }
  );

export type ProductFormValues = z.infer<typeof productFormSchema>;
