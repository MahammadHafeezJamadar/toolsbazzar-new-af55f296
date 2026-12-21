import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowDown, ArrowUp, Check, ImagePlus, LoaderCircle, Pencil, Plus, Search, Tag, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { formatInr, getMarketplaceImageUrl, moveListItem, productInputSchema, sanitizeProductDescription, slugify, uploadMarketplaceImage, variantInputSchema, type MarketplaceCategory, type MarketplaceProduct, type MarketplaceVariant } from "@/lib/marketplace";
import RichDescriptionEditor from "./RichDescriptionEditor";
import { toast } from "sonner";

type VariantDraft = { id?: string; name: string; sku: string; price: string; compare_at_price: string; validity_days: string; stock_quantity: string };
type ProductDraft = { name: string; slug: string; sku: string; category_id: string; short_description: string; description_html: string; warranty_details: string; price: string; compare_at_price: string; validity_days: string; stock_quantity: string; image_url: string; tags: string; status: "draft" | "published" | "archived"; featured: boolean };
const emptyDraft = (): ProductDraft => ({ name: "", slug: "", sku: "", category_id: "", short_description: "", description_html: "<p></p>", warranty_details: "", price: "", compare_at_price: "", validity_days: "", stock_quantity: "", image_url: "", tags: "", status: "published", featured: false });
const optionalNumber = (value: string): number | null => value.trim() === "" ? null : Number(value);
const makeDraft = (product: MarketplaceProduct): ProductDraft => ({ name: product.name, slug: product.slug, sku: product.sku ?? "", category_id: product.category_id ?? "", short_description: product.short_description, description_html: product.description_html, warranty_details: product.warranty_details ?? "", price: String(product.price), compare_at_price: product.compare_at_price === null ? "" : String(product.compare_at_price), validity_days: product.validity_days === null ? "" : String(product.validity_days), stock_quantity: product.stock_quantity === null ? "" : String(product.stock_quantity), image_url: product.image_url ?? "", tags: product.tags.join(", "), status: product.status === "published" || product.status === "archived" ? product.status : "draft", featured: product.featured });

