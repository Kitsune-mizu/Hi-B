type ProductPayloadInput = Record<string, unknown>;

type ProductSlugMode = "sanitize" | "trim";

type PricingValidationResult =
  | {
      ok: true;
      price: number | null;
      discountPrice: number | null;
    }
  | {
      ok: false;
      error: string;
    };

function sanitizeProductSlug(slug: string): string {
  return slug
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatProductSlug(
  rawSlug: string,
  slugMode: ProductSlugMode,
): string {
  return slugMode === "sanitize"
    ? sanitizeProductSlug(rawSlug)
    : rawSlug.trim();
}

function normalizeOptionalSlug(
  value: unknown,
  slugMode: ProductSlugMode,
): string | null {
  if (typeof value !== "string" || !value) {
    return null;
  }
  const formatted = formatProductSlug(value, slugMode);
  return slugMode === "sanitize" ? formatted : formatted || null;
}

function normalizeOptionalText(value: unknown): string | null {
  return typeof value === "string" ? value.trim() || null : null;
}

function parseOptionalNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function validateProductPricing(
  body: ProductPayloadInput,
): PricingValidationResult {
  const price = parseOptionalNumber(body.price);
  const discountPrice = parseOptionalNumber(body.discount_price);

  if (
    price !== null &&
    discountPrice !== null &&
    discountPrice >= price
  ) {
    return {
      ok: false,
      error: "Discount price must be lower than regular price",
    };
  }

  return {
    ok: true,
    price,
    discountPrice,
  };
}

function extractStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is string => typeof item === "string",
  );
}

function extractValidImageUrls(value: unknown): string[] {
  return extractStringArray(value)
    .map((url) => url.trim())
    .filter((url) => url !== "");
}

export function buildProductInsertPayload(
  body: ProductPayloadInput,
  slugMode: ProductSlugMode,
) {
  const pricing = validateProductPricing(body);
  if (!pricing.ok) {
    return pricing;
  }

  const { price, discountPrice } = pricing;
  const imageUrls = extractValidImageUrls(body.image_urls);
  const mainImage =
    imageUrls[0] ||
    normalizeOptionalText(body.image_url) ||
    "/placeholder.png";

  const payload = {
    name: normalizeOptionalText(body.name),
    slug: normalizeOptionalSlug(body.slug, slugMode),
    description: normalizeOptionalText(body.description),
    category: normalizeOptionalText(body.category),
    brand: normalizeOptionalText(body.brand),
    price: price || 0,
    stock: Number(body.stock || 0),
    image_url: mainImage,
    tags: extractStringArray(body.tags),
    tax_rate: Number(body.tax_rate || 0),
    payment_methods: extractStringArray(body.payment_methods),
    ...(discountPrice !== null
      ? { discount_price: discountPrice }
      : {}),
    ...(imageUrls.length > 1
      ? { image_urls: imageUrls }
      : {}),
  };

  return {
    ok: true as const,
    payload,
  };
}

export function buildProductUpdatePayload(
  body: ProductPayloadInput,
  slugMode: ProductSlugMode,
) {
  const pricing = validateProductPricing(body);
  if (!pricing.ok) {
    return pricing;
  }

  const { price, discountPrice } = pricing;
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.name === "string") payload.name = body.name.trim();
  if (typeof body.slug === "string") {
    payload.slug = formatProductSlug(body.slug, slugMode);
  }
  if (typeof body.description === "string") {
    payload.description = body.description.trim();
  }
  if (typeof body.category === "string") {
    payload.category = body.category.trim();
  }
  if (typeof body.brand === "string") {
    payload.brand = body.brand.trim();
  }
  if (price !== null) {
    payload.price = price;
  }
  if (discountPrice !== null) {
    payload.discount_price = discountPrice;
  } else if (body.discount_price === null) {
    payload.discount_price = null;
  }

  const stock = parseOptionalNumber(body.stock);
  if (stock !== null) {
    payload.stock = stock;
  }

  const taxRate = parseOptionalNumber(body.tax_rate);
  if (taxRate !== null) {
    payload.tax_rate = taxRate;
  }

  if (Array.isArray(body.tags)) {
    payload.tags = extractStringArray(body.tags);
  }
  if (Array.isArray(body.payment_methods)) {
    payload.payment_methods = extractStringArray(body.payment_methods);
  }

  const validImageUrls = extractValidImageUrls(body.image_urls);
  if (validImageUrls.length > 0) {
    payload.image_url = validImageUrls[0];
    payload.image_urls = validImageUrls;
  } else {
    const fallbackImageUrl = normalizeOptionalText(body.image_url);
    if (fallbackImageUrl) {
      payload.image_url = fallbackImageUrl;
    }
  }

  return {
    ok: true as const,
    payload,
  };
}
