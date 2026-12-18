import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, LoaderCircle, Pencil, Plus, Save, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { formatInr, uploadMarketplaceImage } from "@/lib/marketplace";
import { toast } from "sonner";

type CouponRow = {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  max_discount: number | null;
  usage_limit: number | null;
  usage_count: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
};

type BannerRow = {
  id: string;
  title: string;
  subtitle: string;
  image_url: string | null;
  button_text: string;
  button_url: string;
  is_active: boolean;
  sort_order: number;
};

const CouponForm = () => {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState("percent");
  const [value, setValue] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data, error } = await supabase.from("marketplace_coupons").select("*").order("created_at", { ascending: false });
    if (error) toast.error("Could not load coupons");
    setCoupons((data ?? []) as CouponRow[]);
  };
  useEffect(() => { void load(); }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const numericValue = Number(value);
    const numericMax = maxDiscount.trim() ? Number(maxDiscount) : null;
    const numericLimit = usageLimit.trim() ? Number(usageLimit) : null;
    if (!/^[A-Z0-9_-]{3,32}$/.test(cleanCode)) { toast.error("Use 3–32 letters, numbers, underscores, or hyphens"); return; }
    if (!Number.isFinite(numericValue) || numericValue <= 0 || (discountType === "percent" && numericValue > 100)) { toast.error("Enter a valid discount amount"); return; }
    if ((numericMax !== null && (!Number.isFinite(numericMax) || numericMax < 0)) || (numericLimit !== null && (!Number.isInteger(numericLimit) || numericLimit < 1))) { toast.error("Check the maximum discount and use limit"); return; }
    setSaving(true);
    const { error } = await supabase.from("marketplace_coupons").insert({
      code: cleanCode,
      discount_type: discountType,
      discount_value: numericValue,
      max_discount: numericMax,
      usage_limit: numericLimit,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    });
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success("Coupon created"); setCode(""); setValue(""); setMaxDiscount(""); setUsageLimit(""); setExpiresAt(""); void load(); }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={(event) => void save(event)} className="grid gap-3 rounded-md border border-border bg-card/60 p-4 md:grid-cols-2 xl:grid-cols-6">
        <div><Label htmlFor="coupon-code">Coupon code</Label><Input id="coupon-code" value={code} onChange={(event) => setCode(event.target.value)} maxLength={32} placeholder="WELCOME10" required className="mt-1 uppercase" /></div>
        <div><Label>Discount type</Label><Select value={discountType} onValueChange={setDiscountType}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="percent">Percentage</SelectItem><SelectItem value="fixed">Fixed amount</SelectItem></SelectContent></Select></div>
        <div><Label htmlFor="coupon-value">{discountType === "percent" ? "Percent off" : "Amount off (₹)"}</Label><Input id="coupon-value" type="number" min="0.01" max={discountType === "percent" ? 100 : undefined} step="0.01" value={value} onChange={(event) => setValue(event.target.value)} required className="mt-1" /></div>
        <div><Label htmlFor="coupon-cap">Maximum discount (₹)</Label><Input id="coupon-cap" type="number" min="0" step="0.01" value={maxDiscount} onChange={(event) => setMaxDiscount(event.target.value)} className="mt-1" /></div>
        <div><Label htmlFor="coupon-limit">Use limit</Label><Input id="coupon-limit" type="number" min="1" step="1" value={usageLimit} onChange={(event) => setUsageLimit(event.target.value)} className="mt-1" /></div>
        <div><Label htmlFor="coupon-expiry">Expires</Label><Input id="coupon-expiry" type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-1" /></div>
        <div className="md:col-span-2 xl:col-span-6"><Button type="submit" disabled={saving}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Create coupon</Button></div>
      </form>
      <div className="space-y-2">
        {coupons.map((coupon) => <article key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card/60 p-4">
          <div className="min-w-0"><p className="font-semibold">{coupon.code}</p><p className="mt-1 text-xs text-muted-foreground">{coupon.discount_type === "percent" ? `${coupon.discount_value}% off` : `${formatInr(coupon.discount_value)} off`}{coupon.max_discount !== null ? ` · Max ${formatInr(coupon.max_discount)}` : ""} · {coupon.usage_count}{coupon.usage_limit === null ? " used" : `/${coupon.usage_limit} used`}</p></div>
          <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{coupon.is_active ? "Active" : "Paused"}</span><Switch checked={coupon.is_active} aria-label={`${coupon.is_active ? "Pause" : "Activate"} ${coupon.code}`} onCheckedChange={async (checked) => { const { error } = await supabase.from("marketplace_coupons").update({ is_active: checked, updated_at: new Date().toISOString() }).eq("id", coupon.id); if (error) toast.error(error.message); else void load(); }} /><Button type="button" variant="ghost" size="icon" aria-label={`Delete ${coupon.code}`} onClick={async () => { const { error } = await supabase.from("marketplace_coupons").delete().eq("id", coupon.id); if (error) toast.error(error.message); else { toast.success("Coupon removed"); void load(); } }}><Trash2 className="h-4 w-4" /></Button></div>
        </article>)}
        {!coupons.length && <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No coupons yet.</p>}
      </div>
    </div>
  );
};

