// lib/get-product-image.ts

import type { Product } from "@/lib/types";

export function getProductImage(
  product: Partial<Product> | null | undefined,
): string {
  if (!product) return "/placeholder.png";

  const rawImage =
    product.image_urls?.[0] ||
    product.image_url ||
    "/placeholder.png";

  if (rawImage.startsWith("/")) {
    return rawImage;
  }

  try {
    const url = new URL(rawImage);

    // ukuran lebih besar biar tidak blur
    if (!url.searchParams.get("w")) {
      url.searchParams.set("w", "1200");
    }

    // quality tinggi
    if (!url.searchParams.get("q")) {
      url.searchParams.set("q", "90");
    }

    if (product.updated_at) {
      url.searchParams.set(
        "v",
        String(product.updated_at),
      );
    }

    return url.toString();
  } catch {
    return "/placeholder.png";
  }
}