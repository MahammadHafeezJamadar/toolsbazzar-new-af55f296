import { describe, expect, it } from "vitest";
import { hasCompleteMarketplaceDelivery, isInStock, isPublicMarketplaceProduct, productInputSchema, sanitizeProductDescription, slugify, variantInputSchema } from "./marketplace";

describe("marketplace input rules", () => {
  it("converts product names to stable lowercase slugs", () => {
    expect(slugify("Premium OTT Access 30 Days")).toBe("premium-ott-access-30-days");
  });

  it("rejects negative product or variant prices and stock counts", () => {
    const product = {
      name: "Premium Access",
      slug: "premium-access",
      sku: null,
      category_id: null,
      short_description: "",
      description_html: "<p>Access</p>",
      warranty_details: null,
      price: -1,
      compare_at_price: null,
      validity_days: null,
      stock_quantity: -1,
      image_url: null,
      gallery_urls: [],
      tags: [],
      status: "draft",
      featured: false,
    };
    expect(productInputSchema.safeParse(product).success).toBe(false);
    expect(variantInputSchema.safeParse({ name: "Monthly", sku: null, price: -1, compare_at_price: null, validity_days: null, stock_quantity: -1, sort_order: 0 }).success).toBe(false);
  });

  it("treats null stock as unlimited and zero stock as unavailable", () => {
    expect(isInStock(null)).toBe(true);
    expect(isInStock(0)).toBe(false);
  });

  it("requires non-empty delivery details for every order item", () => {
    const items = [{ id: "item-1" }, { id: "item-2" }];
    expect(hasCompleteMarketplaceDelivery(items, { "item-1": "License key", "item-2": "Instructions" })).toBe(true);
    expect(hasCompleteMarketplaceDelivery(items, { "item-1": "License key", "item-2": "   " })).toBe(false);
    expect(hasCompleteMarketplaceDelivery(items, { "item-1": "License key" })).toBe(false);
    expect(hasCompleteMarketplaceDelivery([], {})).toBe(false);
  });

  it("shows only published products on the public storefront", () => {
    expect(isPublicMarketplaceProduct({ status: "published" })).toBe(true);
    expect(isPublicMarketplaceProduct({ status: "draft" })).toBe(false);
    expect(isPublicMarketplaceProduct({ status: "archived" })).toBe(false);
  });

  it("accepts bounded optional warranty details", () => {
    const warranty = "One-year warranty";
    const product = {
      name: "Premium Access",
      slug: "premium-access",
      sku: null,
      category_id: null,
      short_description: "",
      description_html: "<p>Access</p>",
      warranty_details: warranty,
      price: 200,
      compare_at_price: null,
      validity_days: null,
      stock_quantity: null,
      image_url: null,
      gallery_urls: [],
      tags: [],
      status: "published",
      featured: false,
    };

    expect(productInputSchema.safeParse(product).success).toBe(true);
    expect(productInputSchema.safeParse({ ...product, warranty_details: "w".repeat(2001) }).success).toBe(false);
  });

  it("keeps basic formatting but strips scripts and inline event handlers", () => {
    const cleaned = sanitizeProductDescription('<p onclick="alert(1)"><strong>Safe</strong><script>alert(1)</script></p>');
    expect(cleaned).toContain("<strong>Safe</strong>");
    expect(cleaned).not.toContain("script");
    expect(cleaned).not.toContain("onclick");
  });
});