const BannerForm = () => {
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [buttonText, setButtonText] = useState("");
  const [buttonUrl, setButtonUrl] = useState("/marketplace");
  const [imagePath, setImagePath] = useState("");
  const [active, setActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);

  const load = async () => {
    const { data, error } = await supabase.from("marketplace_banners").select("*").order("sort_order").order("created_at", { ascending: false });
    if (error) toast.error("Could not load banners");
    setBanners((data ?? []) as BannerRow[]);
  };
  useEffect(() => { void load(); }, []);

  const reset = () => { setEditingId(null); setTitle(""); setSubtitle(""); setButtonText(""); setButtonUrl("/marketplace"); setImagePath(""); setActive(false); setFileInputKey((key) => key + 1); };
  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try { const image = await uploadMarketplaceImage(file); setImagePath(image.path); toast.success("Banner image uploaded"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Image upload failed"); }
    finally { setUploading(false); }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || title.length > 120 || subtitle.length > 300 || buttonText.length > 40 || buttonUrl.length > 300) { toast.error("Check the banner text lengths"); return; }
    if (buttonUrl && !buttonUrl.startsWith("/") && !/^https:\/\//i.test(buttonUrl)) { toast.error("Use a site page or an https:// link for the button"); return; }
    setSaving(true);
    const payload = { title: title.trim(), subtitle: subtitle.trim(), button_text: buttonText.trim(), button_url: buttonUrl.trim(), image_url: imagePath || null, is_active: active, updated_at: new Date().toISOString() };
    const result = editingId ? await supabase.from("marketplace_banners").update(payload).eq("id", editingId) : await supabase.from("marketplace_banners").insert(payload);
    setSaving(false);
    if (result.error) toast.error(result.error.message);
    else { toast.success(editingId ? "Banner updated" : "Banner added"); reset(); void load(); }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <form onSubmit={(event) => void save(event)} className="space-y-4 rounded-md border border-border bg-card/60 p-5">
        <div><h3 className="font-display text-lg font-bold">{editingId ? "Edit banner" : "Add banner"}</h3><p className="mt-1 text-sm text-muted-foreground">Active banners appear on the marketplace storefront.</p></div>
        <div><Label htmlFor="banner-title">Title</Label><Input id="banner-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required className="mt-1" /></div>
        <div><Label htmlFor="banner-subtitle">Supporting text</Label><Textarea id="banner-subtitle" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} maxLength={300} className="mt-1" /></div>
        <div className="grid gap-3 sm:grid-cols-2"><div><Label htmlFor="banner-button">Button text</Label><Input id="banner-button" value={buttonText} onChange={(event) => setButtonText(event.target.value)} maxLength={40} className="mt-1" /></div><div><Label htmlFor="banner-url">Button page or link</Label><Input id="banner-url" value={buttonUrl} onChange={(event) => setButtonUrl(event.target.value)} maxLength={300} className="mt-1" /></div></div>
        <div className="space-y-2"><Label>Banner image</Label><label className="flex cursor-pointer items-center gap-3 rounded-sm border border-dashed border-border p-3 text-sm text-muted-foreground"><ImagePlus className="h-5 w-5 shrink-0 text-accent" />{imagePath ? imagePath.split("/").at(-1) : "Upload an image"}<input key={fileInputKey} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={(event) => { void handleUpload(event.target.files?.[0]); }} /></label></div>
        <label className="flex items-center gap-3 text-sm"><Switch checked={active} onCheckedChange={setActive} />Show this banner</label>
        <div className="flex gap-2"><Button type="submit" disabled={saving || uploading}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{editingId ? "Save banner" : "Add banner"}</Button>{editingId && <Button type="button" variant="outline" onClick={reset}>Cancel</Button>}</div>
      </form>
      <div className="space-y-2">{banners.map((banner) => <article key={banner.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card/60 p-4"><div className="min-w-0"><p className="truncate font-semibold">{banner.title}</p><p className="mt-1 truncate text-xs text-muted-foreground">{banner.subtitle || "No supporting text"}</p></div><div className="flex items-center gap-1"><Switch checked={banner.is_active} aria-label={`${banner.is_active ? "Hide" : "Show"} ${banner.title}`} onCheckedChange={async (checked) => { const { error } = await supabase.from("marketplace_banners").update({ is_active: checked, updated_at: new Date().toISOString() }).eq("id", banner.id); if (error) toast.error(error.message); else void load(); }} /><Button type="button" variant="ghost" size="icon" aria-label={`Edit ${banner.title}`} onClick={() => { setEditingId(banner.id); setTitle(banner.title); setSubtitle(banner.subtitle); setButtonText(banner.button_text); setButtonUrl(banner.button_url); setImagePath(banner.image_url ?? ""); setActive(banner.is_active); }}><Pencil className="h-4 w-4" /></Button><Button type="button" variant="ghost" size="icon" aria-label={`Delete ${banner.title}`} onClick={async () => { const { error } = await supabase.from("marketplace_banners").delete().eq("id", banner.id); if (error) toast.error(error.message); else { toast.success("Banner removed"); void load(); } }}><Trash2 className="h-4 w-4" /></Button></div></article>)}{!banners.length && <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No banners published.</p>}</div>
    </div>
  );
};

const StoreSettings = () => {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const fields = [
    { key: "store_name", label: "Store name", placeholder: "ToolsBazzar" },
    { key: "home_title", label: "Storefront headline", placeholder: "Find your next digital essential" },
    { key: "home_subtitle", label: "Storefront introduction", placeholder: "AI tools, OTT subscriptions, premium software and more." },
    { key: "store_tagline", label: "Tagline", placeholder: "More Than a Marketplace. Your Digital Growth Partner." },
    { key: "store_description", label: "Store description", placeholder: "Discover digital essentials selected for you." },
    { key: "achievement_customers", label: "Trusted customer achievement", placeholder: "300+" },
    { key: "achievement_products_sold", label: "Digital products sold achievement", placeholder: "1,500+" },
    { key: "achievement_established", label: "Established date", placeholder: "March 23, 2026" },
    { key: "achievement_support", label: "Customer support achievement", placeholder: "Dedicated Customer Support" },
    { key: "social_instagram_url", label: "Instagram URL (optional)", placeholder: "https://..." },
    { key: "social_facebook_url", label: "Facebook URL (optional)", placeholder: "https://..." },
    { key: "social_youtube_url", label: "YouTube URL (optional)", placeholder: "https://..." },
    { key: "social_telegram_url", label: "Telegram URL (optional)", placeholder: "https://..." },
  ];

  useEffect(() => {
    supabase.from("marketplace_storefront_settings").select("key,value").then(({ data, error }) => {
      if (error) toast.error("Could not load storefront settings");
      setSettings(Object.fromEntries((data ?? []).map((row) => [row.key, typeof row.value === "string" ? row.value : JSON.stringify(row.value)])));
    });
  }, []);

  const save = async () => {
    const invalidSocialUrl = fields.find(({ key }) => key.startsWith("social_") && settings[key]?.trim() && !/^https:\/\//i.test(settings[key].trim()));
    if (invalidSocialUrl) { toast.error(`${invalidSocialUrl.label} must begin with https://`); return; }
    setSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    const rows = fields.map(({ key }) => ({ key, value: JSON.stringify(settings[key] ?? ""), is_public: true, updated_by: session?.user.id, updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("marketplace_storefront_settings").upsert(rows, { onConflict: "key" });
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["storefront-home-data"] }),
        queryClient.invalidateQueries({ queryKey: ["storefront-public-settings"] }),
      ]);
      toast.success("Storefront settings saved");
    }
  };

  return <section className="max-w-3xl space-y-5"><div><h2 className="font-display text-xl font-bold">Storefront settings</h2><p className="mt-1 text-sm text-muted-foreground">Edit homepage copy, owner-provided achievements, and optional social links. Unconfigured social links stay hidden.</p></div><div className="space-y-4">{fields.map((field) => <div key={field.key}><Label htmlFor={`setting-${field.key}`}>{field.label}</Label>{field.key === "home_subtitle" || field.key === "store_description" ? <Textarea id={`setting-${field.key}`} value={settings[field.key] ?? ""} onChange={(event) => setSettings((current) => ({ ...current, [field.key]: event.target.value }))} maxLength={1000} placeholder={field.placeholder} className="mt-1 min-h-24" /> : <Input id={`setting-${field.key}`} value={settings[field.key] ?? ""} onChange={(event) => setSettings((current) => ({ ...current, [field.key]: event.target.value }))} maxLength={200} placeholder={field.placeholder} className="mt-1" />}</div>)}</div><Button type="button" onClick={() => void save()} disabled={saving}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Save settings</Button></section>;
};

const StorefrontControls = ({ mode }: { mode: "promotions" | "settings" }) => (
  <section className="space-y-6">
    <div><h2 className="font-display text-xl font-bold">{mode === "promotions" ? "Offers and banners" : "Storefront settings"}</h2><p className="mt-1 text-sm text-muted-foreground">{mode === "promotions" ? "Manage checkout coupons and customer-facing banners." : "Edit homepage copy, owner-provided achievements, and optional social links."}</p></div>
    {mode === "promotions" ? <div className="space-y-8"><div><h3 className="mb-3 text-sm font-semibold">Coupons</h3><CouponForm /></div><div><h3 className="mb-3 text-sm font-semibold">Banners</h3><BannerForm /></div></div> : <StoreSettings />}
  </section>
);

export default StorefrontControls;