const ProductEditor = ({ product, categories, onClose, onSaved }: { product: MarketplaceProduct | null; categories: MarketplaceCategory[]; onClose: () => void; onSaved: () => void }) => {
  const [draft, setDraft] = useState<ProductDraft>(() => product ? makeDraft(product) : emptyDraft());
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [originalVariants, setOriginalVariants] = useState<MarketplaceVariant[]>([]);
  const [loadingVariants, setLoadingVariants] = useState(!!product);
  const [variantsLoadError, setVariantsLoadError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [slugEdited, setSlugEdited] = useState(!!product);
  const imageInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    if (!product) { setLoadingVariants(false); return () => { active = false; }; }
    setLoadingVariants(true);
    setVariantsLoadError(null);
    supabase.from("marketplace_product_variants").select("*").eq("product_id", product.id).order("sort_order").then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setVariantsLoadError(error.message);
        setLoadingVariants(false);
        toast.error(`Could not load product options: ${error.message}`);
        return;
      }
      const saved = data ?? [];
      setOriginalVariants(saved);
      setVariants(saved.map((row) => ({ id: row.id, name: row.name, sku: row.sku ?? "", price: String(row.price), compare_at_price: row.compare_at_price === null ? "" : String(row.compare_at_price), validity_days: row.validity_days === null ? "" : String(row.validity_days), stock_quantity: row.stock_quantity === null ? "" : String(row.stock_quantity) })));
      setLoadingVariants(false);
    });
    if (product.image_url) getMarketplaceImageUrl(product.image_url).then((url) => { if (active) setPreview(url); });
    return () => { active = false; };
  }, [product]);

  const setField = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    if (key === "name" && !slugEdited) setDraft((current) => ({ ...current, name: String(value), slug: slugify(String(value)) }));
  };

  const uploadImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try { const image = await uploadMarketplaceImage(file); setField("image_url", image.path); setPreview(image.signedUrl); toast.success("Product image uploaded"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Image upload failed"); }
    finally { setUploading(false); if (imageInput.current) imageInput.current.value = ""; }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const values = { name: draft.name.trim(), slug: draft.slug.trim(), sku: draft.sku.trim() || null, category_id: draft.category_id || null, short_description: draft.short_description.trim(), description_html: sanitizeProductDescription(draft.description_html), warranty_details: draft.warranty_details.trim() || null, price: Number(draft.price), compare_at_price: optionalNumber(draft.compare_at_price), validity_days: optionalNumber(draft.validity_days), stock_quantity: variants.length ? null : optionalNumber(draft.stock_quantity), image_url: draft.image_url || null, gallery_urls: product?.gallery_urls ?? [], tags: draft.tags.split(",").map((tag) => tag.trim()).filter(Boolean), status: draft.status, featured: draft.featured };
    const checkedProduct = productInputSchema.safeParse(values);
    if (!checkedProduct.success) { toast.error(checkedProduct.error.issues[0]?.message ?? "Check product details"); return; }
    const checkedVariants = variants.map((variant, index) => variantInputSchema.safeParse({ name: variant.name.trim(), sku: variant.sku.trim() || null, price: Number(variant.price), compare_at_price: optionalNumber(variant.compare_at_price), validity_days: optionalNumber(variant.validity_days), stock_quantity: optionalNumber(variant.stock_quantity), sort_order: index }));
    const invalidVariant = checkedVariants.find((result) => !result.success);
    if (invalidVariant && !invalidVariant.success) { toast.error(invalidVariant.error.issues[0]?.message ?? "Check product options"); return; }
    const optionNames = variants.map((variant) => variant.name.trim().toLowerCase());
    if (new Set(optionNames).size !== optionNames.length) { toast.error("Option names must be unique"); return; }
    const removed = originalVariants.filter((saved) => !variants.some((variant) => variant.id === saved.id));
    if (removed.length) {
      const { data, error } = await supabase.from("marketplace_order_items").select("id").in("variant_id", removed.map((row) => row.id)).limit(1);
      if (error) { toast.error("Could not check purchase history"); return; }
      if (data?.length) { toast.error("An option with purchase history cannot be removed; set stock to 0 instead"); return; }
    }

    setSaving(true);
    try {
      const productPayload: Json = checkedProduct.data;
      const variantPayload: Json = variants.map((variant, index) => ({
        id: variant.id ?? null,
        name: variant.name.trim(),
        sku: variant.sku.trim() || null,
        price: Number(variant.price),
        compare_at_price: optionalNumber(variant.compare_at_price),
        validity_days: optionalNumber(variant.validity_days),
        stock_quantity: optionalNumber(variant.stock_quantity),
        sort_order: index,
      }));
      const { data: savedProductId, error } = await supabase.rpc("save_marketplace_product", {
        p_product_id: product?.id ?? null,
        p_product: productPayload,
        p_variants: variantPayload,
      });
      if (error) throw error;
      if (!savedProductId) throw new Error("The database did not confirm the product save");
      toast.success(product ? "Product updated" : "Product created");
      onSaved();
      onClose();
    } catch (error) {
      const message = error && typeof error === "object" && "message" in error && typeof error.message === "string" ? error.message : "Could not save product";
      toast.error(message);
    }
    finally { setSaving(false); }
  };

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto"><DialogHeader><DialogTitle>{product ? "Edit product" : "Add product"}</DialogTitle><DialogDescription>Set pricing, options, stock, images, and storefront visibility.</DialogDescription></DialogHeader><form onSubmit={(event) => void save(event)} className="space-y-6">
    <div className="grid gap-4 md:grid-cols-2"><div><Label htmlFor="product-name">Product name</Label><Input id="product-name" value={draft.name} maxLength={150} required onChange={(event) => setField("name", event.target.value)} className="mt-1" /></div><div><Label htmlFor="product-slug">Product page address</Label><Input id="product-slug" value={draft.slug} maxLength={180} required onChange={(event) => { setSlugEdited(true); setField("slug", slugify(event.target.value)); }} className="mt-1" /></div><div><Label htmlFor="product-sku">SKU</Label><Input id="product-sku" value={draft.sku} maxLength={80} onChange={(event) => setField("sku", event.target.value)} className="mt-1" /></div><div><Label>Category (optional)</Label><Select value={draft.category_id || "none"} onValueChange={(value) => setField("category_id", value === "none" ? "" : value)}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">No category</SelectItem>{categories.filter((item) => item.is_active || item.id === product?.category_id).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}{!item.is_active ? " (Hidden)" : ""}</SelectItem>)}</SelectContent></Select></div><div><Label htmlFor="product-price">Base price (₹)</Label><Input id="product-price" type="number" min="0" step="0.01" value={draft.price} required onChange={(event) => setField("price", event.target.value)} className="mt-1" /></div><div><Label htmlFor="product-compare">Compare-at price (₹)</Label><Input id="product-compare" type="number" min="0" step="0.01" value={draft.compare_at_price} onChange={(event) => setField("compare_at_price", event.target.value)} className="mt-1" /></div><div><Label htmlFor="product-validity">Validity days</Label><Input id="product-validity" type="number" min="0" step="1" value={draft.validity_days} onChange={(event) => setField("validity_days", event.target.value)} placeholder="No fixed expiry" className="mt-1" /></div><div><Label htmlFor="product-stock">Base stock</Label><Input id="product-stock" type="number" min="0" step="1" value={variants.length ? "" : draft.stock_quantity} disabled={variants.length > 0} placeholder={variants.length ? "Managed by options" : "Blank means unlimited"} onChange={(event) => setField("stock_quantity", event.target.value)} className="mt-1" /></div></div>
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]"><div><Label htmlFor="product-short">Short description</Label><Textarea id="product-short" value={draft.short_description} maxLength={500} onChange={(event) => setField("short_description", event.target.value)} className="mt-1 min-h-24" /></div><div><Label>Main product image</Label><input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { void uploadImage(event.target.files?.[0]); }} /><div className="mt-1 flex min-h-24 items-center gap-3 rounded-md border border-border p-3">{preview ? <img src={preview} alt="Product preview" className="h-16 w-16 rounded-sm object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-sm bg-muted"><ImagePlus className="h-6 w-6 text-muted-foreground" /></span>}<Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => imageInput.current?.click()}><Upload className="h-4 w-4" />Upload</Button>{draft.image_url && <Button type="button" variant="ghost" size="icon" aria-label="Remove image" onClick={() => { setField("image_url", ""); setPreview(null); }}><X className="h-4 w-4" /></Button>}</div></div></div>
    <div><Label htmlFor="product-warranty">Warranty information</Label><Textarea id="product-warranty" value={draft.warranty_details} maxLength={2000} onChange={(event) => setField("warranty_details", event.target.value)} placeholder="Optional warranty or replacement terms" className="mt-1 min-h-20" /></div>
    <div><Label>Rich product description</Label><div className="mt-2"><RichDescriptionEditor value={draft.description_html} onChange={(html) => setField("description_html", html)} /></div></div>
    <section className="space-y-3 border-y border-border py-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Product options</h3><p className="mt-1 text-xs text-muted-foreground">Each option can have separate pricing, validity, and stock.</p></div><Button type="button" variant="outline" size="sm" onClick={() => setVariants((current) => [...current, { name: "", sku: "", price: draft.price, compare_at_price: "", validity_days: draft.validity_days, stock_quantity: "" }])}><Plus className="h-4 w-4" />Add option</Button></div>{variants.map((variant, index) => <div key={variant.id ?? `variant-${index}`} className="grid gap-3 rounded-sm border border-border p-3 sm:grid-cols-2 xl:grid-cols-5"><div><Label>Option name</Label><Input value={variant.name} maxLength={100} required onChange={(event) => setVariants((current) => current.map((item, position) => position === index ? { ...item, name: event.target.value } : item))} className="mt-1" /></div><div><Label>SKU</Label><Input value={variant.sku} maxLength={80} onChange={(event) => setVariants((current) => current.map((item, position) => position === index ? { ...item, sku: event.target.value } : item))} className="mt-1" /></div><div><Label>Price (₹)</Label><Input type="number" min="0" step="0.01" value={variant.price} required onChange={(event) => setVariants((current) => current.map((item, position) => position === index ? { ...item, price: event.target.value } : item))} className="mt-1" /></div><div><Label>Validity days</Label><Input type="number" min="0" step="1" value={variant.validity_days} onChange={(event) => setVariants((current) => current.map((item, position) => position === index ? { ...item, validity_days: event.target.value } : item))} className="mt-1" /></div><div className="flex items-end gap-2"><div className="min-w-0 flex-1"><Label>Stock</Label><Input type="number" min="0" step="1" value={variant.stock_quantity} placeholder="Unlimited" onChange={(event) => setVariants((current) => current.map((item, position) => position === index ? { ...item, stock_quantity: event.target.value } : item))} className="mt-1" /></div><Button type="button" variant="ghost" size="icon" aria-label="Remove option" onClick={() => setVariants((current) => current.filter((_, position) => position !== index))}><X className="h-4 w-4" /></Button></div></div>)}</section>
    <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="product-tags">Tags (comma separated)</Label><Input id="product-tags" value={draft.tags} maxLength={500} onChange={(event) => setField("tags", event.target.value)} className="mt-1" /><p className="mt-1 text-xs text-muted-foreground">Use tags such as best-seller, trending, new-arrival, or special-offer to control storefront badges and sections.</p></div><div><Label>Listing state</Label><Select value={draft.status} onValueChange={(value) => setField("status", value as ProductDraft["status"])}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="published">Published</SelectItem><SelectItem value="archived">Archived</SelectItem></SelectContent></Select><p className="mt-1 text-xs text-muted-foreground">New products start Published; choose Draft to keep one hidden.</p></div></div><label className="flex items-center gap-3 text-sm"><Switch checked={draft.featured} onCheckedChange={(checked) => setField("featured", checked)} />Feature this product on the storefront</label>{variantsLoadError && <p role="alert" className="text-sm text-destructive">Could not safely edit this product because its options failed to load. Reopen the product and try again. {variantsLoadError}</p>}<DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={saving || uploading || loadingVariants || !!variantsLoadError}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{loadingVariants ? "Loading options…" : draft.status === "published" ? "Save and publish" : "Save product"}</Button></DialogFooter>
  </form></DialogContent></Dialog>;
};

