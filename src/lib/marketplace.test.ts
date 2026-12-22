import { describe, expect, it } from "vitest";
import { hasCompleteMarketplaceDelivery, isInStock, isPublicMarketplaceProduct, moveListItem, productInputSchema, sanitizeProductDescription, slugify, variantInputSchema } from "./marketplace";
import { canApproveMarketplacePayment, canCompleteMarketplaceDelivery, canSubmitMarketplacePayment, canViewMarketplaceQr, DEFAULT_MARKETPLACE_UPI_ID, getMarketplacePaymentStatusLabel, PAYMENT_SUBMISSION_SUCCESS_MESSAGE, readMarketplaceSettingText } from "./marketplace-payment";
import { getStorefrontProductSections, isValidMarketplaceDeal } from "./storefront";

describe("marketplace input rules", () => {
  it("converts product names to stable lowercase slugs", () => {
    expect(slugify("Premium OTT Access 30 Days")).toBe("premium-ott-access-30-days");
  });

  it("moves categories without changing their relative order otherwise", () => {
    expect(moveListItem(["AI", "Software", "Design"], 2, 1)).toEqual(["AI", "Design", "Software"]);
    expect(moveListItem(["AI", "Software"], 0, -1)).toEqual(["AI", "Software"]);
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

describe("manual marketplace payment rules", () => {
  it("displays legacy JSON-quoted settings as plain text without changing native values", () => {
    expect(readMarketplaceSettingText('"9448646624@fam"')).toBe("9448646624@fam");
    expect(readMarketplaceSettingText('"1. Pay the exact amount.\\n2. Submit the reference."')).toBe("1. Pay the exact amount.\n2. Submit the reference.");
    expect(readMarketplaceSettingText("9448646624@fam")).toBe("9448646624@fam");
    expect(readMarketplaceSettingText(true)).toBe("true");
    expect(readMarketplaceSettingText({ enabled: true })).toBe('{"enabled":true}');
  });

  it("keeps submitted payments pending verification until an administrator approves them", () => {
    expect(getMarketplacePaymentStatusLabel("pending_review")).toBe("Pending Verification");
    expect(canApproveMarketplacePayment("unpaid", null)).toBe(false);
    expect(canApproveMarketplacePayment("pending_review", "UTR-123")).toBe(true);
    expect(DEFAULT_MARKETPLACE_UPI_ID).toBe("9448646624@fam");
    expect(PAYMENT_SUBMISSION_SUCCESS_MESSAGE).toBe("Your payment details have been submitted successfully. Our team will verify your payment and process your order.");
  });

  it("allows fresh payment details after rejection but not while verification is pending", () => {
    expect(canSubmitMarketplacePayment("awaiting_payment", "unpaid")).toBe(true);
    expect(canSubmitMarketplacePayment("awaiting_payment", "failed")).toBe(true);
    expect(canSubmitMarketplacePayment("payment_review", "pending_review")).toBe(false);
    expect(canSubmitMarketplacePayment("delivered", "paid")).toBe(false);
  });

  it("shows the configured QR only while an order can still be paid or verified", () => {
    expect(canViewMarketplaceQr("awaiting_payment", "unpaid")).toBe(true);
    expect(canViewMarketplaceQr("payment_review", "pending_review")).toBe(true);
    expect(canViewMarketplaceQr("awaiting_payment", "failed")).toBe(true);
    expect(canViewMarketplaceQr("paid", "paid")).toBe(false);
    expect(canViewMarketplaceQr("delivered", "paid")).toBe(false);
    expect(canViewMarketplaceQr("awaiting_payment", "refunded")).toBe(false);
  });

  it("requires a verified payment and saved details for every item before delivery", () => {
    const items = [{ id: "one" }, { id: "two" }];
    expect(canCompleteMarketplaceDelivery("pending_review", items, { one: "key-1", two: "key-2" })).toBe(false);
    expect(canCompleteMarketplaceDelivery("paid", items, { one: "key-1" })).toBe(false);
    expect(canCompleteMarketplaceDelivery("paid", items, { one: "key-1", two: "key-2" })).toBe(true);
  });
});

describe("live-data storefront sections", () => {
  it("shows special deals only when the stored original price exceeds the selling price", () => {
    expect(isValidMarketplaceDeal(100, 150)).toBe(true);
    expect(isValidMarketplaceDeal(100, 100)).toBe(false);
    expect(isValidMarketplaceDeal(100, null)).toBe(false);
  });

  it("leaves sections empty when there are no matching published products", () => {
    const sections = getStorefrontProductSections([]);
    expect(Object.values(sections).every((products) => products.length === 0)).toBe(true);
  });
});