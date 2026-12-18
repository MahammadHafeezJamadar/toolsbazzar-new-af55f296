import { isInStock, type MarketplaceProduct } from "@/lib/marketplace";

export type StorefrontProduct = MarketplaceProduct & {
  imageSigned: string | null;
  variants: Array<{ price: number; compare_at_price: number | null; validity_days: number | null; stock_quantity: number | null }>;
  categoryName: string | null;
};

const hasTag = (product: Pick<MarketplaceProduct, "tags">, tags: string[]) =>
  product.tags.some((tag) => tags.includes(tag.trim().toLowerCase().replace(/_/g, "-").replace(/ /g, "-")));

export const isValidMarketplaceDeal = (price: number, compareAtPrice: number | null): boolean =>
  compareAtPrice !== null && Number.isFinite(compareAtPrice) && compareAtPrice > price;

export const getStorefrontProductSections = (products: StorefrontProduct[]) => ({
  featured: products.filter((product) => product.featured || hasTag(product, ["featured"])),
  trending: products.filter((product) => hasTag(product, ["trending"])),
  bestSellers: products.filter((product) => hasTag(product, ["best-seller", "bestseller"])),
  latest: [...products].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8),
  aiTools: products.filter((product) => /\bai\b|artificial intelligence/.test((product.categoryName ?? "").toLowerCase())),
  ott: products.filter((product) => /ott|subscription|streaming/.test((product.categoryName ?? "").toLowerCase())),
  deals: products.filter((product) => {
    const variant = product.variants.reduce<(typeof product.variants)[number] | null>(
      (lowest, current) => !lowest || current.price < lowest.price ? current : lowest,
      null,
    );
    return isValidMarketplaceDeal(variant?.price ?? product.price, variant?.compare_at_price ?? product.compare_at_price);
  }),
});

export const getStorefrontBadges = (product: StorefrontProduct, now = Date.now()): string[] => {
  const badges: string[] = [];
  const tags = product.tags.map((tag) => tag.trim().toLowerCase().replace(/_/g, "-").replace(/ /g, "-"));
  if (product.featured || tags.includes("featured")) badges.push("Featured");
  if (tags.includes("best-seller") || tags.includes("bestseller")) badges.push("Best Seller");
  if (tags.includes("trending")) badges.push("Trending");
  if (tags.includes("new-arrival") || now - new Date(product.created_at).getTime() <= 30 * 24 * 60 * 60 * 1000) badges.push("New Arrival");
  const variant = product.variants.reduce<(typeof product.variants)[number] | null>(
    (lowest, current) => !lowest || current.price < lowest.price ? current : lowest,
    null,
  );
  if (tags.includes("special-offer") || isValidMarketplaceDeal(variant?.price ?? product.price, variant?.compare_at_price ?? product.compare_at_price)) badges.push("Special Offer");
  const available = product.variants.length
    ? product.variants.some((option) => isInStock(option.stock_quantity))
    : isInStock(product.stock_quantity);
  if (!available) badges.push("Out of Stock");
  return badges;
};