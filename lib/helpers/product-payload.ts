type ProductPayloadInput = Record<string, unknown>;

type ProductSlugMode = "sanitize" | "trim";

export function sanitizeProductSlug(slug: string): string {
  return slug
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseOptionalNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function extractValidImageUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (url: unknown): url is string =>
        typeof url === "string" && url.trim() !== "",
    )
    .map((url) => url.trim());
}

export function buildProductInsertPayload(
  body: ProductPayloadInput,
  slugMode: ProductSlugMode,
) {
  const price = parseOptionalNumber(body.price);
  const discountPrice = parseOptionalNumber(body.discount_price);

  if (
    price !== null &&
    discountPrice !== null &&
    discountPrice >= price
  ) {
    return {
      ok: false as const,
      error: "Discount price must be lower than regular price",
    };
  }

  const imageUrls = extractValidImageUrls(body.image_urls);
  const mainImage =
    imageUrls[0] ||
    (body.image_url as string | null | undefined)?.trim() ||
    "/placeholder.png";

  const sourceSlug = body.slug as string | null | undefined;
  const slug =
    slugMode === "sanitize"
      ? sourceSlug
        ? sanitizeProductSlug(sourceSlug)
        : null
      : sourceSlug?.trim() || null;

  const payload = {
    name: (body.name as string | null | undefined)?.trim() || null,
    slug,
    description:
      (body.description as string | null | undefined)?.trim() || null,
    category:
      (body.category as string | null | undefined)?.trim() || null,
    brand: (body.brand as string | null | undefined)?.trim() || null,
    price: price || 0,
    stock: Number(body.stock || 0),
    image_url: mainImage,
    tags: Array.isArray(body.tags)
      ? body.tags.filter(
          (tag): tag is string => typeof tag === "string",
        )
      : [],
    tax_rate: Number(body.tax_rate || 0),
    payment_methods: Array.isArray(body.payment_methods)
      ? body.payment_methods
      : [],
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
  const price = parseOptionalNumber(body.price);
  const discountPrice = parseOptionalNumber(body.discount_price);

  if (
    price !== null &&
    discountPrice !== null &&
    discountPrice >= price
  ) {
    return {
      ok: false as const,
      error: "Discount price must be lower than regular price",
    };
  }

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.name === "string") payload.name = body.name.trim();
  if (typeof body.slug === "string") {
    payload.slug =
      slugMode === "sanitize"
        ? sanitizeProductSlug(body.slug)
        : body.slug.trim();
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
  if (body.stock !== undefined && body.stock !== null && body.stock !== "") {
    const stock = Number(body.stock);
    if (Number.isFinite(stock)) payload.stock = stock;
  }
  if (
    body.tax_rate !== undefined &&
    body.tax_rate !== null &&
    body.tax_rate !== ""
  ) {
    const taxRate = Number(body.tax_rate);
    if (Number.isFinite(taxRate)) payload.tax_rate = taxRate;
  }
  if (Array.isArray(body.tags)) {
    payload.tags = body.tags.filter(
      (tag): tag is string => typeof tag === "string",
    );
  }
  if (Array.isArray(body.payment_methods)) {
    payload.payment_methods = body.payment_methods.filter(
      (method): method is string => typeof method === "string",
    );
  }

  const validImageUrls = extractValidImageUrls(body.image_urls);
  if (validImageUrls.length > 0) {
    payload.image_url = validImageUrls[0];
    payload.image_urls = validImageUrls;
  } else if (typeof body.image_url === "string" && body.image_url.trim()) {
    payload.image_url = body.image_url.trim();
  }

  return {
    ok: true as const,
    payload,
  };
}
