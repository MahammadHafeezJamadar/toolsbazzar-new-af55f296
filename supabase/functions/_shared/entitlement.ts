export interface SubscriptionSnapshot {
  subscription_active?: boolean | null;
  expiry_date?: string | null;
}

export interface FlowXDownloadProfile extends SubscriptionSnapshot {
  plan?: string | null;
  name?: string | null;
  mobile_number?: string | null;
  city?: string | null;
}

export type FlowXAsset = "windows" | "extension";

export function hasCurrentSubscription(
  profile: SubscriptionSnapshot,
  now: Date = new Date(),
): boolean {
  if (!profile.subscription_active || !profile.expiry_date) return false;

  const expiry = profile.expiry_date.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return false;

  const parsedExpiry = new Date(`${expiry}T00:00:00.000Z`);
  if (Number.isNaN(parsedExpiry.getTime()) || parsedExpiry.toISOString().slice(0, 10) !== expiry) {
    return false;
  }

  return expiry >= now.toISOString().slice(0, 10);
}

export function canResetDailyCredits(
  isAdmin: boolean,
  authorization: string | null,
  serviceRoleKey: string | null,
): boolean {
  return isAdmin || (!!serviceRoleKey && authorization === `Bearer ${serviceRoleKey}`);
}

export function canDownloadFlowXAsset(
  profile: FlowXDownloadProfile,
  asset: FlowXAsset,
  now: Date = new Date(),
): boolean {
  if (!hasCurrentSubscription(profile, now)) return false;
  if (asset === "windows") return true;

  const plan = profile.plan?.trim().toLowerCase();
  const hasSupportedPlan = plan === "private" || plan === "shared";
  const profileComplete = !!(profile.name?.trim() && profile.mobile_number?.trim() && profile.city?.trim());
  return hasSupportedPlan && profileComplete;
}