/**
 * Normalize user-entered catalog search terms before placing them in
 * PostgREST's filter grammar. Keep letters (including non-Latin scripts),
 * numbers, spaces and hyphens only.
 */
export function normalizeCatalogSearch(value: unknown): string {
  if (typeof value !== "string") return "";

  return value
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function parseCatalogPriceFilter(
  value: string | null | undefined,
): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;

  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

/**
 * Build an effective-price predicate: a positive discount is the selling
 * price; otherwise the regular price is used.
 */
export function buildEffectivePriceFilter(
  operator: "gte" | "lte",
  price: number,
): string {
  return [
    `and(discount_price.gt.0,discount_price.${operator}.${price})`,
    `and(discount_price.is.null,price.${operator}.${price})`,
    `and(discount_price.eq.0,price.${operator}.${price})`,
  ].join(",");
}
