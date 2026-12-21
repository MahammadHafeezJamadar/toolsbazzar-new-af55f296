import DOMPurify from "dompurify";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type MarketplaceProduct = Tables<"marketplace_products">;
export type MarketplaceVariant = Tables<"marketplace_product_variants">;
export type MarketplaceCategory = Tables<"marketplace_categories">;
export type MarketplaceOrder = Tables<"marketplace_orders">;
export type MarketplaceOrderItem = Tables<"marketplace_order_items">;
export type MarketplaceDelivery = Tables<"marketplace_deliveries">;

export const MAX_PRODUCT_IMAGE_BYTES = 8 * 1024 * 1024;

export const productInputSchema = z.object({
  name: z.string().trim().min(1, "Enter a product name").max(150),
  slug: z.string().trim().min(1, "Enter a product address").max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens"),
  sku: z.string().trim().max(80).nullable(),
  category_id: z.string().uuid().nullable(),
  short_description: z.string().trim().max(500),
  description_html: z.string().max(50000),
  warranty_details: z.string().trim().max(2000).nullable(),
  price: z.number().finite().min(0).max(999999999),
  compare_at_price: z.number().finite().min(0).max(999999999).nullable(),
  validity_days: z.number().int().min(0).max(36500).nullable(),
  stock_quantity: z.number().int().min(0).max(2147483647).nullable(),
  image_url: z.string().max(500).nullable(),
  gallery_urls: z.array(z.string().max(500)).max(20),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  status: z.enum(["draft", "published", "archived"]),
  featured: z.boolean(),
});

export const variantInputSchema = z.object({
  name: z.string().trim().min(1, "Enter a variant name").max(100),
  sku: z.string().trim().max(80).nullable(),
  price: z.number().finite().min(0).max(999999999),
  compare_at_price: z.number().finite().min(0).max(999999999).nullable(),
  validity_days: z.number().int().min(0).max(36500).nullable(),
  stock_quantity: z.number().int().min(0).max(2147483647).nullable(),
  sort_order: z.number().int().min(0).max(10000),
});

const allowedDescriptionTags = [
  "a", "b", "blockquote", "br", "code", "div", "em", "h2", "h3", "h4", "hr", "i", "img", "li", "ol", "p", "span", "strong", "u", "ul",
];

export const sanitizeProductDescription = (html: string): string => DOMPurify.sanitize(html, {
  ALLOWED_TAGS: allowedDescriptionTags,
  ALLOWED_ATTR: ["alt", "data-marketplace-image", "href", "rel", "src", "target", "title"],
  FORBID_TAGS: ["iframe", "script", "style", "svg", "math", "form", "input", "button"],
  FORBID_ATTR: ["style", "onerror", "onclick", "onload"],
});

export const resolveProductDescription = async (html: string): Promise<string> => {
  const parsed = new DOMParser().parseFromString(sanitizeProductDescription(html), "text/html");
  const inlineImages = Array.from(parsed.body.querySelectorAll<HTMLImageElement>("img[data-marketplace-image]"));

  await Promise.all(inlineImages.map(async (image) => {
    const path = image.dataset.marketplaceImage;
    if (!path) {
      image.remove();
      return;
    }
    const signedUrl = await getMarketplaceImageUrl(path);
    if (signedUrl) image.src = signedUrl;
    else image.remove();
  }));

  return sanitizeProductDescription(parsed.body.innerHTML);
};

export const getMarketplaceImageUrl = async (path: string): Promise<string | null> => {
  const value = path.trim();
  if (!/^products\/[A-Za-z0-9._/-]+$/.test(value) || value.includes("..")) return null;

  const { data, error } = await supabase.storage
    .from("marketplace-products")
    .createSignedUrl(value, 60 * 60 * 12);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
};

export const uploadMarketplaceImage = async (file: File): Promise<{ path: string; signedUrl: string }> => {
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
  if (!allowedTypes.has(file.type)) throw new Error("Choose a JPG, PNG, WebP, or GIF image");
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) throw new Error("Images must be 8 MB or smaller");

  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  const path = `products/${crypto.randomUUID()}.${extensionByType[file.type] ?? "img"}`;
  const { error: uploadError } = await supabase.storage
    .from("marketplace-products")
    .upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
  if (uploadError) throw new Error(uploadError.message);

  const signedUrl = await getMarketplaceImageUrl(path);
  if (!signedUrl) throw new Error("The image uploaded, but could not be opened yet");
  return { path, signedUrl };
};

export const slugify = (value: string): string => value
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

export const moveListItem = <T,>(items: readonly T[], fromIndex: number, toIndex: number): T[] => {
  if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length) return [...items];
  if (fromIndex === toIndex) return [...items];
  const reordered = [...items];
  const [item] = reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, item);
  return reordered;
};

export const formatInr = (amount: number): string => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
}).format(amount);

export const isInStock = (stockQuantity: number | null): boolean => stockQuantity === null || stockQuantity > 0;

export const hasCompleteMarketplaceDelivery = (
  items: readonly { id: string }[],
  deliveryContent: Readonly<Record<string, string>>,
): boolean => items.length > 0 && items.every((item) => (deliveryContent[item.id] ?? "").trim().length > 0);

export const isPublicMarketplaceProduct = (product: Pick<MarketplaceProduct, "status">): boolean => product.status === "published";