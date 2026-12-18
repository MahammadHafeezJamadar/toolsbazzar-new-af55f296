import { hasCompleteMarketplaceDelivery } from "@/lib/marketplace";

export const DEFAULT_MARKETPLACE_UPI_ID = "9448646624@fam";
export const PAYMENT_SUBMISSION_SUCCESS_MESSAGE = "Your payment details have been submitted successfully. Our team will verify your payment and process your order.";

export const getMarketplacePaymentStatusLabel = (status: string): string => {
  if (status === "pending_review") return "Pending Verification";
  if (status === "failed") return "Rejected";
  if (status === "paid") return "Verified payment";
  return status.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
};

export const canSubmitMarketplacePayment = (orderStatus: string, paymentStatus: string): boolean =>
  ["awaiting_payment", "payment_review"].includes(orderStatus) && ["unpaid", "failed"].includes(paymentStatus);

export const canViewMarketplaceQr = (orderStatus: string, paymentStatus: string): boolean =>
  ["awaiting_payment", "payment_review"].includes(orderStatus) && ["unpaid", "pending_review", "failed"].includes(paymentStatus);

export const canApproveMarketplacePayment = (paymentStatus: string, reference: string | null): boolean =>
  paymentStatus === "pending_review" && !!reference?.trim();

export const canCompleteMarketplaceDelivery = (
  paymentStatus: string,
  items: readonly { id: string }[],
  deliveryContent: Readonly<Record<string, string>>,
): boolean => paymentStatus === "paid" && hasCompleteMarketplaceDelivery(items, deliveryContent);