import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, ClipboardCopy, ExternalLink, ImagePlus, LoaderCircle, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { formatInr, type MarketplaceOrder, type MarketplaceOrderItem } from "@/lib/marketplace";
import { canSubmitMarketplacePayment, canViewMarketplaceQr, DEFAULT_MARKETPLACE_UPI_ID, getMarketplacePaymentStatusLabel, PAYMENT_SUBMISSION_SUCCESS_MESSAGE } from "@/lib/marketplace-payment";
import { getMarketplaceQrUrl, uploadMarketplacePaymentProof } from "@/lib/marketplace-media";
import { supabase } from "@/integrations/supabase/client";

const DEFAULT_INSTRUCTIONS = [
  "1. Copy the displayed UPI ID.",
  "2. Open your preferred UPI payment application.",
  "3. Verify the recipient details.",
  "4. Pay the exact order amount.",
  "5. Enter the transaction ID or UTR number.",
  "6. Submit payment details for verification.",
].join("\n");

type MarketplacePaymentSubmissionProps = {
  order: MarketplaceOrder;
  items: MarketplaceOrderItem[];
  settings: Record<string, string>;
  onSubmitted?: () => void;
};

const MarketplacePaymentSubmission = ({ order, items, settings, onSubmitted }: MarketplacePaymentSubmissionProps) => {
  const [reference, setReference] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const upiId = settings.payment_upi_id?.trim() || DEFAULT_MARKETPLACE_UPI_ID;
  const recipient = settings.payment_recipient_name?.trim() ?? "";
  const qrPath = settings.payment_qr_path?.trim() ?? "";
  const showQr = settings.payment_qr_enabled === "true" && !!qrPath && canViewMarketplaceQr(order.status, order.payment_status);
  const paymentStatus = getMarketplacePaymentStatusLabel(order.payment_status);
  const canSubmit = canSubmitMarketplacePayment(order.status, order.payment_status);

  useEffect(() => {
    let active = true;
    setQrUrl(null);
    setQrError(false);
    if (showQr) {
      void getMarketplaceQrUrl(qrPath).then((url) => {
        if (active) { setQrUrl(url); setQrError(!url); }
      });
    }
    return () => { active = false; };
  }, [showQr, qrPath]);

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      toast.success("UPI ID copied");
    } catch {
      const field = document.createElement("textarea");
      field.value = upiId;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      if (copied) toast.success("UPI ID copied");
      else toast.error("Could not copy the UPI ID. Please copy it manually.");
    }
  };

  const openUpiApp = () => {
    const params = new URLSearchParams({ pa: upiId, am: Number(order.total).toFixed(2), cu: "INR", tn: `ToolsBazzar ${order.order_number}` });
    if (recipient) params.set("pn", recipient);
    window.location.assign(`upi://pay?${params.toString()}`);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanReference = reference.trim();
    if (!cleanReference || cleanReference.length > 255) { toast.error("Enter a transaction ID or UTR up to 255 characters"); return; }
    if (!canSubmit) { toast.error("This order cannot accept new payment details right now"); return; }
    setSubmitting(true);
    let screenshotPath: string | null = null;
    try {
      if (screenshot) screenshotPath = await uploadMarketplacePaymentProof(order.id, screenshot);
      const { data, error } = await supabase.rpc("submit_marketplace_payment_reference", {
        p_order_id: order.id,
        p_reference: cleanReference,
        p_screenshot_path: screenshotPath,
      });
      if (error) throw error;
      if (data !== true) throw new Error("The database did not confirm your payment details");
      setReference("");
      setScreenshot(null);
      if (fileInput.current) fileInput.current.value = "";
      toast.success("Payment details sent for verification");
      onSubmitted?.();
    } catch (error) {
      const message = error && typeof error === "object" && "message" in error && typeof error.message === "string" ? error.message : "Could not submit payment details";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-primary/20 bg-card/70 p-4 shadow-store-panel sm:p-6" aria-labelledby={`payment-title-${order.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary"><ShieldCheck className="h-4 w-4" />Manual UPI payment</p>
          <h2 id={`payment-title-${order.id}`} className="mt-1 font-display text-xl font-bold">Complete your payment</h2>
        </div>
        <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{paymentStatus}</span>
      </div>

      <div className="grid gap-3 rounded-xl border border-border bg-background/70 p-4 sm:grid-cols-2">
        <div><p className="text-xs text-muted-foreground">Order ID</p><p className="mt-1 break-all font-mono text-sm font-semibold">{order.order_number}</p></div>
        <div><p className="text-xs text-muted-foreground">Total payable · INR</p><p className="mt-1 font-display text-2xl font-bold text-primary">{formatInr(order.total)}</p></div>
        <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Purchased product details</p><div className="mt-2 space-y-2">{items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="min-w-0">{item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ""} <span className="text-muted-foreground">× {item.quantity}</span></span><span className="shrink-0 font-medium">{formatInr(item.unit_price * item.quantity)}</span></div>)}</div></div>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(14rem,0.75fr)]">
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-background/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pay using UPI</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0"><p className="break-all font-mono text-lg font-bold">{upiId}</p>{recipient && <p className="mt-1 text-sm text-muted-foreground">Recipient: {recipient}</p>}</div>
              <Button type="button" variant="outline" onClick={() => void copyUpiId()}><ClipboardCopy className="h-4 w-4" />Copy UPI ID</Button>
            </div>
            <Button type="button" variant="secondary" className="mt-4 w-full" onClick={openUpiApp}><ExternalLink className="h-4 w-4" />Open a UPI payment app</Button>
            <p className="mt-2 text-xs text-muted-foreground">Your app will receive the exact order amount of {formatInr(order.total)}.</p>
          </div>

          <div className="rounded-xl border border-border bg-background/70 p-4">
            <h3 className="font-display text-sm font-bold">Payment instructions</h3>
            <ol className="mt-3 space-y-2">{(settings.payment_instructions || DEFAULT_INSTRUCTIONS).split("\n").filter(Boolean).map((instruction, index) => <li key={`${index}-${instruction}`} className="flex gap-2 text-sm text-muted-foreground"><span className="font-semibold text-primary">{index + 1}.</span><span>{instruction.replace(/^\d+\.\s*/, "")}</span></li>)}</ol>
          </div>
        </div>

        {showQr && <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-border bg-background/70 p-4 text-center">
          {qrUrl ? <><img src={qrUrl} alt="Official ToolsBazzar payment QR code" className="max-h-56 w-auto rounded-lg object-contain" /><p className="mt-3 text-xs text-muted-foreground">Official payment QR · Verify the recipient before paying</p></> : qrError ? <p role="alert" className="text-sm text-muted-foreground">The configured QR is unavailable. Use the UPI ID above instead.</p> : <div className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" />Loading official QR…</div>}
        </div>}
      </div>

      {order.payment_status === "pending_review" ? (
        <div role="status" className="rounded-xl border border-primary/25 bg-primary/10 p-4 text-sm text-foreground">
          <p className="font-semibold">{PAYMENT_SUBMISSION_SUCCESS_MESSAGE}</p>
          <p className="mt-2 text-xs text-muted-foreground">Payment status: Pending Verification. Screenshots and references do not approve payment automatically.</p>
        </div>
      ) : order.payment_status === "paid" ? (
        <div role="status" className="rounded-xl border border-primary/25 bg-primary/10 p-4 text-sm">Your payment has been independently verified. Order status: {order.status.replace(/_/g, " ")}.</div>
      ) : canSubmit ? (
        <form onSubmit={(event) => void submit(event)} className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
          {order.payment_status === "failed" && <p className="sm:col-span-2 text-sm text-muted-foreground">The previous payment was rejected. If you have made a new payment, submit its new transaction reference below.</p>}
          <div className="sm:col-span-2"><Label htmlFor={`payment-reference-${order.id}`}>Transaction ID / UTR</Label><Input id={`payment-reference-${order.id}`} value={reference} onChange={(event) => setReference(event.target.value)} maxLength={255} required placeholder="Enter the UPI transaction reference" className="mt-1" /></div>
          <div className="sm:col-span-2"><Label htmlFor={`payment-screenshot-${order.id}`}>Payment screenshot <span className="font-normal text-muted-foreground">(optional · JPG, PNG, WebP · up to 8 MB)</span></Label><Input ref={fileInput} id={`payment-screenshot-${order.id}`} type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 cursor-pointer file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:text-primary" onChange={(event) => setScreenshot(event.target.files?.[0] ?? null)} />{screenshot && <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><ImagePlus className="h-3.5 w-3.5" />{screenshot.name}</p>}</div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-2"><ShieldCheck className="h-4 w-4 shrink-0 text-primary" />Payment screenshots are private and available only to you and authorized administrators.</p>
          <Button type="submit" disabled={submitting || !reference.trim()} className="sm:col-span-2 sm:w-fit">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Submit Payment Details</Button>
        </form>
      ) : <p className="text-sm text-muted-foreground">This order is not currently accepting payment details.</p>}
    </section>
  );
};

export default MarketplacePaymentSubmission;