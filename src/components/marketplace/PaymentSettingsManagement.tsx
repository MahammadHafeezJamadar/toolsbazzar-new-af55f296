import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, LoaderCircle, QrCode, Save, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_MARKETPLACE_UPI_ID } from "@/lib/marketplace-payment";
import { getMarketplaceQrUrl, uploadMarketplaceQrImage } from "@/lib/marketplace-media";
import { toast } from "sonner";

const DEFAULT_INSTRUCTIONS = [
  "1. Copy the displayed UPI ID.",
  "2. Open your preferred UPI payment application.",
  "3. Verify the recipient details.",
  "4. Pay the exact order amount.",
  "5. Enter the transaction ID or UTR number.",
  "6. Submit payment details for verification.",
].join("\n");

const settingText = (value: unknown) => typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);

const PaymentSettingsManagement = () => {
  const queryClient = useQueryClient();
  const [upiId, setUpiId] = useState(DEFAULT_MARKETPLACE_UPI_ID);
  const [recipientName, setRecipientName] = useState("");
  const [qrPath, setQrPath] = useState("");
  const [qrEnabled, setQrEnabled] = useState(false);
  const [instructions, setInstructions] = useState(DEFAULT_INSTRUCTIONS);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const savedQrPath = useRef("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.from("marketplace_storefront_settings").select("key,value");
      if (!active) return;
      if (error) {
        setLoadError(error.message);
        setLoading(false);
        return;
      }
      const settings = Object.fromEntries((data ?? []).map(({ key, value }) => [key, value]));
      const savedPath = settingText(settings.payment_qr_path);
      setUpiId(settingText(settings.payment_upi_id) || DEFAULT_MARKETPLACE_UPI_ID);
      setRecipientName(settingText(settings.payment_recipient_name));
      setQrPath(savedPath);
      savedQrPath.current = savedPath;
      setQrEnabled(settingText(settings.payment_qr_enabled) === "true");
      setInstructions(settingText(settings.payment_instructions) || DEFAULT_INSTRUCTIONS);
      if (savedPath) {
        const url = await getMarketplaceQrUrl(savedPath);
        if (active) setPreviewUrl(url);
      }
      if (active) setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, []);

  const uploadQr = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadMarketplaceQrImage(file);
      setQrPath(uploaded.path);
      setPreviewUrl(uploaded.signedUrl);
      setQrEnabled(true);
      toast.success("Official QR uploaded. Save settings to show it at checkout.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the QR image");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    const cleanUpi = upiId.trim();
    if (!/^[^\s@]+@[^\s@]+$/.test(cleanUpi)) { toast.error("Enter a valid UPI ID"); return; }
    if (recipientName.trim().length > 120 || instructions.trim().length < 1 || instructions.length > 2000) {
      toast.error("Check the recipient name and payment instructions");
      return;
    }
    if (qrEnabled && !qrPath) { toast.error("Upload an official QR before enabling QR payments"); return; }
    setSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    const rows = [
      { key: "payment_upi_id", value: JSON.stringify(cleanUpi) },
      { key: "payment_recipient_name", value: JSON.stringify(recipientName.trim()) },
      { key: "payment_qr_path", value: JSON.stringify(qrPath) },
      { key: "payment_qr_enabled", value: JSON.stringify(qrEnabled && !!qrPath) },
      { key: "payment_instructions", value: JSON.stringify(instructions.trim()) },
    ].map((row) => ({ ...row, is_public: true, updated_by: session?.user.id, updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("marketplace_storefront_settings").upsert(rows, { onConflict: "key" });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    const oldPath = savedQrPath.current;
    if (oldPath && oldPath !== qrPath) {
      const { error: removeError } = await supabase.storage.from("marketplace-products").remove([oldPath]);
      if (removeError) toast.error("Payment settings were saved, but the replaced QR image could not be removed from storage");
    }
    savedQrPath.current = qrPath;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["storefront-home-data"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront-public-settings"] }),
    ]);
    toast.success("Payment settings saved");
  };

  const removeQr = () => {
    setQrPath("");
    setPreviewUrl(null);
    setQrEnabled(false);
  };

  if (loading) return <div className="flex justify-center py-16"><LoaderCircle className="h-6 w-6 animate-spin text-accent" /></div>;
  if (loadError) return <section role="alert" className="rounded-xl border border-destructive/30 p-5 text-sm text-destructive">Payment settings could not be loaded: {loadError}. Refresh this section and try again.</section>;

  return (
    <form onSubmit={(event) => void save(event)} className="max-w-3xl space-y-6">
      <div><h2 className="font-display text-xl font-bold">Payment settings</h2><p className="mt-1 text-sm text-muted-foreground">Manage the UPI details and optional official QR shown at customer checkout. No placeholder or generated QR is displayed.</p></div>
      <div className="grid gap-4 rounded-2xl border border-border bg-card/60 p-5 sm:grid-cols-2">
        <div><Label htmlFor="payment-upi-id">UPI ID</Label><Input id="payment-upi-id" value={upiId} onChange={(event) => setUpiId(event.target.value)} maxLength={150} required className="mt-1" /></div>
        <div><Label htmlFor="payment-recipient-name">Verified recipient name</Label><Input id="payment-recipient-name" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} maxLength={120} placeholder="Enter the name customers should verify" className="mt-1" /></div>
        <div className="sm:col-span-2"><Label htmlFor="payment-instructions">Payment instructions</Label><Textarea id="payment-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={2000} required className="mt-1 min-h-36" /></div>
      </div>

      <section className="space-y-4 rounded-2xl border border-border bg-card/60 p-5" aria-labelledby="official-qr-heading">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 id="official-qr-heading" className="flex items-center gap-2 font-display font-bold"><QrCode className="h-5 w-5 text-accent" />Official payment QR</h3><p className="mt-1 text-sm text-muted-foreground">Upload your real payment QR. The checkout shows it only when a file is saved and QR payments are enabled.</p></div><label className="sr-only" htmlFor="official-payment-qr">Upload official payment QR</label><input ref={fileInput} id="official-payment-qr" type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { void uploadQr(event.target.files?.[0]); }} /><Button type="button" variant="outline" disabled={uploading} onClick={() => fileInput.current?.click()}>{uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{qrPath ? "Replace QR" : "Upload QR"}</Button></div>
        {previewUrl ? <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-background/70 p-4"><img src={previewUrl} alt="Preview of the official ToolsBazzar payment QR" className="max-h-64 max-w-full rounded-lg object-contain" /><p className="text-xs text-muted-foreground">Current QR preview</p></div> : <div className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 py-6 text-center"><ImagePlus className="h-6 w-6 text-muted-foreground" /><p className="text-sm font-medium">No QR image uploaded</p><p className="text-xs text-muted-foreground">Customers will see the UPI ID and instructions only.</p></div>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"><div><p className="text-sm font-medium">Enable QR payments</p><p className="text-xs text-muted-foreground">A disabled QR is hidden from checkout.</p></div><Switch checked={qrEnabled} disabled={!qrPath} aria-label="Enable QR payments" onCheckedChange={setQrEnabled} /></div>
        {qrPath && <Button type="button" variant="ghost" onClick={removeQr} className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" />Remove QR</Button>}
      </section>
      <Button type="submit" disabled={saving || uploading}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save payment settings</Button>
    </form>
  );
};

export default PaymentSettingsManagement;