const ProductsManagement = () => {
  const queryClient = useQueryClient();
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [variantCounts, setVariantCounts] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [selected, setSelected] = useState<MarketplaceProduct | null>(null);
  const load = async () => { setLoading(true); const [p, c, v] = await Promise.all([supabase.from("marketplace_products").select("*").order("updated_at", { ascending: false }), supabase.from("marketplace_categories").select("*").order("name"), supabase.from("marketplace_product_variants").select("id,product_id")]); const failed = p.error ?? c.error ?? v.error; if (failed) { toast.error(`Products could not be refreshed: ${failed.message}`); setLoading(false); return; } setProducts(p.data ?? []); setCategories(c.data ?? []); setVariantCounts((v.data ?? []).reduce<Record<string, number>>((acc, row) => { acc[row.product_id] = (acc[row.product_id] ?? 0) + 1; return acc; }, {})); setLoading(false); };
  useEffect(() => { void load(); }, []);
  const filtered = useMemo(() => products.filter((p) => `${p.name} ${p.sku ?? ""}`.toLowerCase().includes(search.toLowerCase()) && (status === "all" || p.status === status)), [products, search, status]);
  return <section className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-xl font-bold">Products</h2><p className="mt-1 text-sm text-muted-foreground">Create, publish, edit, and archive digital listings.</p></div><Button type="button" onClick={() => { setSelected(null); setEditorOpen(true); }}><Plus className="h-4 w-4" />Add product</Button></div><div className="flex flex-col gap-3 sm:flex-row"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product or SKU" className="pl-9" /></div><Select value={status} onValueChange={setStatus}><SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All products</SelectItem><SelectItem value="published">Published</SelectItem><SelectItem value="draft">Drafts</SelectItem><SelectItem value="archived">Archived</SelectItem></SelectContent></Select></div>{loading ? <div className="flex justify-center py-16"><LoaderCircle className="h-6 w-6 animate-spin text-accent" /></div> : filtered.length ? <div className="space-y-2">{filtered.map((p) => <article key={p.id} className="flex flex-col gap-4 rounded-md border border-border bg-card/60 p-4 sm:flex-row sm:items-center"><div className="flex min-w-0 flex-1 items-center gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-muted"><Tag className="h-5 w-5 text-accent" /></span><div className="min-w-0"><h3 className="truncate font-semibold">{p.name}</h3><p className="truncate text-xs text-muted-foreground">{categories.find((c) => c.id === p.category_id)?.name ?? "Uncategorized"} · {p.sku || "No SKU"} · {variantCounts[p.id] ? `${variantCounts[p.id]} options` : p.stock_quantity === null ? "Unlimited stock" : `${p.stock_quantity} in stock`}</p></div></div><div className="flex items-center justify-between gap-3 sm:justify-end"><div className="text-right"><p className="font-semibold">{formatInr(p.price)}</p><span className="text-xs capitalize text-muted-foreground">{p.status}</span></div><Button type="button" variant="outline" size="icon" aria-label={`Edit ${p.name}`} onClick={() => { setSelected(p); setEditorOpen(true); }}><Pencil className="h-4 w-4" /></Button>{p.status !== "archived" && <Button type="button" variant="ghost" size="icon" title="Archive product" aria-label={`Archive ${p.name}`} onClick={async () => { const { data, error } = await supabase.from("marketplace_products").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", p.id).select("id").single(); if (error) toast.error(error.message); else if (!data?.id) toast.error("The database did not confirm archiving this product"); else { toast.success("Product archived"); void load(); void queryClient.invalidateQueries({ queryKey: ["storefront-home-data"] }); } }}><Archive className="h-4 w-4" /></Button>}</div></article>)}</div> : <div className="rounded-md border border-dashed border-border py-16 text-center"><p className="font-medium">No products found</p><p className="mt-1 text-sm text-muted-foreground">Add a product to begin the catalog.</p></div>}{editorOpen && <ProductEditor key={selected?.id ?? "new"} product={selected} categories={categories} onClose={() => setEditorOpen(false)} onSaved={() => { void load(); void queryClient.invalidateQueries({ queryKey: ["storefront-home-data"] }); }} />}</section>;
};

export const CategoriesManagement = () => {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<MarketplaceCategory[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [savingCategoryId, setSavingCategoryId] = useState<string | null>(null);
  const load = async () => { const { data, error } = await supabase.from("marketplace_categories").select("*").order("sort_order").order("name"); if (error) { toast.error(`Could not load categories: ${error.message}`); return; } setRows(data ?? []); };
  useEffect(() => { void load(); }, []);
  const clear = () => { setEditing(null); setName(""); setDescription(""); };
  const invalidateStorefront = () => { void queryClient.invalidateQueries({ queryKey: ["storefront-active-categories"] }); void queryClient.invalidateQueries({ queryKey: ["storefront-home-data"] }); };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || name.trim().length > 80 || description.length > 400) { toast.error("Check the category name and description"); return; }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: slugify(name),
        description: description.trim(),
        updated_at: new Date().toISOString(),
        ...(editing ? {} : { sort_order: rows.reduce((max, row) => Math.max(max, row.sort_order), -1) + 1 }),
      };
      const result = editing
        ? await supabase.from("marketplace_categories").update(payload).eq("id", editing).select("id").single()
        : await supabase.from("marketplace_categories").insert([payload]).select("id").single();
      if (result.error) toast.error(result.error.message);
      else if (!result.data?.id) toast.error("The database did not confirm saving this category");
      else {
        toast.success(editing ? "Category updated" : "Category added");
        clear();
        await load();
        invalidateStorefront();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this category");
    } finally {
      setSaving(false);
    }
  };
  const reorder = async (index: number, direction: -1 | 1) => {
    const reordered = moveListItem(rows, index, index + direction);
    if (reordered[index] === rows[index]) return;
    setSavingOrder(true);
    try {
      const { data, error } = await supabase.rpc("reorder_marketplace_categories", { p_ordered_ids: reordered.map((category) => category.id) });
      if (error) { toast.error(`Category order could not be saved: ${error.message}`); return; }
      if (data !== true) { toast.error("The database did not confirm the category order"); return; }
      setRows(reordered.map((category, order) => ({ ...category, sort_order: order })));
      invalidateStorefront();
      toast.success("Category order saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the category order");
    } finally {
      setSavingOrder(false);
    }
  };
  const setCategoryActive = async (category: MarketplaceCategory, isActive: boolean) => {
    setSavingCategoryId(category.id);
    try {
      const { data, error } = await supabase.from("marketplace_categories").update({ is_active: isActive, updated_at: new Date().toISOString() }).eq("id", category.id).select("id").single();
      if (error) toast.error(error.message);
      else if (!data?.id) toast.error("The database did not confirm this category update");
      else {
        setRows((current) => current.map((row) => row.id === category.id ? { ...row, is_active: isActive } : row));
        invalidateStorefront();
        toast.success(isActive ? "Category is visible in the storefront" : "Category hidden from the storefront");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this category");
    } finally {
      setSavingCategoryId(null);
    }
  };
  return <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"><form onSubmit={(event) => void save(event)} className="min-w-0 space-y-4 rounded-md border border-border bg-card/60 p-4 sm:p-5"><div><h2 className="font-display text-xl font-bold">{editing ? "Edit category" : "Add category"}</h2><p className="mt-1 text-sm text-muted-foreground">Hidden categories disappear from the storefront. Reorder active and hidden categories below.</p></div><div><Label htmlFor="category-name">Category name</Label><Input id="category-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required className="mt-1" /></div><div><Label htmlFor="category-description">Description</Label><Textarea id="category-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={400} className="mt-1" /></div><div className="flex flex-wrap gap-2"><Button type="submit" disabled={saving}>{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}{editing ? "Save" : "Add category"}</Button>{editing && <Button type="button" variant="outline" onClick={clear}>Cancel</Button>}</div></form><div className="min-w-0 space-y-2">{rows.map((category, index) => <article key={category.id} className="flex min-w-0 flex-col gap-3 rounded-md border border-border bg-card/60 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4"><div className="min-w-0 flex-1"><h3 className="font-semibold">{category.name}</h3><p className="mt-1 text-sm text-muted-foreground">{category.description || "No description"}</p></div><div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end"><div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{category.is_active ? "Active" : "Hidden"}</span><Switch checked={category.is_active} disabled={savingCategoryId === category.id} aria-label={`${category.is_active ? "Hide" : "Show"} ${category.name}`} onCheckedChange={(checked) => void setCategoryActive(category, checked)} /><Button type="button" variant="outline" size="icon" aria-label={`Edit ${category.name}`} onClick={() => { setEditing(category.id); setName(category.name); setDescription(category.description); }}><Pencil className="h-4 w-4" /></Button></div><div className="flex items-center gap-1"><Button type="button" variant="ghost" size="icon" aria-label={`Move ${category.name} up`} title="Move up" disabled={savingOrder || index === 0} onClick={() => void reorder(index, -1)}><ArrowUp className="h-4 w-4" /></Button><Button type="button" variant="ghost" size="icon" aria-label={`Move ${category.name} down`} title="Move down" disabled={savingOrder || index === rows.length - 1} onClick={() => void reorder(index, 1)}><ArrowDown className="h-4 w-4" /></Button></div></div></article>)}{!rows.length && <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No categories yet.</p>}</div></section>;
};

export default ProductsManagement;