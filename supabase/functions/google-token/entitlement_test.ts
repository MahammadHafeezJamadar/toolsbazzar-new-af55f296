import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { canResetDailyCredits, hasCurrentSubscription } from "../_shared/entitlement.ts";

Deno.test("shared access requires a valid, current subscription", () => {
  const now = new Date("2026-12-21T12:00:00.000Z");
  assertEquals(hasCurrentSubscription({ subscription_active: true, expiry_date: "2026-12-21" }, now), true);
  assertEquals(hasCurrentSubscription({ subscription_active: true, expiry_date: "2026-12-20" }, now), false);
  assertEquals(hasCurrentSubscription({ subscription_active: false, expiry_date: "2026-12-30" }, now), false);
  assertEquals(hasCurrentSubscription({ subscription_active: true, expiry_date: "2026-02-31" }, now), false);
});

Deno.test("daily credit reset accepts only an administrator or the exact service credential", () => {
  assertEquals(canResetDailyCredits(true, "Bearer user-token", "service-token"), true);
  assertEquals(canResetDailyCredits(false, "Bearer service-token", "service-token"), true);
  assertEquals(canResetDailyCredits(false, "Bearer other-token", "service-token"), false);
  assertEquals(canResetDailyCredits(false, null, "service-token"), false);
});