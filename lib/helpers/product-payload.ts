type ProductPayloadInput = Record<string, unknown>;

type ProductSlugMode = "sanitize" | "trim";

export function buildProductInsertPayload(
  body: ProductPayloadInput,
  slugMode: ProductSlugMode,
) {
  const price =
    body.price !== undefined &&
    body.price !== null &&
    body.price !== ""
      ? Number(body.price)
      : null;

  const discountPrice =
    body.discount_price !== undefined &&
    body.discount_price !== null &&
    body.discount_price !== ""
      ? Number(body.discount_price)
      : null;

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

  const imageUrls: string[] = Array.isArray(body.image_urls)
    ? body.image_urls
        .filter(
          (url: unknown): url is string =>
            typeof url === "string" && url.trim() !== "",
        )
        .map((url) => url.trim())
    : [];

  const mainImage =
    imageUrls[0] ||
    (body.image_url as string | null | undefined)?.trim() ||
    "/placeholder.png";

  const sourceSlug = body.slug as string | null | undefined;

  const slug =
    slugMode === "sanitize"
      ? sourceSlug
        ? sourceSlug
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, "")
            .replace(/\s+/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-+|-+$/g, "")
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