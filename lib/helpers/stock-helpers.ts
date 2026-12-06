"use server";

import { createClient } from "@/lib/supabase/server";

export interface StockValidationResult {
  isValid: boolean;
  message?: string;
  insufficientItems?: Array<{
    productId: string;
    productName: string;
    requested: number;
    available: number;
  }>;
}

/**
 * Validate stock availability for order items
 */
export async function validateStock(
  items: Array<{ product_id: string; quantity: number }>,
): Promise<StockValidationResult> {
  const supabase = await createClient();

  try {
    // Fetch all products with their current stock
    const productIds = items.map((item) => item.product_id);
    const { data: products, error } = await supabase
      .from("products")
      .select("id, name, stock")
      .in("id", productIds);

    if (error) {
      console.error("[v0] Error fetching products:", error);
      return {
        isValid: false,
        message: "Failed to validate stock",
      };
    }

    // Check stock availability
    const insufficientItems = [];

    for (const item of items) {
      const product = products?.find((p) => p.id === item.product_id);

      if (!product) {
        insufficientItems.push({
          productId: item.product_id,
          productName: "Unknown Product",
          requested: item.quantity,
          available: 0,
        });
        continue;
      }

      if (product.stock < item.quantity) {
        insufficientItems.push({
          productId: product.id,
          productName: product.name,
          requested: item.quantity,
          available: product.stock,
        });
      }
    }

    if (insufficientItems.length > 0) {
      return {
        isValid: false,
        message: "Some items are out of stock",
        insufficientItems,
      };
    }

    return {
      isValid: true,
      message: "All items are in stock",
    };
  } catch (error) {
    console.error("[v0] Stock validation error:", error);
    return {
      isValid: false,
      message: "An error occurred during stock validation",
    };
  }
}
