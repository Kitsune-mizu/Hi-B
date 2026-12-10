export const CATALOG_PAGE_SIZE = 12;

export type CatalogSortOption =
  | "relevance"
  | "newest"
  | "price-asc"
  | "price-desc"
  | "name-asc"
  | "name-desc";

export interface CatalogProductLike {
  id: string;
  name: string;
  slug?: string;
  brand?: string | null;
  category?: string | null;
  price: number;
  discount_price?: number | null;
  stock?: number;
  description?: string | null;
  tags?: string[] | null;
  created_at?: string;
}

export interface CatalogQueryFilterOptions {
  search?: string | null;
  category?: string | null;
  brand?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  discount?: string | null;
  stock?: string | null;
  sort?: string | null;
  page?: number;
  pageSize?: number;
}

export interface PaginatedCatalogResult<T extends CatalogProductLike> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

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

export function parseCatalogPage(value: string | null | undefined): number {
  if (typeof value !== "string" || value.trim() === "") return 1;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function getEffectiveProductPrice(product: {
  price: number;
  discount_price?: number | null;
}): number {
  const regular = Number(product.price) || 0;
  const discount =
    product.discount_price !== null && product.discount_price !== undefined
      ? Number(product.discount_price)
      : null;

  if (discount !== null && Number.isFinite(discount) && discount > 0 && discount < regular) {
    return discount;
  }
  return regular;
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

function buildTrigrams(input: string): Set<string> {
  const normalized = `  ${input.toLowerCase().trim()} `;
  const trigrams = new Set<string>();
  if (normalized.length < 3) return trigrams;
  for (let i = 0; i <= normalized.length - 3; i += 1) {
    trigrams.add(normalized.slice(i, i + 3));
  }
  return trigrams;
}

/**
 * Compute trigram similarity (0..1) analogous to PostgreSQL pg_trgm
 * so typo-tolerant matching works identically in both SQL and TS fallback.
 */
export function computeTrigramSimilarity(a: string, b: string): number {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || !cleanB) return 0;
  if (cleanA === cleanB) return 1;

  const setA = buildTrigrams(cleanA);
  const setB = buildTrigrams(cleanB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const gram of setA) {
    if (setB.has(gram)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function maxWordTrigramSimilarity(text: string, term: string): number {
  let best = computeTrigramSimilarity(text, term);
  const words = text
    .toLowerCase()
    .split(/[\s-]+/)
    .filter((w) => w.length >= 2);
  for (const word of words) {
    const score = computeTrigramSimilarity(word, term);
    if (score > best) best = score;
  }
  return best;
}

export function computeProductRelevanceScore(
  product: CatalogProductLike,
  rawQuery: string,
): number {
  const query = normalizeCatalogSearch(rawQuery).toLowerCase();
  if (!query) return 0;

  const name = (product.name || "").toLowerCase();
  const brand = (product.brand || "").toLowerCase();
  const category = (product.category || "").toLowerCase();
  const description = (product.description || "").toLowerCase();
  const tags = Array.isArray(product.tags)
    ? product.tags.map((t) => String(t).toLowerCase())
    : [];

  let score = 0;

  if (name === query) score += 100;
  else if (name.startsWith(query)) score += 45;
  else if (name.includes(query)) score += 25;

  if (brand && brand.includes(query)) score += 18;
  if (category && category.includes(query)) score += 14;
  if (tags.some((t) => t.includes(query))) score += 15;
  if (description && description.includes(query)) score += 8;

  // Token-level weighting for multi-word queries
  const tokens = query.split(" ").filter((t) => t.length >= 2);
  if (tokens.length > 0) {
    let matchedTokens = 0;
    for (const token of tokens) {
      const inName = name.includes(token);
      const inBrand = brand.includes(token);
      const inCat = category.includes(token);
      const inTags = tags.some((t) => t.includes(token));
      const inDesc = description.includes(token);

      if (inName) score += 16;
      else if (inBrand || inTags || inCat) score += 10;
      else if (inDesc) score += 5;

      const fuzzyName = maxWordTrigramSimilarity(name, token);
      const fuzzyBrand = brand ? maxWordTrigramSimilarity(brand, token) : 0;
      const fuzzyBest = Math.max(fuzzyName, fuzzyBrand);

      if (inName || inBrand || inCat || inTags || inDesc || fuzzyBest >= 0.3) {
        matchedTokens += 1;
        if (!inName && !inBrand && fuzzyBest >= 0.3) {
          score += fuzzyBest * 22;
        }
      }
    }
    score += (matchedTokens / tokens.length) * 20;
  }

  // Whole-query trigram typo tolerance
  const nameTrigram = maxWordTrigramSimilarity(name, query);
  const brandTrigram = brand ? maxWordTrigramSimilarity(brand, query) : 0;
  const catTrigram = category ? maxWordTrigramSimilarity(category, query) : 0;
  const tagTrigram = tags.reduce(
    (best, tag) => Math.max(best, computeTrigramSimilarity(tag, query)),
    0,
  );
  const bestTrigram = Math.max(nameTrigram, brandTrigram, catTrigram, tagTrigram);

  if (score === 0 && bestTrigram < 0.24) {
    return 0;
  }

  return score + bestTrigram * 30;
}

export function resolveCatalogSort(
  sortParam: string | null | undefined,
  hasSearch: boolean,
): CatalogSortOption {
  switch (sortParam) {
    case "relevance":
      return hasSearch ? "relevance" : "newest";
    case "price-asc":
    case "price-desc":
    case "name-asc":
    case "name-desc":
    case "newest":
      return sortParam;
    default:
      return hasSearch ? "relevance" : "newest";
  }
}

export function filterSortAndPaginateCatalog<T extends CatalogProductLike>(
  products: T[],
  options: CatalogQueryFilterOptions,
): PaginatedCatalogResult<T> {
  const normalizedSearch = normalizeCatalogSearch(options.search);
  const hasSearch = normalizedSearch.length > 0;
  const sort = resolveCatalogSort(options.sort, hasSearch);
  const pageSize = Math.max(1, Math.min(options.pageSize ?? CATALOG_PAGE_SIZE, 100));
  const requestedPage = Math.max(1, options.page ?? 1);

  const scored = products
    .filter((product) => {
      if (options.category && product.category !== options.category) return false;
      if (options.brand && product.brand !== options.brand) return false;

      const effectivePrice = getEffectiveProductPrice(product);
      if (options.minPrice !== null && options.minPrice !== undefined && effectivePrice < options.minPrice) {
        return false;
      }
      if (options.maxPrice !== null && options.maxPrice !== undefined && effectivePrice > options.maxPrice) {
        return false;
      }

      const hasDiscount =
        product.discount_price !== null &&
        product.discount_price !== undefined &&
        product.discount_price > 0 &&
        product.discount_price < product.price;

      if (options.discount === "on-sale" && !hasDiscount) return false;
      if (options.discount === "regular-price" && hasDiscount) return false;

      const stock = product.stock ?? 0;
      if (options.stock === "in-stock" && stock <= 0) return false;
      if (options.stock === "low-stock" && (stock <= 0 || stock >= 10)) return false;
      if (options.stock === "out-of-stock" && stock !== 0) return false;

      return true;
    })
    .map((product) => ({
      product,
      relevance: hasSearch ? computeProductRelevanceScore(product, normalizedSearch) : 0,
    }))
    .filter((entry) => (!hasSearch ? true : entry.relevance > 0));

  scored.sort((a, b) => {
    if (sort === "relevance" && hasSearch) {
      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
    } else if (sort === "price-asc") {
      const diff = getEffectiveProductPrice(a.product) - getEffectiveProductPrice(b.product);
      if (diff !== 0) return diff;
    } else if (sort === "price-desc") {
      const diff = getEffectiveProductPrice(b.product) - getEffectiveProductPrice(a.product);
      if (diff !== 0) return diff;
    } else if (sort === "name-asc") {
      const cmp = (a.product.name || "").localeCompare(b.product.name || "", undefined, {
        sensitivity: "base",
      });
      if (cmp !== 0) return cmp;
    } else if (sort === "name-desc") {
      const cmp = (b.product.name || "").localeCompare(a.product.name || "", undefined, {
        sensitivity: "base",
      });
      if (cmp !== 0) return cmp;
    }

    // Deterministic tie-breaker: created_at desc, then id asc
    const timeA = a.product.created_at ? Date.parse(a.product.created_at) : 0;
    const timeB = b.product.created_at ? Date.parse(b.product.created_at) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.product.id.localeCompare(b.product.id);
  });

  const totalCount = scored.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: scored.slice(start, start + pageSize).map((entry) => entry.product),
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  };
}
