import { describe, expect, it } from "vitest";
import { canDownloadFlowXAsset, canResetDailyCredits, hasCurrentSubscription } from "../../supabase/functions/_shared/entitlement.ts";

describe("server-side access checks", () => {
  it("requires an active subscription with a valid expiry date through today", () => {
    const today = new Date("2026-12-21T12:00:00.000Z");

    expect(hasCurrentSubscription({ subscription_active: true, expiry_date: "2026-12-21" }, today)).toBe(true);
    expect(hasCurrentSubscription({ subscription_active: true, expiry_date: "2026-12-20" }, today)).toBe(false);
    expect(hasCurrentSubscription({ subscription_active: false, expiry_date: "2026-12-30" }, today)).toBe(false);
    expect(hasCurrentSubscription({ subscription_active: true, expiry_date: "2026-02-31" }, today)).toBe(false);
    expect(hasCurrentSubscription({ subscription_active: true, expiry_date: null }, today)).toBe(false);
  });

  it("only permits an administrator or the exact scheduled service credential to reset credits", () => {
    expect(canResetDailyCredits(true, "Bearer user-token", "service-token")).toBe(true);
    expect(canResetDailyCredits(false, "Bearer service-token", "service-token")).toBe(true);
    expect(canResetDailyCredits(false, "Bearer other-token", "service-token")).toBe(false);
    expect(canResetDailyCredits(false, null, "service-token")).toBe(false);
  });

  it("only serves FlowX downloads to current subscribers with the matching extension plan and profile", () => {
    const now = new Date("2026-12-21T12:00:00.000Z");
    const profile = {
      subscription_active: true,
      expiry_date: "2026-12-21",
      plan: "Private",
      name: "Customer",
      mobile_number: "1234567890",
      city: "Bengaluru",
    };

    expect(canDownloadFlowXAsset(profile, "windows", now)).toBe(true);
    expect(canDownloadFlowXAsset(profile, "extension", now)).toBe(true);
    expect(canDownloadFlowXAsset({ ...profile, plan: "Starter" }, "extension", now)).toBe(false);
    expect(canDownloadFlowXAsset({ ...profile, city: null }, "extension", now)).toBe(false);
    expect(canDownloadFlowXAsset({ ...profile, name: "   " }, "extension", now)).toBe(false);
    expect(canDownloadFlowXAsset({ ...profile, expiry_date: "2026-12-20" }, "windows", now)).toBe(false);
  });
});